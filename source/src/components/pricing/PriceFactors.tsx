import type { ReactNode } from 'react';
import { content } from '../../content';
import { percentLabel, signedDelta } from '../../engine/pricing/ui';
import { Panel } from '../Panel';
import { IconTile } from '../ui/Stat';

const { pricing } = content;

/** A thin bar scaled against the largest factor in its group. Decorative: the figure beside it carries the meaning. */
function FactorBar({ value, max }: { value: number; max: number }) {
  const pct = max <= 0 ? 0 : Math.min(100, Math.max(0, (value / max) * 100));
  return (
    <span aria-hidden className="mt-2 block h-1 w-full overflow-hidden rounded-xs bg-mat">
      <span className="block h-full bg-accent" style={{ width: `${pct}%` }} />
    </span>
  );
}

function Factor({ icon, title, lede, children }: { icon: string; title: string; lede: string; children: ReactNode }) {
  return (
    <Panel className="flex h-full flex-col">
      <IconTile name={icon} />
      <h3 className="mt-4 text-xl">{title}</h3>
      <p className="mt-2 text-sm text-ink-muted">{lede}</p>
      <ul className="mt-5 flex-1 divide-y divide-rule border-y border-rule">{children}</ul>
    </Panel>
  );
}

function FactorRow({ label, hint, figure, note, bar }: { label: string; hint: string; figure: string; note?: string; bar?: ReactNode }) {
  return (
    <li className="py-3">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-semibold text-ink">{label}</span>
        <span className="font-mono text-sm tabular-nums text-accent-ink">{figure}</span>
      </div>
      <p className="mt-1 text-sm text-ink-muted">{hint}</p>
      {note && <p className="spec-label mt-1">{note}</p>}
      {bar}
    </li>
  );
}

/** The levers behind a scoped price, read straight from the pricing data so the page can never disagree with the quote. */
export function PriceFactors() {
  const topClarity = Math.max(...pricing.clarity.map((c) => c.multiplier));
  const topUrgency = Math.max(...pricing.urgency.map((u) => u.priceFactor));
  const topDiscount = Math.max(...pricing.payment.map((p) => p.discount), ...pricing.terms.map((t) => t.discount));
  const prepay = pricing.payment.find((p) => p.discount > 0);

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Factor
        icon="compass"
        title="How clear the scope is"
        lede="Unknowns cost more to deliver and widen the estimate range. Writing the scope down narrows both."
      >
        {pricing.clarity.map((c) => (
          <FactorRow
            key={c.id}
            label={c.label}
            hint={c.hint}
            figure={signedDelta(c.multiplier)}
            note={`Range plus or minus ${percentLabel(c.band)}`}
            bar={<FactorBar value={c.multiplier} max={topClarity} />}
          />
        ))}
      </Factor>

      <Factor
        icon="timer"
        title="How soon you need it"
        lede="A tighter schedule costs more and a relaxed one costs less, and the timeline moves the other way."
      >
        {pricing.urgency.map((u) => (
          <FactorRow
            key={u.id}
            label={u.label}
            hint={u.hint}
            figure={signedDelta(u.priceFactor)}
            note={`Timeline ${signedDelta(u.durationFactor).toLowerCase()}`}
            bar={<FactorBar value={u.priceFactor} max={topUrgency} />}
          />
        ))}
      </Factor>

      <Factor
        icon="receipt"
        title="How you pay"
        lede={
          prepay
            ? `One-time work is billed by milestone unless you pay upfront, which takes ${percentLabel(prepay.discount)} off. Monthly plans take a term discount instead.`
            : 'One-time work is billed by milestone. Monthly plans are billed monthly.'
        }
      >
        {pricing.payment.map((p) => (
          <FactorRow
            key={p.id}
            label={p.label}
            hint={p.hint}
            figure={p.discount > 0 ? `-${percentLabel(p.discount)}` : 'List price'}
            bar={<FactorBar value={p.discount} max={topDiscount} />}
          />
        ))}
        {pricing.terms.map((t) => (
          <FactorRow
            key={t.months}
            label={`Monthly plan, ${t.label.toLowerCase()}`}
            hint={t.discount > 0 ? 'Discount on the monthly price for committing to the term.' : 'The shortest commitment, at the list price.'}
            figure={t.discount > 0 ? `-${percentLabel(t.discount)}` : 'List price'}
            bar={<FactorBar value={t.discount} max={topDiscount} />}
          />
        ))}
      </Factor>
    </div>
  );
}
