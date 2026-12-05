import type { EngineManifest, FeatureKey, Route } from '../../content/schemas/engine';
import { fillPattern, matchPath, specificity } from './match';

/** Which manifest collection supplies values for which path parameter. */
export const EXPAND_PARAM = { practices: 'practice', tracks: 'track', articles: 'slug' } as const;

export interface RouteCollections {
  practices: readonly string[];
  tracks: readonly string[];
  articles: readonly string[];
}

export type FeatureMap = Record<FeatureKey, boolean>;

/** Routes whose feature flag is on (routes without a flag are always on). */
export function enabledRoutes(routes: readonly Route[], features: Partial<FeatureMap>): Route[] {
  return routes.filter((r) => !r.feature || features[r.feature] !== false);
}

/** Every concrete URL a route answers, e.g. `/services/:track` becomes one URL per track. */
export function expandRoute(route: Route, collections: RouteCollections): string[] {
  if (!route.expand) return route.path.includes('*') ? [route.path.replace(/\/\*$/, '') || '/'] : [route.path];
  const param = EXPAND_PARAM[route.expand];
  return collections[route.expand].map((value) => fillPattern(route.path, { [param]: value }));
}

export interface ConcreteRoute {
  url: string;
  route: Route;
}

export function concreteRoutes(routes: readonly Route[], collections: RouteCollections): ConcreteRoute[] {
  return routes.flatMap((route) => expandRoute(route, collections).map((url) => ({ url, route })));
}

/** The most specific route that answers `url`, or null (which the app renders as "not found"). */
export function resolveUrl(
  url: string,
  routes: readonly Route[],
  collections: RouteCollections,
): { route: Route; params: Record<string, string> } | null {
  const pathname = url.split(/[?#]/)[0] || '/';
  const ranked = [...routes].sort((a, b) => specificity(b.path) - specificity(a.path));
  for (const route of ranked) {
    const m = matchPath(route.path, pathname);
    if (!m) continue;
    if (route.expand) {
      const value = m.params[EXPAND_PARAM[route.expand]];
      if (!collections[route.expand].includes(value)) continue;
    }
    return { route, params: m.params };
  }
  return null;
}

export const collectionsOf = (practices: readonly string[], tracks: readonly string[], articles: readonly string[]): RouteCollections => ({
  practices,
  tracks,
  articles,
});

export type { EngineManifest };
