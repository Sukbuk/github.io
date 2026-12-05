import { useId, useMemo, useState } from 'react';
import { content } from '../../content';
import type { SubscriptionPackage } from '../../content';
import { defaultSelection, encodeQuote, formatMoney, priceItem } from '../../engine/pricing';
import { features } from '../../engine/react/instances';
import { percentLabel } from '../../engine/pricing/ui';
import { Button } from '../Button';
import { Icon } from '../Icon';
import { Segmented } from '../ui/Segmented';

const { pricing } = content;

const isSubscription = (p: { kind: string }): p is SubscriptionPackage => p.kind === 'subscription';

interface Column {
  pkg: SubscriptionPackage;
  monthly: number;
  hours: number;
  perHour: number;
  overage: number;
  discount: number;
  to: string;
}

/** Monthly plans side by side. The price row follows the chosen term, because the engine owns the discount. */
export function TierComparison() {
  const terms = pricing.terms;
  const [months, setMonths] = useState(() => Math.min(...terms.map((t) => t.months)));
  const captionId = useId();

  const columns = useMemo(() => {
    const plans = content.packages.filter(isSubscription);
    return content.tracks
      .map((track) => ({
        track,
        columns: plans
          .filter((p) => content.trackOfPackage(p).id === track.id)
          .map<Column>((pkg) => {
            const selection = defaultSelection(pricing, pkg.id, { term: months });
            const item = priceItem(pricing, selection);
            const monthly = item.monthly?.monthlyAfterDiscount ?? pkg.monthly;
            return {
              pkg,
              monthly,
              hours: pkg.hours,
              perHour: monthly / pkg.hours,
              overage: pkg.overage,
              discount: item.monthly?.termDiscount ?? 0,
              to: features.quote ? `/quote?q=${encodeQuote({ items: [selection] })}` : '/contact',
            };
          }),
      }))
      .filter((g) => g.columns.length > 0);
  }, [months]);

  const all = columns.flatMap((g) => g.columns);
  if (all.length === 0) return null;
  const term = terms.find((t) => t.months === months) ?? terms[0];

  const rowHead = 'sticky left-0 z-10 w-32 min-w-32 border-r border-rule bg-panel px-3 py-3 text-left align-top sm:w-40 sm:min-w-40 sm:px-4';
  const cell = 'min-w-48 border-t border-rule px-4 py-3 align-top text-sm';

  return (
    <div>
      <div className="max-w-xl">
        <Segmented
          label="Commitment"
          value={String(months)}
          onChange={(v) => setMonths(Number(v))}
          options={terms.map((t) => ({
            value: String(t.months),
            label: t.label,
            hint: t.discount > 0 ? `Save ${percentLabel(t.discount)}` : 'List price',
          }))}
        />
      </div>
      <p className="mt-3 text-sm text-ink-muted lg:hidden">
        <Icon name="arrow-right" className="mr-1 inline align-text-bottom" size={16} />
        Scroll sideways to compare every plan.
      </p>

      <div
        role="region"
        aria-labelledby={captionId}
        tabIndex={0}
        className="scroll-thin mt-4 overflow-x-auto rounded-lg border border-rule bg-panel focus-visible:outline-2 focus-visible:outline-focus"
      >
        <table className="w-full border-collapse">
          <caption id={captionId} className="sr-only">
            Monthly plans compared, priced for a {term.label.toLowerCase()} commitment
          </caption>
          <thead>
            {columns.length > 1 && (
              <tr>
                <td className={`${rowHead} border-b border-rule`} />
                {columns.map((g) => (
                  <th
                    key={g.track.id}
                    scope="colgroup"
                    colSpan={g.columns.length}
                    className="spec-label border-b border-l border-rule bg-panel-alt px-4 py-2 text-left"
                  >
                    {g.track.label}
                  </th>
                ))}
              </tr>
            )}
            <tr>
              <th scope="col" className={`${rowHead} border-b border-rule`}>
                <span className="sr-only">Plan</span>
              </th>
              {all.map(({ pkg }) => (
                <th key={pkg.id} scope="col" className="min-w-48 border-b border-l border-rule px-4 py-3 text-left align-top">
                  <span className="block text-lg font-semibold text-ink">{pkg.label}</span>
                  <span className="mt-1 block text-sm font-normal text-ink-muted">{pkg.summary}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row" className={`${rowHead} border-t`}>
                <span className="spec-label">Per month</span>
              </th>
              {all.map((c) => (
                <td key={c.pkg.id} className={`${cell} border-l`}>
                  <span className="font-mono text-2xl font-medium tabular-nums text-accent-ink">{formatMoney(c.monthly)}</span>
                  {c.discount > 0 ? (
                    <span className="mt-1 block text-xs text-ink-muted">
                      <span className="line-through">{formatMoney(c.pkg.monthly)}</span> list, {percentLabel(c.discount)} term discount
                    </span>
                  ) : (
                    <span className="mt-1 block text-xs text-ink-muted">List price</span>
                  )}
                </td>
              ))}
            </tr>
            <Row label="Hours included" head={rowHead} cell={cell} values={all.map((c) => `${c.hours} per month`)} keys={all.map((c) => c.pkg.id)} mono />
            <Row label="Effective rate" head={rowHead} cell={cell} values={all.map((c) => `${formatMoney(Math.round(c.perHour))} per hour`)} keys={all.map((c) => c.pkg.id)} mono />
            <Row label="Extra hours" head={rowHead} cell={cell} values={all.map((c) => `${formatMoney(c.overage)} per hour`)} keys={all.map((c) => c.pkg.id)} mono />
            <Row label="Response" head={rowHead} cell={cell} values={all.map((c) => c.pkg.response)} keys={all.map((c) => c.pkg.id)} />
            <Row label="Coverage" head={rowHead} cell={cell} values={all.map((c) => c.pkg.coverage)} keys={all.map((c) => c.pkg.id)} />
            <tr>
              <th scope="row" className={`${rowHead} border-t`}>
                <span className="spec-label">Includes</span>
              </th>
              {all.map((c) => (
                <td key={c.pkg.id} className={`${cell} border-l`}>
                  <ul className="space-y-2">
                    {c.pkg.deliverables.map((d) => (
                      <li key={d} className="flex items-start gap-2">
                        <Icon name="check" className="mt-0.5 shrink-0 text-accent-ink" size={16} />
                        <span>{d}</span>
                      </li>
                    ))}
                  </ul>
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row" className={`${rowHead} border-t`}>
                <span className="sr-only">Choose</span>
              </th>
              {all.map((c) => (
                <td key={c.pkg.id} className={`${cell} border-l`}>
                  <Button to={c.to} size="sm" variant="secondary" iconRight="arrow-right">
                    {features.quote ? 'Price this plan' : 'Talk to us'}
                  </Button>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Row({
  label,
  values,
  keys,
  head,
  cell,
  mono = false,
}: {
  label: string;
  values: string[];
  keys: string[];
  head: string;
  cell: string;
  mono?: boolean;
}) {
  return (
    <tr>
      <th scope="row" className={`${head} border-t`}>
        <span className="spec-label">{label}</span>
      </th>
      {values.map((v, i) => (
        <td key={keys[i]} className={`${cell} border-l ${mono ? 'font-mono tabular-nums' : ''}`}>
          {v}
        </td>
      ))}
    </tr>
  );
}
