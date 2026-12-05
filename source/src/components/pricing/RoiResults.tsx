import { formatMoney } from '../../engine/pricing';
import type { RoiInput, RoiResult } from '../../engine/pricing';
import { paybackLabel, roiSummary } from '../../engine/pricing/ui';
import { Chip } from '../Chip';
import { Icon } from '../Icon';
import { Panel } from '../Panel';
import { AnimatedValue } from '../quote/AnimatedValue';
import { useSettled } from '../quote/useCountUp';
import { Stat } from '../ui/Stat';
import { RoiChart } from './RoiChart';

type Tone = 'neutral' | 'accent' | 'success' | 'warn' | 'error';

const moneyTone = (n: number): Tone => (n > 0 ? 'success' : n < 0 ? 'warn' : 'neutral');

function Sensitivity({ result }: { result: RoiResult }) {
  const rows = [{ label: 'Your numbers', paybackMonths: result.paybackMonths }, ...result.sensitivity];
  const top = Math.max(1, ...rows.map((r) => r.paybackMonths ?? 0));
  return (
    <Panel>
      <h3 className="text-xl">How sensitive is the payback?</h3>
      <p className="mt-2 text-sm text-ink-muted">
        Each line moves one input by a quarter and shows the new payback. The shorter the bar, the sooner it pays for itself.
      </p>
      <ul className="mt-5 divide-y divide-rule border-y border-rule">
        {rows.map((r, i) => (
          <li key={r.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-3 sm:grid-cols-[12rem_minmax(0,1fr)_6rem]">
            <span className={i === 0 ? 'font-semibold text-ink' : 'text-ink'}>{r.label}</span>
            <span className="font-mono text-sm tabular-nums text-ink sm:order-3 sm:text-right">{paybackLabel(r.paybackMonths)}</span>
            <span aria-hidden className="col-span-2 block h-1.5 overflow-hidden rounded-xs bg-mat sm:order-2 sm:col-span-1">
              <span
                className={r.paybackMonths === null ? 'block h-full w-full bg-error-ink/40' : i === 0 ? 'block h-full bg-accent' : 'block h-full bg-ink-muted'}
                style={r.paybackMonths === null ? undefined : { width: `${Math.max(2, ((r.paybackMonths ?? 0) / top) * 100)}%` }}
              />
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** The plain-English result, the key figures, the chart, how fragile the answer is, and any warnings. */
export function RoiResults({ input, result }: { input: RoiInput; result: RoiResult }) {
  const summary = roiSummary(input, result);
  const announced = useSettled(summary);
  const { months, net, roiPct } = result.horizon;

  return (
    <div className="space-y-6">
      <Panel spotlight>
        <div className="flex flex-wrap items-center gap-3">
          <Chip variant="accent">Illustrative</Chip>
          <p className="text-sm text-ink-muted">A back-of-envelope model, not a promise of savings.</p>
        </div>
        <p className="mt-4 text-lg leading-relaxed text-ink">{summary}</p>
        <p className="sr-only" aria-live="polite" aria-atomic="true">
          {announced}
        </p>
      </Panel>

      <Panel>
        <div className="grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3">
          <Stat
            label="Payback"
            value={paybackLabel(result.paybackMonths)}
            tone={result.paybackMonths === null ? 'error' : result.paybackMonths > months ? 'warn' : 'success'}
          />
          <Stat label="Net per year" value={<AnimatedValue value={result.netYearly} format={formatMoney} />} tone={moneyTone(result.netYearly)} />
          <Stat label={`Net after ${months} months`} value={<AnimatedValue value={net} format={formatMoney} />} tone={moneyTone(net)} />
          <Stat
            label="Return on the build"
            value={input.buildCost > 0 ? <AnimatedValue value={roiPct} format={(n) => `${Math.round(n)}%`} /> : 'Not applicable'}
            tone={input.buildCost > 0 ? moneyTone(roiPct) : 'neutral'}
          />
          <Stat label="The task costs today" value={<AnimatedValue value={result.yearlyCost} format={formatMoney} />} note="per year" />
          <Stat label="Hours on the task" value={<AnimatedValue value={result.hoursPerYear} format={(n) => Math.round(n).toLocaleString('en-US')} />} note="per year" />
        </div>
      </Panel>

      <Panel>
        <h3 className="text-xl">Cost against savings</h3>
        <p className="mb-5 mt-2 text-sm text-ink-muted">
          Where the solid line passes the dashed one, the build has paid for itself.
        </p>
        <RoiChart input={input} result={result} />
      </Panel>

      <Sensitivity result={result} />

      {result.warnings.length > 0 && (
        <ul role="status" className="space-y-2 rounded-sm border border-rule bg-panel-alt p-4 text-sm">
          {result.warnings.map((w) => (
            <li key={w} className="flex items-start gap-2 text-ink">
              <Icon name="warning" className="mt-0.5 shrink-0 text-warn-ink" />
              <span>{w}</span>
            </li>
          ))}
        </ul>
      )}

      <details className="group rounded-lg border border-rule bg-panel">
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-5 text-base font-semibold text-ink hover:bg-panel-alt [&::-webkit-details-marker]:hidden">
          How this is calculated
          <Icon name="chevron-down" className="text-icon transition-transform duration-300 ease-standard group-open:rotate-180" />
        </summary>
        <div className="space-y-3 border-t border-rule p-5 text-sm text-ink-muted">
          <ol className="list-decimal space-y-1.5 pl-5">
            <li>Hours per year = runs per week × minutes each ÷ 60 × 52.</li>
            <li>What the task costs = hours per year × hourly cost.</li>
            <li>Savings = what the task costs × the share the automation removes.</li>
            <li>Net per year = savings minus yearly upkeep.</li>
            <li>Payback = build cost ÷ (net per year ÷ 12). The build is paid at month zero.</li>
          </ol>
          <p>
            Not modelled: ramp-up time, discounting, fewer errors, growth in volume and inflation. Treat the answer as a way to
            compare ideas, and check it against your real numbers before you commit.
          </p>
        </div>
      </details>
    </div>
  );
}
