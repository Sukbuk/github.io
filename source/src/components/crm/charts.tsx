import { useId, useMemo, useState, type ReactNode } from 'react';
import { cx } from '../../lib/cx';
import { formatMoney } from '../../engine/pricing';
import { barPercents, columnChart, forecastBuckets, formatPercent, monthLabel, plural, stackSegments, type ForecastBucketView } from '../../engine/crm/ui';
import type { Forecast } from '../../engine/crm';
import { Card, DataTable, ToggleGroup } from './bits';
import { useElementWidth } from './hooks';

export type Tone = 'accent' | 'success' | 'error' | 'warn' | 'mat';

const FILL: Record<Tone, string> = {
  accent: 'fill-accent',
  success: 'fill-success',
  error: 'fill-error',
  warn: 'fill-warn',
  mat: 'fill-rule-strong',
};

const SWATCH: Record<Tone, string> = {
  accent: 'bg-accent',
  success: 'bg-success',
  error: 'bg-error',
  warn: 'bg-warn',
  mat: 'bg-rule-strong',
};

interface ChartCardProps {
  title: string;
  subtitle?: string;
  /** Names the table for assistive technology. */
  caption: string;
  head: readonly string[];
  rows: readonly (readonly (string | number)[])[];
  actions?: ReactNode;
  className?: string;
  /** Shown instead of the chart when there is nothing to plot. */
  empty?: string;
  children: ReactNode;
}

/** A chart that always has its table: hidden from sight in chart view (but read by screen readers), shown in table view. */
export function ChartCard({ title, subtitle, caption, head, rows, actions, className, empty, children }: ChartCardProps) {
  const [view, setView] = useState<'chart' | 'table'>('chart');
  return (
    <Card
      title={title}
      subtitle={subtitle}
      className={className}
      actions={
        <>
          {actions}
          {!empty && (
            <ToggleGroup
              label={`${title}: view as`}
              value={view}
              onChange={setView}
              options={[
                { value: 'chart', label: 'Chart', icon: 'bar-chart' },
                { value: 'table', label: 'Table', icon: 'table' },
              ]}
            />
          )}
        </>
      }
    >
      {empty ? (
        <p className="py-6 text-center text-sm text-ink-muted">{empty}</p>
      ) : (
        <>
          <div aria-hidden hidden={view === 'table'}>
            {children}
          </div>
          <div className={view === 'chart' ? 'sr-only' : undefined}>
            <DataTable caption={caption} head={head} rows={rows} />
          </div>
        </>
      )}
    </Card>
  );
}

// ---- Horizontal bars ----

export interface BarDatum {
  key: string;
  label: string;
  /** Printed at the end of the row. */
  display: string;
  value: number;
  tone?: Tone;
  /** Printed under the label. */
  detail?: string;
}

export function BarList({ data, className }: { data: readonly BarDatum[]; className?: string }) {
  const pct = barPercents(data.map((d) => d.value));
  return (
    <ul className={cx('divide-y divide-rule', className)}>
      {data.map((d, i) => (
        <li key={d.key} className="grid grid-cols-[minmax(5rem,8.5rem)_minmax(0,1fr)_auto] items-center gap-x-3 py-2">
          <span className="min-w-0">
            <span className="block truncate text-sm">{d.label}</span>
            {d.detail && <span className="block truncate text-xs text-ink-muted">{d.detail}</span>}
          </span>
          <svg className="h-3.5 w-full" role="presentation">
            <rect width="100%" height="100%" rx="2" className="fill-mat" />
            <rect height="100%" rx="2" className={cx(FILL[d.tone ?? 'accent'], 'transition-[width] duration-500 ease-standard')} style={{ width: `${pct[i]}%` }}>
              <title>{`${d.label}: ${d.display}`}</title>
            </rect>
          </svg>
          <span className="min-w-[4.5ch] text-right font-mono text-sm font-medium tabular-nums">{d.display}</span>
        </li>
      ))}
    </ul>
  );
}

// ---- Funnel ----

export interface FunnelDatum {
  id: string;
  label: string;
  kind: 'open' | 'won' | 'lost';
  count: number;
  value: number;
  /** Share of the previous stage that got here; null for the first and the lost row. */
  conversion: number | null;
}

export function FunnelChart({ data }: { data: readonly FunnelDatum[] }) {
  const pct = barPercents(data.map((d) => d.count));
  return (
    <ul className="divide-y divide-rule">
      {data.map((d, i) => (
        <li key={d.id} className="grid grid-cols-[minmax(5.5rem,7.5rem)_minmax(0,1fr)_auto] items-center gap-x-3 py-2">
          <span className="truncate text-sm">{d.label}</span>
          <svg className="h-5 w-full" role="presentation">
            <rect width="100%" height="100%" rx="2" className="fill-mat" />
            <rect height="100%" rx="2" className={cx(d.kind === 'won' ? 'fill-success' : d.kind === 'lost' ? 'fill-error' : 'fill-accent', 'transition-[width] duration-500 ease-standard')} style={{ width: `${pct[i]}%` }}>
              <title>{`${d.label}: ${plural(d.count, 'deal')}, ${formatMoney(d.value)}`}</title>
            </rect>
          </svg>
          <span className="flex min-w-[6.5rem] items-baseline justify-end gap-2 text-right font-mono tabular-nums">
            <span className="text-sm font-medium">{d.count}</span>
            <span className="w-10 text-xs text-ink-muted">{d.conversion === null ? '' : formatPercent(d.conversion)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

// ---- Stacked share bar ----

export interface StackDatum {
  key: string;
  label: string;
  count: number;
  tone: Tone;
  detail?: string;
}

export function StackedBar({ data, label }: { data: readonly StackDatum[]; label: string }) {
  const total = data.reduce((a, d) => a + d.count, 0);
  const segs = stackSegments(
    data.map((d) => d.count),
    100,
  );
  return (
    <div>
      <svg viewBox="0 0 100 10" preserveAspectRatio="none" className="h-4 w-full" role="presentation">
        <rect width="100" height="10" className="fill-mat" />
        {data.map((d, i) =>
          segs[i].width > 0 ? (
            <rect key={d.key} x={segs[i].x} width={segs[i].width} height="10" className={cx(FILL[d.tone], 'stroke-panel')} strokeWidth="0.4" vectorEffect="non-scaling-stroke">
              <title>{`${d.label}: ${d.count}`}</title>
            </rect>
          ) : null,
        )}
      </svg>
      <ul aria-label={label} className="mt-3 grid gap-2 sm:grid-cols-3">
        {data.map((d) => (
          <li key={d.key} className="flex items-start gap-2 text-sm">
            <span aria-hidden className={cx('mt-1.5 size-2.5 shrink-0 rounded-xs', SWATCH[d.tone])} />
            <span className="min-w-0">
              <span className="font-medium">{d.label}</span>{' '}
              <span className="font-mono tabular-nums text-ink-muted">
                {d.count}
                {total > 0 && ` (${Math.round((d.count / total) * 100)}%)`}
              </span>
              {d.detail && <span className="block text-xs text-ink-muted">{d.detail}</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---- Forecast columns ----

const HEIGHT = 224;

function ForecastColumns({ buckets, mode }: { buckets: readonly ForecastBucketView[]; mode: 'open' | 'won' }) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const clipId = useId();
  const geometry = useMemo(
    () =>
      columnChart(
        buckets.map((b) => ({ outer: mode === 'won' ? b.weighted : b.value, inner: b.weighted })),
        { width, height: HEIGHT, padLeft: 44, padRight: 6, padTop: 10, padBottom: 26, gap: 10, maxBarWidth: 56 },
      ),
    [buckets, mode, width],
  );

  return (
    <div ref={ref} className="w-full">
      {width > 0 ? (
        <svg width={width} height={HEIGHT} role="presentation" className="block overflow-visible">
          <defs>
            <clipPath id={clipId}>
              <rect x="0" y="0" width={width} height={HEIGHT} />
            </clipPath>
          </defs>
          <g clipPath={`url(#${clipId})`}>
            {geometry.ticks.map((t) => (
              <g key={t.value}>
                <line x1={44} x2={width - 6} y1={t.y} y2={t.y} className="stroke-rule" strokeWidth="1" />
                <text x={40} y={t.y + 3.5} textAnchor="end" className="fill-ink-muted font-mono text-[10px]">
                  {formatMoney(t.value, { compact: true })}
                </text>
              </g>
            ))}
            {buckets.map((b, i) => {
              const bar = geometry.bars[i];
              if (!bar) return null;
              return (
                <g key={b.key}>
                  {mode === 'open' && bar.outerH > 0 && <rect x={bar.x} y={bar.outerY} width={bar.width} height={bar.outerH} rx="2" className="fill-accent/15 stroke-accent" strokeWidth="1" />}
                  {bar.innerH > 0 && <rect x={bar.x} y={bar.innerY} width={bar.width} height={bar.innerH} rx="2" className={mode === 'won' ? 'fill-success' : 'fill-accent'} />}
                  <rect x={bar.x} y={bar.outerY} width={bar.width} height={Math.max(bar.outerH, 1)} fill="transparent">
                    <title>{`${b.label}: ${plural(b.count, 'deal')}, ${formatMoney(b.value)}${mode === 'open' ? `, weighted ${formatMoney(b.weighted)}` : ''}`}</title>
                  </rect>
                  <text x={bar.cx} y={HEIGHT - 8} textAnchor="middle" className="fill-ink-muted font-mono text-[10px]">
                    {b.label}
                  </text>
                </g>
              );
            })}
            <line x1={44} x2={width - 6} y1={geometry.baseline} y2={geometry.baseline} className="stroke-rule-strong" strokeWidth="1" />
          </g>
        </svg>
      ) : (
        <div className="skeleton rounded-sm" style={{ height: HEIGHT }} />
      )}
    </div>
  );
}

export function ForecastCard({ forecast }: { forecast: Forecast }) {
  const [mode, setMode] = useState<'open' | 'won'>('open');
  const open = useMemo(() => forecastBuckets(forecast), [forecast]);
  const won = useMemo<ForecastBucketView[]>(
    () => forecast.wonByMonth.map((w) => ({ key: w.month, label: monthLabel(w.month), count: w.count, value: w.value, weighted: w.value })),
    [forecast],
  );
  const buckets = mode === 'open' ? open : won;
  const hasData = buckets.some((b) => b.count > 0);

  return (
    <ChartCard
      title="Forecast by month"
      subtitle={mode === 'open' ? 'Open deals by expected close date. Solid is probability-weighted.' : 'Value of deals won in each month.'}
      caption={mode === 'open' ? 'Open pipeline by expected close month' : 'Won value by month'}
      head={mode === 'open' ? ['Period', 'Deals', 'Value', 'Weighted'] : ['Month', 'Deals', 'Won value']}
      rows={buckets.map((b) => (mode === 'open' ? [b.label, b.count, formatMoney(b.value), formatMoney(b.weighted)] : [b.label, b.count, formatMoney(b.value)]))}
      empty={hasData ? undefined : mode === 'open' ? 'No open deals have an expected close date yet.' : 'No deals have been won in this period.'}
      actions={
        <ToggleGroup
          label="Forecast shows"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'open', label: 'Open' },
            { value: 'won', label: 'Won' },
          ]}
        />
      }
    >
      <ForecastColumns buckets={buckets} mode={mode} />
      {mode === 'open' && (
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 rounded-xs bg-accent" /> Weighted
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 rounded-xs border border-accent bg-accent/15" /> Unweighted
          </span>
        </p>
      )}
    </ChartCard>
  );
}
