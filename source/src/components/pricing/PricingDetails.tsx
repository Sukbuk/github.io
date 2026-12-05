import { useMemo, useState } from 'react';
import { content } from '../../content';
import { defaultSelection, encodeQuote, formatMoney, formatWeeks, priceQuote } from '../../engine/pricing';
import { features } from '../../engine/react/instances';
import { formatSigned, percentLabel } from '../../engine/pricing/ui';
import { Button } from '../Button';
import { Icon } from '../Icon';
import { Panel } from '../Panel';
import { SpecList, SpecRow } from '../SpecRow';
import { IconTile } from '../ui/Stat';
import { quoteContext } from '../quote/quoteContext';

const { pricing } = content;

/** The hourly rate card, with the blended rate the hour estimates are built on. */
export function RatesCard() {
  return (
    <Panel className="h-full">
      <IconTile name="banknote" />
      <h3 className="mt-4 text-xl">Rate card</h3>
      <p className="mt-2 text-sm text-ink-muted">
        Used for change requests and any work billed by the hour.
      </p>
      <ul className="mt-5 divide-y divide-rule border-y border-rule">
        {pricing.rates.map((r) => (
          <li key={r.id} className="flex min-h-11 items-center justify-between gap-4 py-2">
            <span className="text-ink">{r.label}</span>
            <span className="font-mono tabular-nums text-ink">
              {formatMoney(r.hourly)}
              <span className="text-ink-muted"> /hour</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-ink-muted">
        Hour estimates on a quote assume a blended rate of <span className="font-mono tabular-nums text-ink">{formatMoney(pricing.blendedRate)}</span> per hour.
      </p>
    </Panel>
  );
}

/** Quote validity, payment and plan terms at a glance, all read from the pricing data. */
export function TermsGlance() {
  const overage = content.packages.flatMap((p) => (p.kind === 'subscription' ? [p.overage] : []));
  const lowOverage = Math.min(...overage);
  const highOverage = Math.max(...overage);

  return (
    <Panel className="h-full">
      <IconTile name="file-text" />
      <h3 className="mt-4 text-xl">Terms at a glance</h3>
      <SpecList className="mt-4">
        <SpecRow label="Quote valid">{pricing.validDays} days from the day you build it</SpecRow>
        <SpecRow label="Currency">{pricing.currency}</SpecRow>
        <SpecRow label="One-time work">
          <ul className="space-y-1">
            {pricing.payment.map((p) => (
              <li key={p.id}>
                {p.label}
                {p.discount > 0 && <span className="text-ink-muted">, saves {percentLabel(p.discount)}</span>}
              </li>
            ))}
          </ul>
        </SpecRow>
        <SpecRow label="Monthly plans">
          {pricing.terms.map((t) => `${t.label}${t.discount > 0 ? ` (-${percentLabel(t.discount)})` : ''}`).join(', ')}
        </SpecRow>
        {overage.length > 0 && (
          <SpecRow label="Extra hours">
            {lowOverage === highOverage
              ? `${formatMoney(lowOverage)} per hour beyond a plan`
              : `${formatMoney(lowOverage)} to ${formatMoney(highOverage)} per hour beyond a plan, depending on the plan`}
          </SpecRow>
        )}
      </SpecList>
    </Panel>
  );
}

/** Every add-on with its price, its time cost and the packages it can attach to. */
export function AddOnsList() {
  if (pricing.addOns.length === 0) return null;
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {pricing.addOns.map((a) => {
        const on = content.packages.filter((p) => p.addOns.includes(a.id));
        return (
          <li key={a.id}>
            <Panel tone="alt" className="flex h-full flex-col p-5">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-base font-semibold">{a.label}</h3>
                <span className="font-mono tabular-nums text-accent-ink">{formatMoney(a.price)}</span>
              </div>
              <p className="mt-2 flex-1 text-sm text-ink-muted">{a.hint}</p>
              <p className="spec-label mt-4">
                {a.weeks > 0 ? `Adds ${formatWeeks({ min: a.weeks, max: a.weeks })}` : 'No extra time'}
              </p>
              {on.length > 0 && <p className="mt-1 text-xs text-ink-muted">Available with {on.map((p) => p.label).join(', ')}</p>}
            </Panel>
          </li>
        );
      })}
    </ul>
  );
}

/** Each bundle credit, shown with a worked example priced by the engine rather than typed in. */
export function BundleExplainer() {
  const [ctx] = useState(() => quoteContext(new Date()));
  const examples = useMemo(
    () =>
      pricing.bundles.flatMap((bundle) => {
        const partner = bundle.with[0];
        if (!partner || !content.packageById(bundle.credit) || !content.packageById(partner)) return [];
        const items = [defaultSelection(pricing, bundle.credit), defaultSelection(pricing, partner)];
        return [{ bundle, items, price: priceQuote(pricing, { items }, ctx) }];
      }),
    [ctx],
  );
  if (examples.length === 0) return null;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {examples.map(({ bundle, items, price }) => (
        <Panel key={bundle.id} className="flex flex-col">
          <div className="flex items-center gap-3">
            <IconTile name="percent" />
            <h3 className="text-xl">{bundle.label}</h3>
          </div>
          <p className="mt-3 text-ink-muted">{bundle.hint}</p>
          <p className="mt-2 text-sm text-ink-muted">
            Applies when {content.packageById(bundle.credit)?.label ?? 'the credited package'} is quoted with{' '}
            {bundle.with.map((id) => content.packageById(id)?.label ?? id).join(', ')}.
          </p>

          <div className="mt-5 rounded-sm border border-rule bg-panel-alt p-4">
            <p className="spec-label">Worked example at standard options</p>
            <dl className="mt-3 space-y-2 text-sm">
              {price.items.map((item) => (
                <div key={item.packageId} className="flex items-baseline justify-between gap-4">
                  <dt className="text-ink">{item.label}</dt>
                  <dd className="font-mono tabular-nums">{formatMoney(item.oneTime?.expected ?? 0)}</dd>
                </div>
              ))}
              {price.credits.map((c) => (
                <div key={`${c.bundleId}-${c.appliesTo}`} className="flex items-baseline justify-between gap-4 text-success-ink">
                  <dt>{c.label}</dt>
                  <dd className="font-mono tabular-nums">{formatSigned(c.amount)}</dd>
                </div>
              ))}
              <div className="flex items-baseline justify-between gap-4 border-t border-rule-strong pt-2 font-semibold text-ink">
                <dt>Together</dt>
                <dd className="font-mono tabular-nums">{formatMoney(price.oneTime.expected)}</dd>
              </div>
            </dl>
          </div>

          {features.quote && (
            <Button to={`/quote?q=${encodeQuote({ items })}`} variant="secondary" size="sm" iconRight="arrow-right" className="mt-5 self-start">
              Open this combination
            </Button>
          )}
        </Panel>
      ))}
    </div>
  );
}

/** The commitments that reduce buyer risk, straight from the pricing data. */
export function Guarantees() {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {pricing.guarantees.map((g) => (
        <li key={g.id}>
          <Panel className="h-full p-5">
            <Icon name="circle-check" size={24} className="text-success-ink" />
            <h3 className="mt-3 text-lg">{g.title}</h3>
            <p className="mt-2 text-sm text-ink-muted">{g.body}</p>
          </Panel>
        </li>
      ))}
    </ul>
  );
}
