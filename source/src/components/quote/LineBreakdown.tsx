import { useId, useState } from 'react';
import { content } from '../../content';
import { formatMoney } from '../../engine/pricing';
import type { ItemPrice, PriceLine, QuotePrice, Selection } from '../../engine/pricing';
import { explainLine, formatSigned } from '../../engine/pricing/ui';
import { cx } from '../../lib/cx';
import { Icon } from '../Icon';

const { pricing } = content;

const tone = (amount: number): string => (amount < 0 ? 'text-success-ink' : 'text-ink');

function Amount({ line }: { line: PriceLine }) {
  return (
    <span className={cx('shrink-0 font-mono text-sm tabular-nums', line.kind === 'base' ? 'text-ink' : tone(line.amount))}>
      {line.kind === 'base' ? formatMoney(line.amount) : formatSigned(line.amount)}
    </span>
  );
}

/** One price line. Lines with a reason are a button that reveals it: why this amount, in plain words. */
function Line({ line, why }: { line: PriceLine; why: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const reason = [line.detail, why].filter(Boolean).join(' ');
  const label = (
    <span className="min-w-0 flex-1 text-left">
      <span className="block text-sm text-ink">{line.label}</span>
    </span>
  );
  if (!reason) {
    return (
      <li className="flex min-h-11 items-center justify-between gap-3 px-1">
        {label}
        <Amount line={line} />
      </li>
    );
  }
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-11 w-full items-center justify-between gap-3 rounded-sm px-1 hover:bg-panel-alt"
      >
        {label}
        <Amount line={line} />
        <Icon name="chevron-down" className={cx('shrink-0 text-icon transition-transform duration-300 ease-standard', open && 'rotate-180')} />
        <span className="sr-only">Why this price</span>
      </button>
      <p id={id} hidden={!open} className="mb-2 ml-1 border-l-2 border-rule-strong pl-3 text-sm text-ink-muted">
        {reason}
      </p>
    </li>
  );
}

function itemTotal(item: ItemPrice): string {
  if (item.contact) return 'Scoped on a call';
  if (item.monthly) return `${formatMoney(item.monthly.monthlyAfterDiscount)}/month`;
  return item.oneTime ? formatMoney(item.oneTime.expected) : '';
}

/** Every line of the price, grouped by package, with a reason for each adjustment and the bundle credits at the end. */
export function LineBreakdown({ price, selections }: { price: QuotePrice; selections: readonly Selection[] }) {
  return (
    <div className="space-y-5">
      {price.items.map((item) => {
        const sel = selections.find((s) => s.packageId === item.packageId);
        return (
          <section key={item.packageId} aria-label={`${item.label} price lines`}>
            <h4 className="flex items-baseline justify-between gap-3 border-b border-rule-strong pb-1.5">
              <span className="text-sm font-semibold text-ink">{item.label}</span>
              <span className="font-mono text-sm tabular-nums text-ink-muted">{itemTotal(item)}</span>
            </h4>
            {item.contact ? (
              <p className="py-2 text-sm text-ink-muted">Not included in the totals. We scope this one together on a call.</p>
            ) : (
              <ul className="divide-y divide-rule">
                {item.lines.map((line) => (
                  <Line key={line.id} line={line} why={explainLine(pricing, item, sel, line)} />
                ))}
              </ul>
            )}
          </section>
        );
      })}

      {price.credits.length > 0 && (
        <section aria-label="Bundle credits">
          <h4 className="border-b border-rule-strong pb-1.5 text-sm font-semibold text-ink">Bundle credit</h4>
          <ul className="divide-y divide-rule">
            {price.credits.map((c) => (
              <Line
                key={c.bundleId}
                line={{ id: `credit:${c.bundleId}`, label: c.label, amount: c.amount, kind: 'credit' }}
                why={pricing.bundles.find((b) => b.id === c.bundleId)?.hint ?? ''}
              />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
