import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { cx } from '../../lib/cx';
import { content } from '../../content';
import { formatMoney } from '../../engine/pricing';
import { bySource, byTrack, forecastByMonth, funnel, kpis, lostReasons, scoreBands } from '../../engine/crm';
import { attention, CRM_PATHS, formatPercent, plural, type AttentionItem, type Severity } from '../../engine/crm/ui';
import { dispatch, undoCrm } from '../../engine/react/crmStore';
import { features } from '../../engine/react/instances';
import { Button } from '../../components/Button';
import { Icon, type IconName } from '../../components/Icon';
import { toast } from '../../components/ui/Toast';
import { Card, EmptyState, PageTitle } from '../../components/crm/bits';
import { BarList, ChartCard, ForecastCard, FunnelChart, StackedBar, type BarDatum, type FunnelDatum } from '../../components/crm/charts';
import { useCrm } from '../../components/crm/context';

const SEVERITY: Record<Severity, { icon: IconName; ink: string }> = {
  error: { icon: 'alert', ink: 'text-error-ink' },
  warn: { icon: 'hourglass', ink: 'text-warn-ink' },
  info: { icon: 'clock', ink: 'text-ink-muted' },
};

const GROUP_LIMIT = 5;

export default function Dashboard() {
  const { state, crm, now, openDeal, openQuickAdd } = useCrm();

  const k = useMemo(() => kpis(state, crm, now), [state, crm, now]);
  const funnelRows = useMemo(() => funnel(state, crm), [state, crm]);
  const forecast = useMemo(() => forecastByMonth(state, crm, now, 6), [state, crm, now]);
  const sources = useMemo(() => bySource(state, crm), [state, crm]);
  const tracks = useMemo(() => byTrack(state, crm, Object.fromEntries(content.tracks.map((t) => [t.id, t.label]))), [state, crm]);
  const lost = useMemo(() => lostReasons(state, crm), [state, crm]);
  const bands = useMemo(() => scoreBands(state, crm), [state, crm]);
  const needs = useMemo(() => attention(state, crm, now), [state, crm, now]);

  const empty = state.deals.length === 0 && state.inbox.length === 0;

  if (empty) {
    return (
      <>
        <PageTitle title="Dashboard" description="Pipeline health, forecast and what needs you today." />
        <EmptyState
          icon="dashboard"
          title="No leads or deals yet"
          actions={
            <>
              <Button to={CRM_PATHS.inbox} icon="inbox">
                Paste a lead token
              </Button>
              <Button variant="secondary" icon="plus" onClick={() => openQuickAdd()}>
                Add a deal
              </Button>
              {features.demoLoop && (
                <Button
                  variant="ghost"
                  icon="reset"
                  onClick={() => {
                    dispatch({ type: 'demo/reset' });
                    toast('Demo data loaded.', { action: { label: 'Undo', run: undoCrm } });
                  }}
                >
                  Load demo data
                </Button>
              )}
            </>
          }
        >
          <p>
            This console keeps its data in this browser only. When a visitor sends the quote or contact form, the lead lands in the Inbox (or arrives by email as a
            token you can paste there). Add deals by hand for enquiries that come in by phone or referral.
          </p>
        </EmptyState>
      </>
    );
  }

  const funnelData: FunnelDatum[] = funnelRows.map((r) => ({
    id: r.stage.id,
    label: r.stage.label,
    kind: r.stage.kind,
    count: r.count,
    value: r.value,
    conversion: r.conversionFromPrev,
  }));

  const sourceData: BarDatum[] = sources
    .filter((s) => s.deals > 0)
    .sort((a, b) => b.value - a.value)
    .map((s) => ({ key: s.source, label: s.label, display: formatMoney(s.value, { compact: true }), value: s.value, detail: `${plural(s.deals, 'deal')}, ${s.won} won` }));

  const trackData: BarDatum[] = tracks
    .filter((t) => t.deals > 0)
    .sort((a, b) => b.value - a.value)
    .map((t) => ({ key: t.track, label: t.label, display: formatMoney(t.value, { compact: true }), value: t.value, detail: `${plural(t.deals, 'deal')}, ${t.won} won` }));

  const lostData: BarDatum[] = lost.map((l) => ({ key: l.reason, label: l.reason, display: String(l.count), value: l.count, tone: 'error', detail: formatMoney(l.value, { compact: true }) }));

  const bandCount = bands.hot + bands.warm + bands.cold;

  return (
    <>
      <PageTitle
        title="Dashboard"
        description="Pipeline health, forecast and what needs you today. Every figure is computed from the data in this browser."
        actions={
          <>
            <Button variant="secondary" to={CRM_PATHS.inbox} icon="inbox">
              Inbox
            </Button>
            <Button icon="plus" onClick={() => openQuickAdd()}>
              Add deal
            </Button>
          </>
        }
      />

      <section aria-label="Key figures">
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-rule bg-rule md:grid-cols-3 xl:grid-cols-6">
          <Kpi label="Pipeline" value={formatMoney(k.pipelineValue, { compact: true })} note={plural(k.openCount, 'open deal')} />
          <Kpi label="Weighted" value={formatMoney(k.weightedForecast, { compact: true })} note="By stage probability" tone="accent" />
          <Kpi label="Win rate" value={formatPercent(k.winRate)} note="Closed, last 90 days" />
          <Kpi label="Avg deal" value={k.avgDealSize > 0 ? formatMoney(k.avgDealSize, { compact: true }) : '\u2014'} note="Won, last 12 months" />
          <Kpi label="Avg cycle" value={k.avgCycleDays > 0 ? `${Math.round(k.avgCycleDays)} d` : '\u2014'} note="Created to won" />
          <Kpi label="Monthly (MRR)" value={formatMoney(k.mrr, { compact: true })} note={`ARR ${formatMoney(k.arr, { compact: true })}`} tone="success" />
        </dl>
        <p className="mt-2 text-sm text-ink-muted" aria-live="polite">
          Won this quarter: <span className="font-mono tabular-nums text-ink">{k.wonThisQuarter.count}</span> ({formatMoney(k.wonThisQuarter.value)}). New leads in the last 30 days:{' '}
          <span className="font-mono tabular-nums text-ink">{k.newLeads30d}</span>.
        </p>
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card title="Needs attention" subtitle={needs.total === 0 ? 'Nothing is overdue or waiting.' : `${plural(needs.total, 'item')} to look at.`} className="xl:row-span-2">
          {needs.total === 0 ? (
            <p className="flex items-center gap-2 py-4 text-sm text-success-ink">
              <Icon name="circle-check" /> All clear. No stale deals, late replies or overdue tasks.
            </p>
          ) : (
            <div className="space-y-5">
              <AttentionGroup title="Replies past the target" items={needs.sla} onOpen={openDeal} more={CRM_PATHS.inbox} />
              <AttentionGroup title="Stale deals" items={needs.stale} onOpen={openDeal} more={CRM_PATHS.pipeline} />
              <AttentionGroup title="Tasks due" items={needs.tasks} onOpen={openDeal} more={CRM_PATHS.tasks} />
            </div>
          )}
        </Card>

        <ChartCard
          title="Pipeline funnel"
          subtitle="Deals per stage. Conversion is estimated from where deals sit now, because stage history is not recorded."
          caption="Deals, value and conversion by stage"
          head={['Stage', 'Deals', 'Value', 'Conversion']}
          rows={funnelData.map((d) => [d.label, d.count, formatMoney(d.value), d.conversion === null ? '\u2014' : formatPercent(d.conversion)])}
        >
          <FunnelChart data={funnelData} />
        </ChartCard>

        <div className="xl:col-span-1">
          <ForecastCard forecast={forecast} />
        </div>

        <ChartCard
          title="Lead scores"
          subtitle={`Hot from ${crm.scoring.hot}, warm from ${crm.scoring.warm}. Counts every live deal.`}
          caption="Deals by lead score band"
          head={['Band', 'Deals']}
          rows={[
            ['Hot', bands.hot],
            ['Warm', bands.warm],
            ['Cold', bands.cold],
          ]}
          empty={bandCount === 0 ? 'No scored deals yet.' : undefined}
        >
          <StackedBar
            label="Lead score split"
            data={[
              { key: 'hot', label: 'Hot', count: bands.hot, tone: 'warn' },
              { key: 'warm', label: 'Warm', count: bands.warm, tone: 'accent' },
              { key: 'cold', label: 'Cold', count: bands.cold, tone: 'mat' },
            ]}
          />
        </ChartCard>

        <ChartCard
          title="Deals by source"
          subtitle="Total value of every deal, whatever its stage."
          caption="Deal count, won count and value by source"
          head={['Source', 'Deals', 'Won', 'Value', 'Win rate']}
          rows={sources.filter((s) => s.deals > 0).map((s) => [s.label, s.deals, s.won, formatMoney(s.value), formatPercent(s.winRate)])}
          empty={sourceData.length === 0 ? 'No deals have a source yet.' : undefined}
        >
          <BarList data={sourceData} />
        </ChartCard>

        <ChartCard
          title="Deals by track"
          subtitle="Total value of every deal, whatever its stage."
          caption="Deal count, won count and value by track"
          head={['Track', 'Deals', 'Won', 'Value', 'Win rate']}
          rows={tracks.filter((t) => t.deals > 0).map((t) => [t.label, t.deals, t.won, formatMoney(t.value), formatPercent(t.winRate)])}
          empty={trackData.length === 0 ? 'No deals have a track yet.' : undefined}
        >
          <BarList data={trackData} />
        </ChartCard>

        <ChartCard
          title="Why deals were lost"
          subtitle="Reasons recorded when a deal moved to a lost stage."
          caption="Lost deals and value by reason"
          head={['Reason', 'Deals', 'Value']}
          rows={lost.map((l) => [l.reason, l.count, formatMoney(l.value)])}
          empty={lostData.length === 0 ? 'No deals have been lost.' : undefined}
        >
          <BarList data={lostData} />
        </ChartCard>
      </div>
    </>
  );
}

function Kpi({ label, value, note, tone }: { label: string; value: string; note: string; tone?: 'accent' | 'success' }) {
  return (
    <div className="bg-panel p-4">
      <dt className="spec-label">{label}</dt>
      <dd className={cx('mt-1 font-mono text-2xl font-medium tabular-nums', tone === 'accent' ? 'text-accent-ink' : tone === 'success' ? 'text-success-ink' : 'text-ink')}>{value}</dd>
      <dd className="mt-1 text-sm text-ink-muted">{note}</dd>
    </div>
  );
}

function AttentionGroup({ title, items, onOpen, more }: { title: string; items: readonly AttentionItem[]; onOpen: (dealId: string) => void; more: string }) {
  if (items.length === 0) return null;
  const shown = items.slice(0, GROUP_LIMIT);
  return (
    <section aria-label={title}>
      <h3 className="spec-label mb-1">
        {title} <span className="font-mono tabular-nums">({items.length})</span>
      </h3>
      <ul className="divide-y divide-rule">
        {shown.map((item) => {
          const s = SEVERITY[item.severity];
          const body = (
            <>
              <Icon name={s.icon} className={cx('mt-0.5 shrink-0', s.ink)} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{item.title}</span>
                <span className="block text-xs text-ink-muted">{item.detail}</span>
              </span>
              <Icon name="chevron-right" className="mt-0.5 shrink-0 text-icon" />
            </>
          );
          const row = 'flex min-h-11 w-full items-start gap-2.5 py-2.5 text-left no-underline hover:bg-panel-alt';
          return (
            <li key={item.key}>
              {item.dealId ? (
                <button type="button" className={row} onClick={() => onOpen(item.dealId!)}>
                  {body}
                </button>
              ) : (
                <Link to={item.to ?? more} className={row}>
                  {body}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      {items.length > shown.length && (
        <Link to={more} className="mt-1 inline-flex min-h-11 items-center text-sm text-accent-ink underline underline-offset-2">
          See all {items.length}
        </Link>
      )}
    </section>
  );
}
