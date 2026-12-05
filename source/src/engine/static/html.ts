import type { PageMeta } from '../routing/meta';

export const escapeHtml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** JSON that is safe inside a <script> element: `<` is escaped so `</script>` cannot appear. */
export const safeJson = (value: unknown): string => JSON.stringify(value).replace(/</g, '\\u003c');

export interface ShellParts {
  jsonLd: readonly object[];
  /** Plain HTML shown only when JavaScript is off. */
  noscript: string;
  /** Overrides og:type (default "website"). */
  ogType?: string;
}

/** Replace the first match of `pattern`; a template that no longer contains it is a build error, not silent drift. */
function swap(html: string, pattern: RegExp, replacement: string, label: string): string {
  if (!pattern.test(html)) throw new Error(`Static shell: template has no ${label}`);
  return html.replace(pattern, () => replacement);
}

/**
 * Turn the built index.html into a per-route shell: title, description, canonical, Open Graph,
 * robots, structured data and a no-JavaScript fallback. The React app still boots on top of it and
 * keeps the head in sync on navigation, so crawlers and visitors see the same metadata.
 */
export function renderShell(template: string, meta: PageMeta, parts: ShellParts): string {
  const { title, description, canonical } = meta;
  let html = template;
  html = swap(html, /<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`, '<title>');
  html = swap(html, /<meta name="description"[^>]*>/, `<meta name="description" content="${escapeHtml(description)}" />`, 'meta description');
  html = swap(html, /<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${escapeHtml(canonical)}" />`, 'canonical link');
  html = swap(html, /<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${escapeHtml(title)}" />`, 'og:title');
  html = swap(html, /<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${escapeHtml(description)}" />`, 'og:description');
  html = swap(html, /<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${escapeHtml(canonical)}" />`, 'og:url');
  if (parts.ogType) html = swap(html, /<meta property="og:type"[^>]*>/, `<meta property="og:type" content="${escapeHtml(parts.ogType)}" />`, 'og:type');

  const head: string[] = [];
  if (meta.noindex) head.push('<meta name="robots" content="noindex, nofollow" />');
  for (const node of parts.jsonLd) head.push(`<script type="application/ld+json">${safeJson(node)}</script>`);
  if (head.length) html = swap(html, /<\/head>/, `    ${head.join('\n    ')}\n  </head>`, '</head>');

  return swap(html, /<div id="root"><\/div>/, `<div id="root"></div>\n    <noscript>${parts.noscript}</noscript>`, 'root element');
}
