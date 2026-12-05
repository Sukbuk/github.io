import { useId, useMemo, useState, type PointerEvent } from 'react';
import { formatMoney } from '../../engine/pricing';
import type { RoiInput, RoiResult } from '../../engine/pricing';
import { formatMonths, monthTicks, roiChart, roiSeries, roiSummary, type ChartBox } from '../../engine/pricing/ui';
import { cx } from '../../lib/cx';
import { Icon } from '../Icon';
import { Slider } from '../ui/Slider';
import { useElementWidth } from './useElementWidth';

const compact = (n: number): string => formatMoney(n, { compact: true });

function Reading({ label, value, tone }: { label: string; value: string; tone?: 'success' | 'warn' }) {
  return (
    <div>
      <dt className="spec-label">{label}</dt>
      <dd className={cx('mt-1 font-mono text-lg font-medium tabular-nums', tone === 'success' ? 'text-success-ink' : tone === 'warn' ? 'text-warn-ink' : 'text-ink')}>
        {value}
      </dd>
    </div>
  );
}

/**
 * Cumulative cost against cumulative savings, hand-drawn in SVG. Both are straight lines, so the picture
 * is really two numbers: where the savings line crosses the cost line is the payback month. Hover, drag or
 * use the slider to read any month; the table below carries the same figures for anyone not using the picture.
 */
export function RoiChart({ input, result }: { input: RoiInput; result: RoiResult }) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const uid = useId();
  const months = result.horizon.months;
  const [picked, setPicked] = useState<number | null>(null);
  const inspect = Math.min(picked ?? months, months);

  const height = Math.round(Math.min(360, Math.max(240, width * 0.52)));
  const model = useMemo(() => {
    const box: ChartBox = { width, height, margin: { top: 26, right: 18, bottom: 34, left: width < 480 ? 50 : 62 } };
    return roiChart(result, box);
  }, [result, width, height]);
  const points = useMemo(() => roiSeries(result), [result]);
  const point = points[inspect] ?? points[points.length - 1];
  const summary = roiSummary(input, result);
  const { plot, payback } = model;

  const scrub = (e: PointerEvent<SVGRectElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const fraction = rect.width > 0 ? (e.clientX - rect.left) / rect.width : 1;
    setPicked(Math.round(Math.min(1, Math.max(0, fraction)) * months));
  };

  const anchor = payback ? (payback.x > plot.right - 80 ? 'end' : payback.x < plot.left + 70 ? 'start' : 'middle') : 'middle';
  const tableMonths = monthTicks(months);

  return (
    <div>
      <ul className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ink-muted" aria-label="Chart key">
        <li className="flex items-center gap-2">
          <svg aria-hidden width="28" height="8" className="shrink-0"><line x1="0" x2="28" y1="4" y2="4" className="stroke-accent" strokeWidth="3" /></svg>
          Savings so far
        </li>
        <li className="flex items-center gap-2">
          <svg aria-hidden width="28" height="8" className="shrink-0"><line x1="0" x2="28" y1="4" y2="4" className="stroke-ink" strokeWidth="2" strokeDasharray="6 4" /></svg>
          Cost so far (build plus upkeep)
        </li>
      </ul>

      <div ref={ref} className="mt-3">
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-labelledby={`${uid}-title ${uid}-desc`}
          className="block max-w-full select-none"
        >
          <title id={`${uid}-title`}>{`Cumulative cost and savings over ${months} months`}</title>
          <desc id={`${uid}-desc`}>{summary}</desc>

          {model.yTicks.map((t) => (
            <g key={t.value}>
              <line x1={plot.left} x2={plot.right} y1={t.y} y2={t.y} className="stroke-rule" strokeWidth="1" />
              <text x={plot.left - 8} y={t.y} dy="0.32em" textAnchor="end" className="fill-ink-muted font-mono text-[11px]">
                {compact(t.value)}
              </text>
            </g>
          ))}
          {model.xTicks.map((t) => (
            <g key={t.value}>
              <line x1={t.x} x2={t.x} y1={plot.bottom} y2={plot.bottom + 5} className="stroke-rule-strong" strokeWidth="1" />
              <text x={t.x} y={plot.bottom + 20} textAnchor="middle" className="fill-ink-muted font-mono text-[11px]">
                {t.value}
              </text>
            </g>
          ))}
          <line x1={plot.left} x2={plot.right} y1={plot.bottom} y2={plot.bottom} className="stroke-rule-strong" strokeWidth="1" />
          <text x={plot.right} y={plot.bottom + 32} textAnchor="end" className="fill-ink-muted text-[11px]">
            Months
          </text>

          {model.lossArea && <path d={model.lossArea} className="fill-warn-ink/10" />}
          {model.gainArea && <path d={model.gainArea} className="fill-success-ink/10" />}
          <path d={model.costPath} className="fill-none stroke-ink" strokeWidth="2" strokeDasharray="6 4" />
          <path d={model.savingsPath} className="fill-none stroke-accent" strokeWidth="3" strokeLinecap="round" />

          {payback && (
            <g>
              <line x1={payback.x} x2={payback.x} y1={plot.top} y2={plot.bottom} className="stroke-ink-muted" strokeWidth="1" strokeDasharray="2 3" />
              <circle cx={payback.x} cy={payback.y} r="5" className="fill-panel stroke-accent" strokeWidth="2.5" />
              <text x={payback.x} y={plot.top - 10} textAnchor={anchor} className="fill-ink font-mono text-[11px] font-medium">
                {`Payback ${formatMonths(payback.month)}`}
              </text>
            </g>
          )}

          <g aria-hidden>
            <line x1={model.x(inspect)} x2={model.x(inspect)} y1={plot.top} y2={plot.bottom} className="stroke-ink" strokeWidth="1" />
            <circle cx={model.x(inspect)} cy={model.y(point.savings)} r="4" className="fill-accent" />
            <circle cx={model.x(inspect)} cy={model.y(point.cost)} r="4" className="fill-ink" />
          </g>

          <rect
            x={plot.left}
            y={plot.top}
            width={Math.max(0, plot.right - plot.left)}
            height={Math.max(0, plot.bottom - plot.top)}
            fill="transparent"
            style={{ touchAction: 'pan-y' }}
            onPointerMove={scrub}
            onPointerDown={scrub}
          />
        </svg>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-rule pt-4 sm:grid-cols-4">
        <Reading label="Month" value={String(inspect)} />
        <Reading label="Savings so far" value={formatMoney(point.savings)} />
        <Reading label="Cost so far" value={formatMoney(point.cost)} />
        <Reading label="Ahead or behind" value={formatMoney(point.net)} tone={point.net >= 0 ? 'success' : 'warn'} />
      </dl>

      <Slider
        className="mt-5"
        label="Inspect a month"
        value={inspect}
        min={0}
        max={months}
        step={1}
        onChange={setPicked}
        format={(n) => `Month ${n}`}
      />

      <details className="group mt-5 rounded-sm border border-rule">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 text-sm font-medium text-ink hover:bg-panel-alt [&::-webkit-details-marker]:hidden">
          Show the chart as a table
          <Icon name="chevron-down" className="text-icon transition-transform duration-300 ease-standard group-open:rotate-180" />
        </summary>
        <div className="scroll-thin overflow-x-auto border-t border-rule">
          <table className="w-full min-w-96 text-sm">
            <caption className="sr-only">Cumulative savings, cost and net by month</caption>
            <thead>
              <tr className="text-left">
                <th scope="col" className="spec-label px-4 py-2">Month</th>
                <th scope="col" className="spec-label px-4 py-2 text-right">Savings</th>
                <th scope="col" className="spec-label px-4 py-2 text-right">Cost</th>
                <th scope="col" className="spec-label px-4 py-2 text-right">Net</th>
              </tr>
            </thead>
            <tbody className="font-mono tabular-nums">
              {tableMonths.map((m) => {
                const p = points[m];
                return (
                  <tr key={m} className="border-t border-rule">
                    <th scope="row" className="px-4 py-2 text-left font-medium">{m}</th>
                    <td className="px-4 py-2 text-right">{formatMoney(p.savings)}</td>
                    <td className="px-4 py-2 text-right">{formatMoney(p.cost)}</td>
                    <td className="px-4 py-2 text-right">{formatMoney(p.net)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
