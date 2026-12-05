import { content } from '../../content';
import type { QuoteContext, Selection } from '../../engine/pricing';
import { quoteToken } from '../../engine/pricing/ui';

/** What the engine needs besides the selections: today, when work can start, and the delivery phases. All from the manifest. */
export const quoteContext = (now: Date): QuoteContext => ({
  now,
  nextStart: content.engine.capacity.nextStart,
  process: content.process,
});

/** The link that reopens exactly this quote, on this page, from any browser. */
export function shareUrl(items: readonly Selection[]): string {
  const token = quoteToken(items);
  const base = `${window.location.origin}${window.location.pathname}`;
  return token ? `${base}?q=${token}` : base;
}
