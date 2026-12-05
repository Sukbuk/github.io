import { useState } from 'react';
import { content } from '../../content';
import { defaultSelection, formatMoney, priceItem } from '../../engine/pricing';
import type { RoiInput } from '../../engine/pricing';
import { Field } from '../Field';
import { Slider } from '../ui/Slider';
import { ProposedNotice } from './ProposedNotice';

const { pricing } = content;

/** Keeps what the visitor typed (including an empty box) while reporting valid non-negative numbers upward. */
function MoneyField({ label, hint, value, onChange }: { label: string; hint: string; value: number; onChange: (n: number) => void }) {
  const [draft, setDraft] = useState(String(value));
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    if (Number(draft) !== value) setDraft(String(value));
  }

  const number = draft.trim() === '' ? 0 : Number(draft);
  const invalid = !Number.isFinite(number) || number < 0;

  return (
    <Field
      label={`${label} (${pricing.currency})`}
      hint={hint}
      error={invalid ? 'Enter zero or more.' : undefined}
      type="number"
      inputMode="decimal"
      min={0}
      step={500}
      value={draft}
      onChange={(e) => {
        setDraft(e.target.value);
        const n = e.target.value.trim() === '' ? 0 : Number(e.target.value);
        if (Number.isFinite(n) && n >= 0) onChange(n);
      }}
      onBlur={() => setDraft(String(value))}
      className="[&_input]:font-mono"
    />
  );
}

const SCOPED = content.packages.filter((p) => p.kind === 'scoped');
const SIZES = SCOPED.map((p) => ({ id: p.id, label: p.label, amount: priceItem(pricing, defaultSelection(pricing, p.id)).oneTime?.expected ?? 0 })).filter(
  (s) => s.amount > 0,
);

/** The calculator's inputs. Everything is a slider or a number box, and the build cost can start from a real package price. */
export function RoiInputs({ input, onChange }: { input: RoiInput; onChange: (patch: Partial<RoiInput>) => void }) {
  const grow = (base: number, value: number) => Math.max(base, Math.ceil(value));

  return (
    <div className="space-y-8">
      <fieldset className="space-y-5">
        <legend className="spec-label mb-4">The task today</legend>
        <Slider
          label="Runs per week"
          value={input.runsPerWeek}
          min={0}
          max={grow(200, input.runsPerWeek)}
          onChange={(runsPerWeek) => onChange({ runsPerWeek })}
          hint="How many times someone does it."
        />
        <Slider
          label="Minutes each time"
          value={input.minutesEach}
          min={0}
          max={grow(240, input.minutesEach)}
          onChange={(minutesEach) => onChange({ minutesEach })}
          format={(n) => `${n} min`}
          hint="Include the checking and the fixing."
        />
        <Slider
          label="Hourly cost of the time"
          value={input.hourlyCost}
          min={0}
          max={grow(300, input.hourlyCost)}
          step={5}
          onChange={(hourlyCost) => onChange({ hourlyCost })}
          format={(n) => `${formatMoney(n)}/h`}
          hint="Salary plus overhead, not just wages."
        />
      </fieldset>

      <fieldset className="space-y-5">
        <legend className="spec-label mb-4">The automation</legend>
        <Slider
          label="Share of the task it removes"
          value={Math.round(input.automationShare * 100)}
          min={0}
          max={100}
          step={5}
          onChange={(percent) => onChange({ automationShare: percent / 100 })}
          format={(n) => `${n}%`}
          hint="Be conservative. Few tasks vanish completely."
        />
        <MoneyField
          label="Build cost"
          value={input.buildCost}
          onChange={(buildCost) => onChange({ buildCost })}
          hint="One time, paid before any saving starts."
        />
        {SIZES.length > 0 && (
          <div role="group" aria-label="Use a package price as the build cost">
            <p className="spec-label mb-2">Or start from a package</p>
            <div className="flex flex-wrap gap-2">
              {SIZES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={input.buildCost === s.amount}
                  onClick={() => onChange({ buildCost: s.amount })}
                  className="inline-flex min-h-11 items-center gap-2 rounded-sm border border-rule-strong px-3 text-sm text-ink transition-colors duration-300 ease-standard hover:border-accent-ink aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-on-accent"
                >
                  <span>{s.label}</span>
                  <span className="font-mono tabular-nums">{formatMoney(s.amount)}</span>
                </button>
              ))}
            </div>
            <ProposedNotice className="mt-2" />
          </div>
        )}
        <MoneyField
          label="Upkeep per year"
          value={input.yearlyUpkeep}
          onChange={(yearlyUpkeep) => onChange({ yearlyUpkeep })}
          hint="Hosting, fixes and changes once it is live."
        />
      </fieldset>

      <fieldset>
        <legend className="spec-label mb-4">How far to look</legend>
        <Slider
          label="Horizon"
          value={input.horizonMonths}
          min={1}
          max={grow(60, input.horizonMonths)}
          onChange={(horizonMonths) => onChange({ horizonMonths })}
          format={(n) => `${n} months`}
        />
      </fieldset>
    </div>
  );
}
