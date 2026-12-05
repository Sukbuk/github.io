import { useId, useMemo, useState } from 'react';
import { content } from '../../content';
import { defaultSelection, encodeQuote, formatHours, formatMoney, formatRange, formatWeeks, priceItem } from '../../engine/pricing';
import { features } from '../../engine/react/instances';
import { featuredPackageId, signedDelta } from '../../engine/pricing/ui';
import { AnimatedValue } from '../quote/AnimatedValue';
import { RangeBar } from '../quote/RangeBar';
import { useSettled } from '../quote/useCountUp';
import { Button } from '../Button';
import { Panel } from '../Panel';
import { Segmented } from '../ui/Segmented';
import { ProposedNotice } from './ProposedNotice';

const { pricing } = content;
const scoped = content.packages.filter((p) => p.kind === 'scoped');

/**
 * A small, live taste of the quote builder: pick a scoped package, say how clear the scope is and how soon
 * it is needed, and watch the range move. Every figure comes from the same engine that prices a real quote.
 */
export function EstimateTeaser() {
  const first = featuredPackageId(scoped) ?? scoped[0]?.id;
  return first ? <Teaser initialId={first} /> : null;
}

function Teaser({ initialId }: { initialId: string }) {
  const [packageId, setPackageId] = useState(initialId);
  const [clarity, setClarity] = useState(() => defaultSelection(pricing, initialId).clarity);
  const [urgency, setUrgency] = useState(() => defaultSelection(pricing, initialId).urgency);
  const selectId = useId();

  const selection = useMemo(() => defaultSelection(pricing, packageId, { clarity, urgency }), [packageId, clarity, urgency]);
  const item = useMemo(() => priceItem(pricing, selection), [selection]);
  const price = item.oneTime;
  const pkg = content.packageById(packageId);
  const announcement = useSettled(price ? `Expected ${formatMoney(price.expected)}, range ${formatRange(price.low, price.high)}.` : '');

  if (!price || !pkg) return null;
  const link = features.quote ? `/quote?q=${encodeQuote({ items: [selection] })}` : '/contact';

  return (
    <Panel spotlight className="grid gap-8 lg:grid-cols-2 lg:gap-10">
      <div className="space-y-6">
        <div>
          <label htmlFor={selectId} className="spec-label mb-2 block">
            Package
          </label>
          <select
            id={selectId}
            value={packageId}
            onChange={(e) => setPackageId(e.target.value)}
            className="block min-h-11 w-full rounded-sm border border-rule-strong bg-panel px-3 text-[0.9375rem] text-ink focus:border-accent-ink"
          >
            {scoped.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <p className="mt-2 text-sm text-ink-muted">{pkg.summary}</p>
        </div>

        <Segmented
          label="How clear is the scope?"
          value={clarity}
          onChange={setClarity}
          wrap
          options={pricing.clarity.map((c) => ({ value: c.id, label: c.label, hint: signedDelta(c.multiplier) }))}
        />
        <Segmented
          label="How soon do you need it?"
          value={urgency}
          onChange={setUrgency}
          wrap
          options={pricing.urgency.map((u) => ({ value: u.id, label: u.label, hint: signedDelta(u.priceFactor) }))}
        />
      </div>

      <div className="flex flex-col rounded-sm border border-rule bg-panel-alt p-5">
        <p className="spec-label">Expected price</p>
        <p className="mt-1 font-mono text-4xl font-medium text-accent-ink">
          <AnimatedValue value={price.expected} format={formatMoney} />
        </p>
        <RangeBar price={price} className="mt-5" />

        <dl className="mt-6 grid grid-cols-2 gap-4">
          {item.weeks && (
            <div>
              <dt className="spec-label">Duration</dt>
              <dd className="spec-value mt-1">{formatWeeks(item.weeks)}</dd>
            </div>
          )}
          {item.hours && (
            <div>
              <dt className="spec-label">Effort</dt>
              <dd className="spec-value mt-1">{formatHours(item.hours)}</dd>
            </div>
          )}
        </dl>

        <p className="mt-auto pt-6 text-sm text-ink-muted">
          Drivers, add-ons, bundle credits, real dates and payment terms are all in the full builder.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
          <Button to={link} iconRight="arrow-right">
            {features.quote ? 'Continue in the quote builder' : 'Talk to us'}
          </Button>
          <ProposedNotice />
        </div>
        <p className="sr-only" aria-live="polite" aria-atomic="true">
          {announcement}
        </p>
      </div>
    </Panel>
  );
}
