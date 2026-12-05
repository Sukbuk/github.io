import type { ReactNode } from 'react';
import { formatDate, formatHours, formatMoney, formatWeeks } from '../../engine/pricing';
import type { QuotePrice, Selection } from '../../engine/pricing';
import { roundTo } from '../../engine/pricing/ui';
import { cx } from '../../lib/cx';
import { Icon } from '../Icon';
import { ProposedNotice } from '../pricing/ProposedNotice';
import { AnimatedValue } from './AnimatedValue';
import { LineBreakdown } from './LineBreakdown';
import { QuoteActions } from './QuoteActions';
import { RangeBar } from './RangeBar';
import { Timeline } from './Timeline';

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="spec-label">{label}</dt>
      <dd className="mt-0.5 font-mono text-sm tabular-nums text-ink">{children}</dd>
    </div>
  );
}

function Fold({ title, children, defaultOpen = true }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details open={defaultOpen} className="group border-t border-rule pt-1">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
        <span className="spec-label">{title}</span>
        <Icon name="chevron-down" className="text-icon transition-transform duration-300 ease-standard group-open:rotate-180" />
      </summary>
      <div className="pb-3 pt-1">{children}</div>
    </details>
  );
}

/**
 * The live result: headline figure with its estimate band, the supporting numbers, actions, the itemised
 * price with reasons, and the dated timeline. Everything is read from the engine's `QuotePrice`.
 */
export function QuoteSummary({
  price,
  items,
  onSend,
  className,
}: {
  price: QuotePrice;
  items: readonly Selection[];
  onSend: () => void;
  className?: string;
}) {
  if (price.items.length === 0) {
    return (
      <div className={cx('rounded-lg border border-dashed border-rule-strong p-6 text-sm text-ink-muted', className)}>
        <p className="spec-label mb-2">Your estimate</p>
        <p>Add a package and the price, timeline and dates appear here as you configure it.</p>
      </div>
    );
  }

  const quotable = price.items.some((i) => !i.contact);
  const hasOneTime = price.oneTime.expected > 0 || price.items.some((i) => i.oneTime);
  const ranged = Math.round(price.oneTime.low) !== Math.round(price.oneTime.high);
  const band = ranged
    ? { low: roundTo(price.oneTime.low), expected: price.oneTime.expected, high: roundTo(price.oneTime.high) }
    : price.oneTime;

  return (
    <div className={cx('rounded-lg border border-rule bg-panel', className)}>
      <div className="space-y-4 p-4 sm:p-5">
        {quotable ? (
          <div>
            <p className="spec-label">{hasOneTime ? 'Expected project total' : 'Monthly'}</p>
            <p className="mt-1 font-mono text-4xl font-medium text-accent-ink">
              <AnimatedValue value={hasOneTime ? price.oneTime.expected : price.monthly} format={formatMoney} />
              {!hasOneTime && <span className="ml-1 text-sm font-normal text-ink-muted">/month</span>}
            </p>
          </div>
        ) : (
          <div>
            <p className="spec-label">Your estimate</p>
            <p className="mt-1 text-lg text-ink">Scoped with you on a call</p>
          </div>
        )}
        {quotable && hasOneTime && <RangeBar price={band} />}

        <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
          {hasOneTime && price.monthly > 0 && (
            <Fact label="Monthly">
              <AnimatedValue value={price.monthly} format={formatMoney} />
            </Fact>
          )}
          {price.monthly > 0 && (
            <Fact label="First year">
              <AnimatedValue value={price.firstYear} format={formatMoney} />
            </Fact>
          )}
          {price.hours.high > 0 && <Fact label="Project hours">{formatHours(price.hours)}</Fact>}
          {price.weeks && <Fact label="Duration">{formatWeeks(price.weeks)}</Fact>}
          <Fact label="Start">{formatDate(price.start)}</Fact>
          {price.weeks && <Fact label="Launch">{formatDate(price.launch)}</Fact>}
          <Fact label="Valid until">{formatDate(price.validUntil)}</Fact>
        </dl>

        {price.warnings.length > 0 && (
          <ul className="space-y-2">
            {price.warnings.map((w) => (
              <li key={w} className="flex items-start gap-2 rounded-sm border border-rule bg-panel-alt p-3 text-sm text-warn-ink">
                <Icon name="warning" className="mt-0.5 shrink-0" />
                <span>{w}</span>
              </li>
            ))}
          </ul>
        )}

        <QuoteActions items={items} price={price} onSend={onSend} />
        <ProposedNotice />
      </div>

      <div className="px-4 sm:px-5">
        <Fold title="How the price adds up">
          <LineBreakdown price={price} selections={items} />
        </Fold>
        {price.timeline.length > 0 && (
          <Fold title="Timeline">
            <Timeline phases={price.timeline} />
          </Fold>
        )}
      </div>
    </div>
  );
}
