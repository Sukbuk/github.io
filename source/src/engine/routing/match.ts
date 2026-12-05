/**
 * Path patterns for the route manifest. Supports `:param` segments and a trailing `/*` splat,
 * which is all the manifest needs. Pure, so validate.ts, static emission and the router share it.
 */

export interface PathMatch {
  params: Record<string, string>;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function compilePattern(pattern: string): RegExp {
  const splat = pattern.endsWith('/*');
  const base = splat ? pattern.slice(0, -2) : pattern;
  const body = base
    .split('/')
    .map((seg) => (seg.startsWith(':') ? `(?<${seg.slice(1)}>[^/]+)` : escape(seg)))
    .join('/');
  return new RegExp(`^${body || ''}${splat ? '(?:/.*)?' : ''}/?$`);
}

export function matchPath(pattern: string, pathname: string): PathMatch | null {
  const m = compilePattern(pattern).exec(pathname === '' ? '/' : pathname);
  if (!m) return null;
  return { params: { ...(m.groups ?? {}) } };
}

/** Parameter names declared in a pattern, in order. */
export function paramNames(pattern: string): string[] {
  return pattern.split('/').filter((s) => s.startsWith(':')).map((s) => s.slice(1));
}

/** Fill a pattern with concrete values; throws when one is missing. */
export function fillPattern(pattern: string, params: Record<string, string>): string {
  return pattern
    .split('/')
    .map((seg) => {
      if (!seg.startsWith(':')) return seg;
      const value = params[seg.slice(1)];
      if (value === undefined) throw new Error(`Missing param "${seg.slice(1)}" for ${pattern}`);
      return encodeURIComponent(value);
    })
    .join('/');
}

/** Specificity: more static segments rank higher, so `/pricing` beats `/:practice`. */
export function specificity(pattern: string): number {
  const segs = pattern.split('/').filter(Boolean);
  if (segs.length === 0) return 1000;
  return segs.reduce((n, s) => n + (s === '*' ? 0 : s.startsWith(':') ? 1 : 10), 0) + segs.length;
}
