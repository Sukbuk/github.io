import { content } from '../../content';
import type { Driver, PricingPackage } from '../../content';
import { features } from '../../engine/react/instances';
import { formatMoney, formatWeeks } from '../../engine/pricing';
import type { ItemPrice, Selection } from '../../engine/pricing';
import { BILLING_LABEL, percentLabel, signedDelta } from '../../engine/pricing/ui';
import { Button } from '../Button';
import { Chip } from '../Chip';
import { Icon } from '../Icon';
import { SpecList, SpecRow } from '../SpecRow';
import { Segmented } from '../ui/Segmented';
import { Slider } from '../ui/Slider';
import { AnimatedValue } from './AnimatedValue';

const { pricing } = content;

function DriverControl({ driver, value, onChange }: { driver: Driver; value: number | string | undefined; onChange: (value: number | string) => void }) {
  if (driver.type === 'count') {
    const units = typeof value === 'number' ? Math.min(driver.max, Math.max(driver.included, value)) : driver.included;
    return (
      <Slider
        label={driver.label}
        value={units}
        min={driver.included}
        max={driver.max}
        onChange={onChange}
        format={(n) => (n === driver.included ? `${n} included` : `${n}, ${formatMoney((n - driver.included) * driver.unitPrice)} extra`)}
        hint={`${driver.hint} Each one beyond ${driver.included} adds ${formatMoney(driver.unitPrice)}.`}
      />
    );
  }
  const chosen = driver.options.find((o) => o.id === value) ?? driver.options[0];
  return (
    <div>
      <Segmented
        label={driver.label}
        wrap
        value={chosen.id}
        onChange={onChange}
        options={driver.options.map((o) => ({ value: o.id, label: o.label, hint: o.price === 0 ? 'Included' : `+${formatMoney(o.price)}` }))}
      />
      <p className="mt-2 text-sm text-ink-muted">{driver.hint}</p>
    </div>
  );
}

function Choice({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { id: string; label: string; hint: string; delta?: string }[];
  onChange: (id: string) => void;
}) {
  const current = options.find((o) => o.id === value) ?? options[0];
  return (
    <div>
      <Segmented label={label} value={current.id} onChange={onChange} options={options.map((o) => ({ value: o.id, label: o.label, hint: o.delta }))} />
      <p className="mt-2 text-sm text-ink-muted">{current.hint}</p>
    </div>
  );
}

const discountHint = (discount: number): string | undefined => (discount > 0 ? `${percentLabel(discount)} off` : undefined);

/** What this package costs, as one readable figure. */
function itemFigure(item: ItemPrice): { value: number; format: (n: number) => string; unit: string } | null {
  if (item.monthly) return { value: item.monthly.monthlyAfterDiscount, format: formatMoney, unit: '/month' };
  if (item.oneTime) return { value: item.oneTime.expected, format: formatMoney, unit: item.kind === 'scoped' ? 'expected' : '' };
  return null;
}

/**
 * Configuration card for one package in the quote. It shows only the controls the pricing data says apply:
 * drivers, clarity, schedule and payment for scoped work; payment for fixed work; a term for monthly plans.
 */
export function ItemEditor({
  pkg,
  selection,
  item,
  onChange,
  onRemove,
}: {
  pkg: PricingPackage;
  selection: Selection;
  item: ItemPrice;
  onChange: (changes: Partial<Selection>) => void;
  onRemove: () => void;
}) {
  const figure = itemFigure(item);
  const addOns = pkg.addOns.flatMap((id) => pricing.addOns.find((a) => a.id === id) ?? []);
  const paymentOptions = pricing.payment.map((p) => ({ id: p.id, label: p.label, hint: p.hint, delta: discountHint(p.discount) }));
  const headingId = `item-${pkg.id}`;

  return (
    <article aria-labelledby={headingId} className="rounded-lg border border-rule bg-panel">
      <header className="flex items-start justify-between gap-4 border-b border-rule p-4 sm:p-5">
        <div className="min-w-0">
          <Chip variant="muted">{BILLING_LABEL[pkg.kind]}</Chip>
          <h3 id={headingId} className="mt-2 text-xl">{pkg.label}</h3>
          <p className="mt-1 text-sm text-ink-muted">{pkg.summary}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          {figure && (
            <p className="text-right font-mono text-xl font-medium text-accent-ink">
              <AnimatedValue value={figure.value} format={figure.format} />
              {figure.unit && <span className="ml-1 text-xs font-normal text-ink-muted">{figure.unit}</span>}
            </p>
          )}
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${pkg.label} from the quote`}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-sm px-2 text-sm text-ink-muted hover:bg-panel-alt hover:text-ink"
          >
            <Icon name="x" /> Remove
          </button>
        </div>
      </header>

      <div className="space-y-6 p-4 sm:p-5">
        {pkg.kind === 'custom' && (
          <div className="rounded-sm border border-rule bg-panel-alt p-4 text-sm">
            <p className="flex items-start gap-2 text-ink">
              <Icon name="info" className="mt-0.5 shrink-0 text-icon" />
              <span>This package is scoped with you on a call, so it is left out of every total below. The rest of your quote still prices as normal.</span>
            </p>
            <Button to={features.booking ? '/book' : '/contact'} variant="secondary" size="sm" iconRight="arrow-right" className="mt-3">
              {features.booking ? 'Book a scoping call' : 'Contact us'}
            </Button>
          </div>
        )}

        {pkg.kind === 'scoped' && (
          <>
            {pkg.drivers.length > 0 && (
              <div className="grid gap-6 md:grid-cols-2">
                {pkg.drivers.map((d) => (
                  <DriverControl
                    key={d.id}
                    driver={d}
                    value={selection.drivers[d.id]}
                    onChange={(value) => onChange({ drivers: { ...selection.drivers, [d.id]: value } })}
                  />
                ))}
              </div>
            )}
            <Choice
              label="How well defined is the scope?"
              value={selection.clarity}
              onChange={(clarity) => onChange({ clarity })}
              options={pricing.clarity.map((c) => ({ id: c.id, label: c.label, hint: `${c.hint} The estimate range is about plus or minus ${percentLabel(c.band)}.`, delta: signedDelta(c.multiplier) }))}
            />
            <Choice
              label="Schedule"
              value={selection.urgency}
              onChange={(urgency) => onChange({ urgency })}
              options={pricing.urgency.map((u) => ({ id: u.id, label: u.label, hint: u.hint, delta: signedDelta(u.priceFactor) }))}
            />
          </>
        )}

        {(pkg.kind === 'scoped' || pkg.kind === 'fixed') && (
          <Choice label="Payment" value={selection.payment} onChange={(payment) => onChange({ payment })} options={paymentOptions} />
        )}

        {pkg.kind === 'subscription' && (
          <>
            <div>
              <Segmented
                label="Term"
                value={String(selection.term)}
                onChange={(months) => onChange({ term: Number(months) })}
                options={pricing.terms.map((t) => ({ value: String(t.months), label: t.label, hint: pkg.termDiscounts ? discountHint(t.discount) : undefined }))}
              />
              <p className="mt-2 text-sm text-ink-muted">A longer commitment lowers the monthly fee.</p>
            </div>
            <SpecList>
              <SpecRow label="Included">{pkg.hours} engineering hours a month</SpecRow>
              <SpecRow label="Response">{pkg.response}</SpecRow>
              <SpecRow label="Coverage">{pkg.coverage}</SpecRow>
              <SpecRow label="Extra hours">{formatMoney(pkg.overage)} an hour beyond the included hours</SpecRow>
            </SpecList>
          </>
        )}

        {addOns.length > 0 && (
          <fieldset>
            <legend className="spec-label mb-2">Add-ons</legend>
            <div className="grid gap-2 md:grid-cols-2">
              {addOns.map((a) => (
                <label
                  key={a.id}
                  className="flex min-h-11 cursor-pointer items-start gap-3 rounded-sm border border-rule-strong bg-panel px-3 py-2.5 transition-colors duration-300 ease-standard hover:bg-panel-alt has-[:checked]:border-accent has-[:checked]:bg-panel-alt has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus"
                >
                  <input
                    type="checkbox"
                    className="mt-1 size-4 shrink-0 accent-accent"
                    checked={selection.addOns.includes(a.id)}
                    onChange={(e) => onChange({ addOns: e.target.checked ? [...selection.addOns, a.id] : selection.addOns.filter((id) => id !== a.id) })}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="text-sm font-medium text-ink">{a.label}</span>
                      <span className="shrink-0 font-mono text-sm text-accent-ink">+{formatMoney(a.price)}</span>
                    </span>
                    <span className="block text-xs text-ink-muted">
                      {a.hint}
                      {a.weeks > 0 ? ` Adds ${formatWeeks({ min: a.weeks, max: a.weeks })}.` : ''}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <details className="group rounded-sm border border-rule">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-3 text-sm font-medium text-ink hover:bg-panel-alt [&::-webkit-details-marker]:hidden">
            <span>What you get</span>
            <Icon name="chevron-down" className="text-icon transition-transform duration-300 ease-standard group-open:rotate-180" />
          </summary>
          <ul className="space-y-2 border-t border-rule p-3 text-sm">
            {pkg.deliverables.map((d) => (
              <li key={d} className="flex items-start gap-2.5">
                <Icon name="check" className="mt-1 shrink-0 text-accent-ink" />
                <span>{d}</span>
              </li>
            ))}
          </ul>
        </details>
      </div>
    </article>
  );
}
