import { bandGeometry } from '../../engine/pricing/ui';
import { formatMoney } from '../../engine/pricing';
import type { OneTimePrice } from '../../engine/pricing';
import { cx } from '../../lib/cx';

/**
 * The estimate band on a zero-based axis: the shaded span is the range, the tick is the expected price.
 * A wide band is visibly less certain than a narrow one. The figures are written out underneath, so the
 * graphic is never the only carrier of the numbers.
 */
export function RangeBar({ price, className }: { price: OneTimePrice; className?: string }) {
  const g = bandGeometry(price);
  return (
    <div className={className}>
      <div aria-hidden className="relative h-6">
        <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-rule-strong" />
        <div
          className={cx('absolute top-1/2 h-3 -translate-y-1/2 rounded-xs bg-accent/25 transition-[left,width] duration-500 ease-standard', !g.hasRange && 'hidden')}
          style={{ left: `${g.lowPct}%`, width: `${Math.max(0, g.highPct - g.lowPct)}%` }}
        />
        <div
          className="absolute top-0 h-6 w-0.5 -translate-x-1/2 rounded-xs bg-accent transition-[left] duration-500 ease-standard"
          style={{ left: `${g.expectedPct}%` }}
        />
      </div>
      <p className="mt-1 flex items-baseline justify-between gap-3 font-mono text-xs tabular-nums text-ink-muted">
        <span>{g.hasRange ? `Low ${formatMoney(price.low)}` : 'Fixed price'}</span>
        {g.hasRange && <span>{`High ${formatMoney(price.high)}`}</span>}
      </p>
    </div>
  );
}
