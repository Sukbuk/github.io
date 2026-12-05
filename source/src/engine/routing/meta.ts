import { content } from '../../content';
import type { Route } from '../../content';
import { EXPAND_PARAM, enabledRoutes, resolveUrl } from './table';

export interface PageMeta {
  title: string;
  /** Short name for announcements and breadcrumbs. */
  name: string;
  description: string;
  canonical: string;
  noindex: boolean;
  route: Route | null;
  params: Record<string, string>;
}

/**
 * Title, description and canonical URL for any path, derived from the route manifest and the
 * content it points at. The router uses it at runtime and the static emitter uses it at build time,
 * so a crawler sees the same metadata a visitor's tab shows.
 */
export function pageMeta(url: string, features: Parameters<typeof enabledRoutes>[1] = content.engine.features): PageMeta {
  const { site, engine, collections } = content;
  const routes = enabledRoutes(engine.routes, features);
  const found = resolveUrl(url, routes, collections);
  const pathname = url.split(/[?#]/)[0] || '/';
  // Trailing slash: GitHub Pages serves each route as <route>/index.html and redirects the bare path to it.
  const siteUrl = new URL(site.seo.url);
  const basePath = siteUrl.pathname.replace(/\/+$/, '');
  const canonicalPath = `${basePath}${pathname === '/' ? '/' : `${pathname.replace(/\/+$/, '')}/`}`;
  const canonical = new URL(canonicalPath, siteUrl.origin).toString();

  if (!found) {
    return { title: `Page not found | ${site.name}`, name: 'Page not found', description: site.seo.description, canonical, noindex: true, route: null, params: {} };
  }

  const { route, params } = found;
  let name = route.title;
  let description = route.description;
  if (route.expand) {
    const value = params[EXPAND_PARAM[route.expand]];
    if (route.expand === 'practices') {
      const p = content.practice(value as 'consulting' | 'coaching');
      name = p.label;
      description = p.summary;
    } else if (route.expand === 'tracks') {
      const t = content.trackById(value);
      if (t) {
        name = t.label;
        description = t.summary;
      }
    } else {
      const a = content.articleById(value);
      if (a) {
        name = a.title;
        description = a.summary;
      }
    }
  }

  const title = route.path === '/' ? site.seo.defaultTitle : `${name} | ${site.name}`;
  return { title, name: route.path === '/' ? 'Home' : name, description, canonical, noindex: route.noindex, route, params };
}
