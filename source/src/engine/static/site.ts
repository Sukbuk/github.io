import { content } from '../../content';
import { concreteRoutes, enabledRoutes } from '../routing/table';
import { pageMeta } from '../routing/meta';
import type { PageMeta } from '../routing/meta';
import { escapeHtml, renderShell } from './html';
import { jsonLdFor } from './jsonld';

type Content = typeof content;

export interface StaticFile {
  /** Path relative to the output folder. */
  path: string;
  contents: string;
}

/** Browser chrome colours, matching the theme-color tags in index.html. */
const MANIFEST_COLORS = { theme: '#0b0f14', background: '#0b0f14' } as const;

const xml = escapeHtml;

function noscriptFor(c: Content, meta: PageMeta): string {
  const features = c.engine.features;
  const basePath = new URL(c.site.seo.url).pathname.replace(/\/+$/, '');
  const sitePath = (path: string) => `${basePath}${path}`;
  const heading = meta.route?.page === 'home' ? c.site.hero.headline : meta.name;
  const links = c.engine.nav.primary
    .filter((l) => !l.feature || features[l.feature])
    .map((l) => `<li><a href="${escapeHtml(sitePath(l.to))}">${escapeHtml(l.label)}</a></li>`)
    .join('');
  return [
    '<main style="max-width:44rem;margin:0 auto;padding:2rem 1rem;font-family:system-ui,sans-serif;line-height:1.5">',
    `<p>${escapeHtml(c.site.name)}</p>`,
    `<h1>${escapeHtml(heading)}</h1>`,
    `<p>${escapeHtml(meta.description)}</p>`,
    `<nav aria-label="Primary"><ul>${links}<li><a href="${sitePath('/contact')}">Contact</a></li></ul></nav>`,
    `<p>The quote builder, booking and tools need JavaScript. You can also email <a href="mailto:${escapeHtml(c.site.email)}">${escapeHtml(c.site.email)}</a>.</p>`,
    '</main>',
  ].join('');
}

export function sitemapXml(c: Content = content): string {
  const features = c.engine.features;
  const urls = concreteRoutes(enabledRoutes(c.engine.routes, features), c.collections)
    .filter(({ route }) => !route.noindex)
    .map(({ url, route }) => {
      const meta = pageMeta(url, features);
      const article = route.page === 'article' ? c.articleById(meta.params.slug) : undefined;
      return [
        '  <url>',
        `    <loc>${xml(meta.canonical)}</loc>`,
        article ? `    <lastmod>${article.date}</lastmod>` : '',
        `    <priority>${(route.priority ?? 0.5).toFixed(1)}</priority>`,
        '  </url>',
      ].filter(Boolean).join('\n');
    });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

export function robotsTxt(c: Content = content): string {
  const basePath = new URL(c.site.seo.url).pathname.replace(/\/+$/, '');
  const hidden = c.engine.routes
    .filter((r) => r.noindex)
    .map((r) => `${basePath}${r.path.replace(/\/\*$/, '') || '/'}`);
  const lines = [
    'User-agent: *',
    `Allow: ${basePath || '/'}/`,
    ...hidden.map((p) => `Disallow: ${p}`),
    '',
    `Sitemap: ${new URL(`${basePath}/sitemap.xml`, new URL(c.site.seo.url).origin).toString()}`,
  ];
  return `${lines.join('\n')}\n`;
}

export function webManifest(c: Content = content): string {
  const basePath = new URL(c.site.seo.url).pathname.replace(/\/+$/, '');
  return `${JSON.stringify(
    {
      name: c.site.name,
      short_name: c.site.name.split(' ')[0],
      description: c.site.seo.description,
      start_url: `${basePath}/`,
      display: 'minimal-ui',
      theme_color: MANIFEST_COLORS.theme,
      background_color: MANIFEST_COLORS.background,
      icons: [{ src: `${basePath}/favicon.svg`, sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
    },
    null,
    2,
  )}\n`;
}

/** A plain-text summary for language-model crawlers (llmstxt.org): what the site offers, linked, with the pricing caveat stated. */
export function llmsTxt(c: Content = content): string {
  const features = c.engine.features;
  const pages = concreteRoutes(enabledRoutes(c.engine.routes, features), c.collections)
    .filter(({ route }) => !route.noindex)
    .map(({ url }) => pageMeta(url, features))
    .map((m) => `- [${m.name}](${m.canonical}): ${m.description}`);
  const pricing =
    c.pricing.status === 'approved'
      ? 'Prices listed on this site are approved; the written quote is the binding figure.'
      : 'Prices listed on this site are proposed and not yet final; the written quote is the binding figure.';
  return [
    `# ${c.site.name}`,
    '',
    `> ${c.site.seo.description}`,
    '',
    pricing,
    '',
    '## Pages',
    '',
    ...pages,
    '',
    '## Contact',
    '',
    `- Email: ${c.site.email}`,
    '',
  ].join('\n');
}

/**
 * Every file the static host needs beyond the Vite bundle: one HTML shell per route (so crawlers
 * and link previews see real metadata without running JavaScript), the 404 fallback, and the
 * sitemap, robots, manifest and llms.txt files. Pure: the caller supplies the built index.html and
 * writes the result, which is what keeps this testable without a browser or a build.
 */
export function buildStaticSite(template: string, c: Content = content): StaticFile[] {
  const features = c.engine.features;
  const shell = (url: string) => {
    const meta = pageMeta(url, features);
    return renderShell(template, meta, {
      jsonLd: jsonLdFor(meta, c),
      noscript: noscriptFor(c, meta),
      ogType: meta.route?.page === 'article' ? 'article' : undefined,
    });
  };

  const pages: StaticFile[] = concreteRoutes(enabledRoutes(c.engine.routes, features), c.collections).map(({ url }) => ({
    path: url === '/' ? 'index.html' : `${url.slice(1)}/index.html`,
    contents: shell(url),
  }));

  return [
    ...pages,
    // Served by GitHub Pages for any URL without a file; the router then renders the matching route or its own not-found page.
    { path: '404.html', contents: shell('/page-not-found') },
    { path: 'sitemap.xml', contents: sitemapXml(c) },
    { path: 'robots.txt', contents: robotsTxt(c) },
    { path: 'manifest.webmanifest', contents: webManifest(c) },
    { path: 'llms.txt', contents: llmsTxt(c) },
  ];
}
