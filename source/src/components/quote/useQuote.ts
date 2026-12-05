import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { content } from '../../content';
import { defaultSelection } from '../../engine/pricing';
import type { Selection } from '../../engine/pricing';
import { QUOTE_PACKAGE_PARAM, QUOTE_TOKEN_PARAM, quoteFromSearch, quoteSearch, quoteToken } from '../../engine/pricing/ui';
import type { QuoteOrigin } from '../../engine/pricing/ui';
import { track } from '../../engine/react/instances';

const WRITE_DELAY_MS = 250;
const { pricing } = content;

export interface QuoteState {
  items: Selection[];
  /** How the quote started: from nothing, from `?pkg=`, or from a shared `?q=` token. */
  origin: QuoteOrigin;
  /** A problem with the link that opened this page, or null. */
  notice: string | null;
  dismissNotice: () => void;
  add: (packageId: string) => void;
  remove: (packageId: string) => void;
  patch: (packageId: string, changes: Partial<Selection>) => void;
  clear: () => void;
}

/**
 * The quote and its URL, kept in step. The configuration is the source of truth and is written to `?q=`
 * (replacing the history entry, debounced) so every state is a shareable link. A `?pkg=` link is converted
 * to `?q=` on arrival, and a link followed while the page is open (palette, nav, back) replaces the quote.
 */
export function useQuote(): QuoteState {
  const [params, setParams] = useSearchParams();
  const [initial] = useState(() => quoteFromSearch(pricing, params));
  const [items, setItems] = useState<Selection[]>(initial.items);
  const [origin, setOrigin] = useState<QuoteOrigin>(initial.origin);
  const [notice, setNotice] = useState<string | null>(initial.error);

  const search = params.toString();
  const paramsRef = useRef(params);
  const built = useRef(false);
  const mounted = useRef(false);
  const [seen, setSeen] = useState(search);
  const [written, setWritten] = useState<string | null>(null);

  // URL to items, for links followed while the page is open (palette, nav, back). Our own writes carry the
  // token we last wrote and are ignored; a bare /quote keeps the work and is re-written by the effect below.
  if (seen !== search) {
    setSeen(search);
    const next = new URLSearchParams(search);
    const token = next.get(QUOTE_TOKEN_PARAM);
    const hasPackage = next.has(QUOTE_PACKAGE_PARAM);
    if (hasPackage || (token && token !== written)) {
      const load = quoteFromSearch(pricing, next);
      setItems(load.items);
      setOrigin(load.origin);
      setNotice(load.error);
      setWritten(quoteToken(load.items));
    }
  }

  // Declared first so the effect below always reads the latest params.
  useEffect(() => {
    paramsRef.current = params;
  });

  const write = useCallback(
    (next: Selection[]) => {
      setWritten(quoteToken(next));
      setParams(quoteSearch(paramsRef.current, next), { replace: true });
    },
    [setParams],
  );

  // Items to URL.
  useEffect(() => {
    const first = !mounted.current;
    mounted.current = true;
    const current = new URLSearchParams(search);
    const upToDate = (current.get(QUOTE_TOKEN_PARAM) ?? null) === quoteToken(items) && !current.has(QUOTE_PACKAGE_PARAM);
    if (upToDate) return;
    const id = setTimeout(() => write(items), first ? 0 : WRITE_DELAY_MS);
    return () => clearTimeout(id);
  }, [items, search, write]);

  const commit = useCallback((update: (prev: Selection[]) => Selection[]) => {
    if (!built.current) {
      built.current = true;
      track('quote-built');
    }
    setItems(update);
  }, []);

  return {
    items,
    origin,
    notice,
    dismissNotice: useCallback(() => setNotice(null), []),
    add: useCallback(
      (packageId) => commit((prev) => (prev.some((s) => s.packageId === packageId) ? prev : [...prev, defaultSelection(pricing, packageId)])),
      [commit],
    ),
    remove: useCallback((packageId) => commit((prev) => prev.filter((s) => s.packageId !== packageId)), [commit]),
    patch: useCallback(
      (packageId, changes) => commit((prev) => prev.map((s) => (s.packageId === packageId ? { ...s, ...changes } : s))),
      [commit],
    ),
    clear: useCallback(() => commit(() => []), [commit]),
  };
}
