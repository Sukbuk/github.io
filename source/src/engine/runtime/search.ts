export type SearchKind =
  | 'page' | 'service' | 'package' | 'project' | 'article' | 'faq' | 'radar' | 'tool' | 'action';

export interface SearchItem {
  id: string;
  kind: SearchKind;
  title: string;
  subtitle?: string;
  /** Destination path; actions use `action` instead. */
  to?: string;
  action?: string;
  icon?: string;
  /** Extra words that should match, space separated. */
  keywords?: string;
}

const KIND_ORDER: Record<SearchKind, number> = {
  action: 0, page: 1, tool: 2, package: 3, service: 4, project: 5, article: 6, radar: 7, faq: 8,
};

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
const tokens = (s: string) => norm(s).split(/[^a-z0-9$.]+/).filter(Boolean);

function isSubsequence(needle: string, hay: string): boolean {
  let i = 0;
  for (const ch of hay) if (ch === needle[i] && ++i === needle.length) return true;
  return needle.length === 0;
}

/** Score one query token against an item; 0 means no match. */
function scoreToken(token: string, title: string, titleWords: string[], rest: string): number {
  if (title === token) return 120;
  if (title.startsWith(token)) return 100;
  if (titleWords.some((w) => w.startsWith(token))) return 80;
  if (title.includes(token)) return 60;
  if (rest.includes(token)) return 30;
  // Longer tokens may match with letters in order ("cnslt" finds "consulting").
  if (token.length >= 4 && isSubsequence(token, title)) return 12;
  return 0;
}

/**
 * Rank items for a query. Every token must match somewhere; the score favours title matches.
 * An empty query returns nothing so callers can show their own default list.
 */
export function searchItems(items: readonly SearchItem[], query: string, limit = 8): SearchItem[] {
  const qs = tokens(query);
  if (qs.length === 0) return [];
  const scored: { item: SearchItem; score: number }[] = [];
  for (const item of items) {
    const title = norm(item.title);
    const titleWords = tokens(item.title);
    const rest = norm(`${item.subtitle ?? ''} ${item.keywords ?? ''}`);
    let total = 0;
    let ok = true;
    for (const q of qs) {
      const s = scoreToken(q, title, titleWords, rest);
      if (s === 0) {
        ok = false;
        break;
      }
      total += s;
    }
    if (ok) scored.push({ item, score: total });
  }
  return scored
    .sort((a, b) => b.score - a.score || KIND_ORDER[a.item.kind] - KIND_ORDER[b.item.kind] || a.item.title.localeCompare(b.item.title))
    .slice(0, limit)
    .map((s) => s.item);
}
