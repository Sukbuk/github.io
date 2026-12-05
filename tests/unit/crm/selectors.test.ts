import {
  bySource, byTrack, dealView, dealsByStage, dueTasks, forecastByMonth, funnel, isStale, kpis, lostDeals, lostReasons,
  materializeSeed, openDeals, scoreBands, search, slaBreaches, staleDeals, stageOf, weightedValue, wonDeals, daysSince, emptyState,
} from '../../../source/src/engine/crm';
import type { CrmState, Deal, InboxLead, Activity } from '../../../source/src/engine/crm';
import { DAY, HOUR, NOW, crm, deepFreeze, iso, makeLead, seeded } from './helpers';

const S = seeded();
const seed = crm.seed;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const kindOf = (stage: string) => crm.stages.find((s) => s.id === stage)!.kind;
const probOf = (stage: string) => crm.stages.find((s) => s.id === stage)!.probability;
const seedOpen = seed.deals.filter((d) => kindOf(d.stage) === 'open');
const seedWon = seed.deals.filter((d) => kindOf(d.stage) === 'won');
const seedLost = seed.deals.filter((d) => kindOf(d.stage) === 'lost');
const ids = (deals: { id: string }[]) => deals.map((d) => d.id);

function withDeal(state: CrmState, id: string, patch: Partial<Deal>): CrmState {
  return { ...state, deals: state.deals.map((d) => (d.id === id ? { ...d, ...patch } : d)) };
}
const withInbox = (state: CrmState, ...entries: InboxLead[]): CrmState => ({ ...state, inbox: [...state.inbox, ...entries] });
const withActivity = (state: CrmState, a: Activity): CrmState => ({ ...state, activities: [...state.activities, a] });
const waiting = (id: string, receivedAt: string, status: InboxLead['status'] = 'new'): InboxLead => ({ lead: makeLead({ id }), receivedAt, status });

describe('helpers', () => {
  it('looks up stages and weighs deals by stage probability', () => {
    expect(stageOf(crm, 'proposal')!.label).toBe('Proposal');
    expect(stageOf(crm, 'ghost')).toBeUndefined();
    const d = S.deals.find((x) => x.id === 'd-lumen-embedded')!;
    expect(weightedValue(d, stageOf(crm, d.stage))).toBe(270000 * 0.6);
    expect(weightedValue(d, undefined)).toBe(0);
    expect(weightedValue({ ...d, value: 0.1 + 0.2 }, stageOf(crm, 'qualified'))).toBe(0.08);
  });

  it('measures fractional days, negative for the future', () => {
    expect(daysSince(iso(NOW.getTime() - 36 * HOUR), NOW)).toBe(1.5);
    expect(daysSince(iso(NOW.getTime() + DAY), NOW)).toBe(-1);
    expect(daysSince('garbage', NOW)).toBeNaN();
  });

  it('groups deals by stage kind and hides archived ones', () => {
    expect(ids(openDeals(S, crm))).toEqual(ids(seedOpen));
    expect(ids(wonDeals(S, crm))).toEqual(ids(seedWon));
    expect(ids(lostDeals(S, crm))).toEqual(ids(seedLost));
    expect([seedOpen.length, seedWon.length, seedLost.length]).toEqual([9, 6, 2]);

    const archived = withDeal(withDeal(S, 'd-kestrel-sync', { archived: true }), 'd-anvil-portal', { archived: true });
    expect(openDeals(archived, crm)).toHaveLength(8);
    expect(lostDeals(archived, crm)).toHaveLength(1);
  });

  it('ignores deals sitting in a stage the manifest does not know', () => {
    const odd = withDeal(S, 'd-kestrel-sync', { stage: 'ghost' });
    expect(openDeals(odd, crm)).toHaveLength(8);
    expect(isStale({ ...odd.deals.find((d) => d.id === 'd-kestrel-sync')!, touchedAt: iso(NOW.getTime() - 99 * DAY) }, crm, NOW)).toBe(false);
  });
});

describe('kpis', () => {
  const k = kpis(S, crm, NOW);

  it('totals the open pipeline, plain and probability-weighted', () => {
    expect(k.openCount).toBe(seedOpen.length);
    expect(k.pipelineValue).toBe(sum(seedOpen.map((d) => d.value)));
    expect(k.pipelineValue).toBe(562000);
    expect(k.weightedForecast).toBeCloseTo(sum(seedOpen.map((d) => d.value * probOf(d.stage))), 6);
    expect(k.weightedForecast).toBe(298340);
  });

  it('derives recurring revenue from won deals only', () => {
    expect(k.mrr).toBe(sum(seedWon.map((d) => d.mrr ?? 0)));
    expect(k.mrr).toBe(4400);
    expect(k.arr).toBe(52800);
    // The open embedded deal carries mrr but has not been won.
    expect(S.deals.find((d) => d.id === 'd-lumen-embedded')!.mrr).toBe(22500);
  });

  it('computes the win rate over the last 90 days', () => {
    const closed = [...seedWon, ...seedLost].filter((d) => d.closedDaysAgo! <= 90);
    const wins = closed.filter((d) => kindOf(d.stage) === 'won').length;
    expect(k.winRate).toBe(wins / closed.length);
    expect(k.winRate).toBe(0.75);
  });

  it('averages deal size and cycle length over won deals', () => {
    expect(k.avgDealSize).toBe(sum(seedWon.map((d) => d.value)) / seedWon.length);
    expect(k.avgDealSize).toBe(28450);
    expect(k.avgCycleDays).toBe(sum(seedWon.map((d) => d.createdDaysAgo - d.closedDaysAgo!)) / seedWon.length);
    expect(k.avgCycleDays).toBe(26);
  });

  it('counts new leads in the last 30 days, including waiting inbox leads', () => {
    expect(k.newLeads30d).toBe(seed.deals.filter((d) => d.createdDaysAgo <= 30).length);
    expect(k.newLeads30d).toBe(6);
    const inbox = withInbox(
      S,
      waiting('a', iso(NOW.getTime() - 5 * DAY)),
      waiting('b', iso(NOW.getTime() - 31 * DAY)),
      waiting('c', iso(NOW.getTime() - DAY), 'dismissed'),
      waiting('d', iso(NOW.getTime() - DAY), 'imported'),
    );
    expect(kpis(inbox, crm, NOW).newLeads30d).toBe(7);
  });

  it('counts deals won this UTC calendar quarter', () => {
    expect(k.wonThisQuarter).toEqual({ count: 0, value: 0 });
    const later = new Date('2027-02-20T12:00:00Z');
    const reseeded = materializeSeed(crm, later);
    expect(kpis(reseeded, crm, later).wonThisQuarter).toEqual({ count: 2, value: 7500 + 14400 });
  });

  it('treats the 90 and 365 day windows as inclusive', () => {
    const edge = withDeal(S, 'd-tidewater-site', { closedAt: iso(NOW.getTime() - 90 * DAY) });
    expect(kpis(edge, crm, NOW).winRate).toBe(3 / 5);
    const justOut = withDeal(S, 'd-tidewater-site', { closedAt: iso(NOW.getTime() - 90 * DAY - 1) });
    expect(kpis(justOut, crm, NOW).winRate).toBe(0.75);

    const old = withDeal(S, 'd-meridian-phase-1', { closedAt: iso(NOW.getTime() - 365 * DAY - 1) });
    expect(kpis(old, crm, NOW).avgDealSize).toBe((170700 - 96000) / 5);
  });

  it('leaves archived deals out and falls back to zeros and null on an empty state', () => {
    const archived = withDeal(S, 'd-copperleaf-care', { archived: true });
    expect(kpis(archived, crm, NOW).mrr).toBe(3200);

    expect(kpis(emptyState(NOW), crm, NOW)).toEqual({
      pipelineValue: 0, weightedForecast: 0, openCount: 0, mrr: 0, arr: 0, winRate: null,
      avgDealSize: 0, avgCycleDays: 0, wonThisQuarter: { count: 0, value: 0 }, newLeads30d: 0,
    });
  });

  it('reports a 100 percent win rate when nothing was lost', () => {
    const noLosses = { ...S, deals: S.deals.filter((d) => d.stage !== 'lost') };
    expect(kpis(noLosses, crm, NOW).winRate).toBe(1);
  });
});

describe('funnel', () => {
  const rows = funnel(S, crm);

  it('has one row per stage in manifest order with count, value and weighted value', () => {
    expect(rows.map((r) => r.stage.id)).toEqual(crm.stages.map((s) => s.id));
    for (const row of rows) {
      const here = seed.deals.filter((d) => d.stage === row.stage.id);
      expect(row.count).toBe(here.length);
      expect(row.value).toBe(sum(here.map((d) => d.value)));
      expect(row.weighted).toBeCloseTo(sum(here.map((d) => d.value * row.stage.probability)), 6);
    }
    expect(rows.map((r) => r.count)).toEqual([2, 2, 2, 2, 1, 6, 2]);
  });

  it('measures conversion as reached-this-stage over reached-previous-stage by stage order', () => {
    const order = crm.stages.map((s) => s.id);
    const depth = (d: { stage: string }) => (kindOf(d.stage) === 'lost' ? 0 : order.indexOf(d.stage));
    const reached = (i: number) => seed.deals.filter((d) => depth(d) >= i).length;
    expect(rows.map((r) => r.conversionFromPrev)).toEqual([
      null, reached(1) / reached(0), reached(2) / reached(1), reached(3) / reached(2), reached(4) / reached(3), reached(5) / reached(4), null,
    ]);
    expect([17, 13, 11, 9, 7, 6].map((_, i) => reached(i))).toEqual([17, 13, 11, 9, 7, 6]);
    expect(rows[1].conversionFromPrev).toBe(13 / 17);
  });

  it('ignores archived deals and reports no conversion when nothing entered the funnel', () => {
    const none = funnel(emptyState(NOW), crm);
    expect(none.every((r) => r.count === 0 && r.value === 0 && r.conversionFromPrev === null)).toBe(true);
    const archived = withDeal(S, 'd-kestrel-sync', { archived: true });
    expect(funnel(archived, crm)[0].count).toBe(1);
  });
});

describe('forecastByMonth', () => {
  const monthOfClose = (closeInDays: number) => iso(NOW.getTime() + closeInDays * DAY).slice(0, 7);
  const f = forecastByMonth(S, crm, NOW);

  it('lists consecutive months from the current one', () => {
    expect(f.months.map((m) => m.month)).toEqual(['2027-01', '2027-02', '2027-03', '2027-04', '2027-05', '2027-06']);
    expect(forecastByMonth(S, crm, NOW, 2).months.map((m) => m.month)).toEqual(['2027-01', '2027-02']);
    expect(forecastByMonth(S, crm, NOW, 0).months).toEqual([]);
  });

  it('buckets weighted value by expected close month', () => {
    const expected = new Map<string, number>();
    for (const d of seedOpen.filter((x) => x.closeInDays !== undefined)) {
      const m = monthOfClose(d.closeInDays!);
      expected.set(m, (expected.get(m) ?? 0) + d.value * probOf(d.stage));
    }
    for (const m of f.months) expect(m.weighted).toBeCloseTo(expected.get(m.month) ?? 0, 6);
    expect(f.months.slice(0, 3).map((m) => m.weighted)).toEqual([92000, 203900, 2200]);
    expect(f.months.slice(0, 3).map((m) => m.count)).toEqual([3, 4, 1]);
    expect(f.months[0].value).toBe(84000 + 38000 + 5000);
  });

  it('puts undated deals in an unscheduled bucket', () => {
    expect(f.unscheduled).toEqual({ count: 1, value: 2400, weighted: 240 });
    expect(f.overdue.count).toBe(0);
    expect(f.later.count).toBe(0);
  });

  it('accounts for every open deal exactly once, so it adds up to the KPI forecast', () => {
    for (const months of [1, 3, 6, 12]) {
      const r = forecastByMonth(S, crm, NOW, months);
      const buckets = [...r.months, r.overdue, r.later, r.unscheduled];
      expect(sum(buckets.map((b) => b.count))).toBe(seedOpen.length);
      expect(sum(buckets.map((b) => b.weighted))).toBeCloseTo(kpis(S, crm, NOW).weightedForecast, 6);
    }
  });

  it('separates deals that should have closed already and ones beyond the window', () => {
    const edited = withDeal(withDeal(S, 'd-kestrel-sync', { expectedClose: '2026-12-31' }), 'd-granite-enablement', { expectedClose: '2027-09-01' });
    const r = forecastByMonth(edited, crm, NOW, 3);
    expect(r.overdue).toEqual({ count: 1, value: 22000, weighted: 2200 });
    expect(r.later).toEqual({ count: 1, value: 33600, weighted: 8400 });
    expect(forecastByMonth(edited, crm, NOW, 1).later.count).toBe(4);
  });

  it('reports won value by close month for the last six months, oldest first', () => {
    expect(f.wonByMonth.map((m) => m.month)).toEqual(['2026-08', '2026-09', '2026-10', '2026-11', '2026-12', '2027-01']);
    expect(f.wonByMonth.map((m) => m.count)).toEqual([1, 2, 0, 1, 2, 0]);
    expect(f.wonByMonth.map((m) => m.value)).toEqual([96000, 14400, 0, 38400, 21900, 0]);
  });

  it('wraps the year boundary', () => {
    const december = new Date('2027-11-20T12:00:00Z');
    const r = forecastByMonth(emptyState(december), crm, december, 3);
    expect(r.months.map((m) => m.month)).toEqual(['2027-11', '2027-12', '2028-01']);
    expect(r.wonByMonth[0].month).toBe('2027-06');
  });
});

describe('staleDeals', () => {
  it('lists open deals untouched for longer than the threshold', () => {
    expect(crm.service.staleDays).toBe(14);
    expect(ids(staleDeals(S, crm, NOW))).toEqual(['d-granite-enablement']);
    expect(isStale(S.deals.find((d) => d.id === 'd-granite-enablement')!, crm, NOW)).toBe(true);
  });

  it('is not stale at exactly the threshold and is stale a millisecond later', () => {
    const exactly = withDeal(S, 'd-kestrel-sync', { touchedAt: iso(NOW.getTime() - 14 * DAY) });
    expect(ids(staleDeals(exactly, crm, NOW))).toEqual(['d-granite-enablement']);
    const over = withDeal(S, 'd-kestrel-sync', { touchedAt: iso(NOW.getTime() - 14 * DAY - 1) });
    expect(ids(staleDeals(over, crm, NOW))).toContain('d-kestrel-sync');
  });

  it('sorts the most stale first, skips closed and archived deals', () => {
    let s = withDeal(S, 'd-kestrel-sync', { touchedAt: iso(NOW.getTime() - 30 * DAY) });
    s = withDeal(s, 'd-verity-strategy', { touchedAt: iso(NOW.getTime() - 20 * DAY) });
    s = withDeal(s, 'd-redwood-workshop', { touchedAt: iso(NOW.getTime() - 60 * DAY), archived: true });
    expect(ids(staleDeals(s, crm, NOW))).toEqual(['d-kestrel-sync', 'd-verity-strategy', 'd-granite-enablement']);
    // Closed deals untouched for months are not stale.
    expect(staleDeals(S, crm, NOW).some((d) => kindOf(d.stage) !== 'open')).toBe(false);
  });

  it('follows the configured threshold', () => {
    const strict = { ...crm, service: { ...crm.service, staleDays: 2 } };
    const stale = ids(staleDeals(S, strict, NOW));
    expect(stale).toContain('d-harborline-add-in');
    // Touched exactly 2 days ago is still at the threshold.
    expect(stale).not.toContain('d-kestrel-sync');
    expect(stale).not.toContain('d-redwood-workshop');
  });
});

describe('dueTasks', () => {
  const due = dueTasks(S, NOW);
  const title = (t: { title: string }) => t.title;

  it('groups open tasks into overdue, today and the next 7 days', () => {
    expect(due.overdue.map(title)).toEqual(['Check in with Eli about the retainer budget']);
    expect(due.today.map(title)).toEqual(['Reply to Kestrel with two scoping questions']);
    expect(due.upcoming.map(title)).toEqual([
      'Propose start dates to Dana',
      'Send the security addendum to Meridian procurement',
      "Revise the statement of work after Naomi's comments",
      'Prepare for the adoption review with Redwood',
    ]);
  });

  it('leaves out completed tasks and anything beyond a week', () => {
    const all = [...due.overdue, ...due.today, ...due.upcoming].map(title);
    expect(all).not.toContain('Confirm the final milestone invoice was paid');
    expect(all).not.toContain('Send the monthly health report');
    expect(all).not.toContain('Review the pricing table against actual hours');
  });

  it('includes day 7 and excludes day 8, comparing UTC calendar days', () => {
    const task = (id: string, dueDay: string) => ({ id, title: id, due: dueDay, done: false, priority: 'normal' as const });
    const s = { ...S, tasks: [task('d7', '2027-01-22'), task('d8', '2027-01-23'), task('today', '2027-01-15'), task('yesterday', '2027-01-14')] };
    const r = dueTasks(s, new Date('2027-01-15T23:59:59Z'));
    expect(r.overdue.map(title)).toEqual(['yesterday']);
    expect(r.today.map(title)).toEqual(['today']);
    expect(r.upcoming.map(title)).toEqual(['d7']);
    expect(dueTasks(s, new Date('2027-01-16T00:00:00Z')).today.map(title)).toEqual([]);
  });

  it('orders by date, then priority, and hides tasks of archived deals', () => {
    const t = (id: string, priority: 'low' | 'normal' | 'high') => ({ id, title: id, due: '2027-01-15', done: false, priority });
    const s = { ...S, tasks: [t('low', 'low'), t('high', 'high'), t('normal', 'normal')] };
    expect(dueTasks(s, NOW).today.map(title)).toEqual(['high', 'normal', 'low']);

    const archived = withDeal(S, 'd-kestrel-sync', { archived: true });
    expect(dueTasks(archived, NOW).today).toEqual([]);
  });
});

describe('slaBreaches', () => {
  const limit = crm.service.firstReplyHours * HOUR;

  it('reports nothing at the seed clock: the freshest lead is exactly at the limit', () => {
    expect(limit).toBe(48 * HOUR);
    expect(slaBreaches(S, crm, NOW)).toEqual([]);
  });

  it('flags an unanswered new deal strictly after the limit', () => {
    const justAfter = slaBreaches(S, crm, new Date(NOW.getTime() + 1));
    expect(justAfter).toHaveLength(1);
    const [b] = justAfter;
    expect(b.kind).toBe('deal');
    expect(b.kind === 'deal' && b.deal.id).toBe('d-kestrel-sync');
    expect(b.ageHours).toBeCloseTo(48, 3);
    expect(b.ageHours).toBeGreaterThan(48);
  });

  it('is cleared by an email, call or meeting logged since creation, but not by notes or system entries', () => {
    const later = new Date(NOW.getTime() + 1);
    const created = Date.parse(S.deals.find((d) => d.id === 'd-kestrel-sync')!.createdAt);
    const activity = (type: Activity['type'], at: number): Activity => ({ id: `x-${type}-${at}`, dealId: 'd-kestrel-sync', type, at: iso(at), text: 'x' });

    for (const type of ['email', 'call', 'meeting'] as const) {
      expect(slaBreaches(withActivity(S, activity(type, created + HOUR)), crm, later)).toEqual([]);
      expect(slaBreaches(withActivity(S, activity(type, created)), crm, later)).toEqual([]);
    }
    for (const type of ['note', 'system', 'quote'] as const) {
      expect(slaBreaches(withActivity(S, activity(type, created + HOUR)), crm, later)).toHaveLength(1);
    }
    expect(slaBreaches(withActivity(S, activity('email', created - 1)), crm, later)).toHaveLength(1);
  });

  it('only looks at deals in the first open stage, newer than 30 days, and not archived', () => {
    const later = new Date(NOW.getTime() + 1);
    expect(slaBreaches(withDeal(S, 'd-kestrel-sync', { stage: 'qualified' }), crm, later)).toEqual([]);
    expect(slaBreaches(withDeal(S, 'd-kestrel-sync', { archived: true }), crm, later)).toEqual([]);

    const thirty = withDeal(S, 'd-kestrel-sync', { createdAt: iso(NOW.getTime() - 30 * DAY) });
    expect(slaBreaches(thirty, crm, NOW)).toEqual([]);
    const almost = withDeal(S, 'd-kestrel-sync', { createdAt: iso(NOW.getTime() - 30 * DAY + 1) });
    expect(slaBreaches(almost, crm, NOW)).toHaveLength(1);
  });

  it('flags new inbox leads older than the limit, never handled ones', () => {
    const s = withInbox(
      S,
      waiting('exact', iso(NOW.getTime() - limit)),
      waiting('over', iso(NOW.getTime() - limit - 1)),
      waiting('dismissed', iso(NOW.getTime() - 5 * DAY), 'dismissed'),
      waiting('imported', iso(NOW.getTime() - 5 * DAY), 'imported'),
    );
    const found = slaBreaches(s, crm, NOW);
    expect(found).toHaveLength(1);
    expect(found[0].kind === 'inbox' && found[0].inbox.lead.id).toBe('over');
  });

  it('lists the oldest breach first across inbox leads and deals', () => {
    const s = withInbox(S, waiting('mid', iso(NOW.getTime() - 3 * DAY)), waiting('old', iso(NOW.getTime() - 9 * DAY)));
    const found = slaBreaches(s, crm, new Date(NOW.getTime() + 1));
    expect(found.map((b) => (b.kind === 'inbox' ? b.inbox.lead.id : b.deal.id))).toEqual(['old', 'mid', 'd-kestrel-sync']);
    const hours = found.map((b) => b.ageHours);
    expect([...hours].sort((a, b) => b - a)).toEqual(hours);
  });
});

describe('breakdowns', () => {
  it('summarises deals per source in manifest order, with unused sources present', () => {
    const rows = bySource(S, crm);
    expect(rows.map((r) => r.source)).toEqual(crm.sources.map((s) => s.id));
    expect(rows.map((r) => r.label)).toEqual(crm.sources.map((s) => s.label));
    for (const row of rows) {
      const group = seed.deals.filter((d) => d.source === row.source);
      const won = group.filter((d) => kindOf(d.stage) === 'won');
      const lost = group.filter((d) => kindOf(d.stage) === 'lost');
      expect(row.deals).toBe(group.length);
      expect(row.won).toBe(won.length);
      expect(row.value).toBe(sum(group.map((d) => d.value)));
      expect(row.wonValue).toBe(sum(won.map((d) => d.value)));
      expect(row.winRate).toBe(won.length + lost.length ? won.length / (won.length + lost.length) : null);
    }
    const referral = rows.find((r) => r.source === 'referral')!;
    expect(referral).toMatchObject({ deals: 4, won: 3, wonValue: 38400 + 12000 + 96000, winRate: 1 });
    expect(rows.find((r) => r.source === 'website-quote')!.winRate).toBe(0);
    expect(rows.find((r) => r.source === 'linkedin')!.winRate).toBe(1);
    expect(rows.find((r) => r.source === 'aps-community')).toMatchObject({ deals: 1, won: 0, winRate: null });
  });

  it('keeps deals from a source the manifest does not list', () => {
    const rows = bySource(withDeal(S, 'd-kestrel-sync', { source: 'podcast' }), crm);
    expect(rows.at(-1)).toMatchObject({ source: 'podcast', label: 'podcast', deals: 1, value: 22000 });
    expect(rows.find((r) => r.source === 'website-contact')!.deals).toBe(1);
  });

  it('summarises tracks, biggest first, using supplied labels', () => {
    const rows = byTrack(S, crm, { build: 'Build' });
    const tracks = [...new Set(seed.deals.map((d) => d.track))];
    expect(rows.map((r) => r.track).sort()).toEqual([...tracks].sort());
    expect(rows[0]).toMatchObject({ track: 'build', label: 'Build', deals: 7, value: 348000 });
    expect(rows.map((r) => r.value)).toEqual(rows.map((r) => r.value).sort((a, b) => b - a));
    const embed = rows.find((r) => r.track === 'embed')!;
    expect(embed).toMatchObject({ label: 'embed', deals: 2, won: 0, winRate: null, value: 315000 });
  });

  it('ranks lost reasons by frequency', () => {
    expect(lostReasons(S, crm)).toEqual([
      { reason: 'Chose to build in-house', count: 1, value: 28000 },
      { reason: 'Timing: pushed to a later date', count: 1, value: 18000 },
    ]);
    const more = withDeal(S, 'd-tidewater-site', { lostReason: 'Chose to build in-house' });
    expect(lostReasons(more, crm)).toEqual([{ reason: 'Chose to build in-house', count: 2, value: 46000 }]);
    const none = withDeal(S, 'd-tidewater-site', { lostReason: undefined });
    expect(lostReasons(none, crm).map((r) => r.reason)).toContain('Unspecified');
    expect(lostReasons(emptyState(NOW), crm)).toEqual([]);
  });

  it('counts open deals in score bands using the configured thresholds', () => {
    expect(crm.scoring.hot).toBe(70);
    expect(crm.scoring.warm).toBe(45);
    const expected = { hot: 0, warm: 0, cold: 0 };
    for (const d of seedOpen) expected[d.score >= crm.scoring.hot ? 'hot' : d.score >= crm.scoring.warm ? 'warm' : 'cold'] += 1;
    expect(scoreBands(S, crm)).toEqual(expected);
    expect(expected).toEqual({ hot: 2, warm: 7, cold: 0 });

    const edges = withDeal(withDeal(S, 'd-kestrel-sync', { score: 70 }), 'd-redwood-workshop', { score: 44 });
    expect(scoreBands(edges, crm)).toEqual({ hot: 3, warm: 5, cold: 1 });
  });
});

describe('search', () => {
  const found = (q: string, limit?: number) => search(S, q, limit).map((r) => `${r.kind}:${r.id}`);

  it('matches deals on title and summary, ranking title hits first', () => {
    const results = search(S, 'revit');
    expect(results.map((r) => r.id)).toEqual(['d-harborline-add-in', 'd-meridian-phase-1', 'd-meridian-phase-2', 'd-copperleaf-discovery']);
    expect(results.every((r) => r.kind === 'deal')).toBe(true);
    expect(results[0]).toMatchObject({ title: 'Revit fabrication add-in', subtitle: 'Harborline Structures' });
    expect(results[0].score).toBeGreaterThan(results[1].score);
  });

  it('matches accounts by name and contacts by name or email, case-insensitively', () => {
    expect(found('MERIDIAN')).toEqual(['account:meridian-data-halls', 'contact:c-meridian']);
    expect(found('lindqvist@meridian')).toEqual(['contact:c-meridian']);
    expect(found('Priya')).toEqual(['contact:c-alder']);
    const [contact] = search(S, 'priya raman');
    expect(contact).toMatchObject({ kind: 'contact', title: 'Priya Raman', subtitle: 'Associate Principal at Alder and Finch Architects' });
  });

  it('requires every token to match', () => {
    expect(found('dana okafor')).toEqual(['contact:c-harborline']);
    expect(found('okafor harborline')).toEqual(['contact:c-harborline']);
    expect(found('dana zzz')).toEqual([]);
    expect(found('revit configurator')).toEqual([]);
    expect(found('   revit   fabrication ')).toEqual(['deal:d-harborline-add-in']);
  });

  it('returns nothing for a blank query and honours the limit', () => {
    expect(found('')).toEqual([]);
    expect(found('   ')).toEqual([]);
    expect(found('revit', 2)).toHaveLength(2);
    expect(found('revit', 0)).toEqual([]);
    expect(found('meridian', 1)).toEqual(['account:meridian-data-halls']);
  });

  it('does not search archived deals, and folds accents', () => {
    const archived = withDeal(S, 'd-harborline-add-in', { archived: true });
    expect(search(archived, 'fabrication').map((r) => r.id)).not.toContain('d-harborline-add-in');

    const accented = { ...S, accounts: S.accounts.map((a) => (a.id === 'kestrel-controls' ? { ...a, name: 'Késtrel Contrôls' } : a)) };
    expect(search(accented, 'kestrel controls').map((r) => r.id)).toContain('kestrel-controls');
    expect(search(accented, 'KÉSTREL').map((r) => r.id)).toContain('kestrel-controls');
  });

  it('ranks an exact name above a partial one', () => {
    const s = {
      ...S,
      accounts: [
        ...S.accounts,
        { id: 'a-x', name: 'Forma Partners', industry: '', size: '', location: '', createdAt: iso(NOW.getTime()) },
        { id: 'a-y', name: 'Transformative Works', industry: '', size: '', location: '', createdAt: iso(NOW.getTime()) },
        { id: 'a-z', name: 'Forma', industry: '', size: '', location: '', createdAt: iso(NOW.getTime()) },
      ],
    };
    const accounts = search(s, 'forma').filter((r) => r.kind === 'account').map((r) => r.id);
    expect(accounts).toEqual(['a-z', 'a-x', 'a-y']);
  });
});

describe('dealView', () => {
  it('bundles a deal with its account, contact, activities and tasks', () => {
    const v = dealView(S, 'd-meridian-phase-2')!;
    expect(v.deal.id).toBe('d-meridian-phase-2');
    expect(v.account.id).toBe('meridian-data-halls');
    expect(v.contact.id).toBe('c-meridian');
    expect(v.activities).toHaveLength(4);
    expect(v.activities.map((a) => a.at)).toEqual(v.activities.map((a) => a.at).sort().reverse());
    expect(v.activities.every((a) => a.dealId === 'd-meridian-phase-2')).toBe(true);
    expect(v.tasks.map((t) => t.title)).toEqual(['Send the security addendum to Meridian procurement']);
  });

  it('lists open tasks before done ones', () => {
    const v = dealView(S, 'd-alder-forma')!;
    expect(v.tasks).toHaveLength(1);
    expect(v.tasks[0].done).toBe(true);

    const extra = { ...S, tasks: [...S.tasks, { id: 'new', dealId: 'd-alder-forma', title: 'Follow up', due: '2027-03-01', done: false, priority: 'normal' as const }] };
    expect(dealView(extra, 'd-alder-forma')!.tasks.map((t) => t.id)).toEqual(['new', 't-8']);
  });

  it('keeps insertion order for activities that share a timestamp, newest-added first', () => {
    const at = iso(NOW.getTime());
    const base = { dealId: 'd-kestrel-sync', type: 'note' as const, at, text: '' };
    const s = withActivity(withActivity(S, { ...base, id: 'first' }), { ...base, id: 'second' });
    expect(dealView(s, 'd-kestrel-sync')!.activities.map((a) => a.id).slice(0, 2)).toEqual(['second', 'first']);
  });

  it('is null for an unknown deal or a deal with a dangling reference', () => {
    expect(dealView(S, 'ghost')).toBeNull();
    expect(dealView({ ...S, contacts: [] }, 'd-kestrel-sync')).toBeNull();
    expect(dealView({ ...S, accounts: [] }, 'd-kestrel-sync')).toBeNull();
  });
});

describe('dealsByStage', () => {
  it('has a key for every stage, even empty ones, holding every deal exactly once', () => {
    const cols = dealsByStage(S, crm);
    expect(Object.keys(cols)).toEqual(crm.stages.map((s) => s.id));
    expect(Object.values(cols).flat()).toHaveLength(seed.deals.length);
    for (const stage of crm.stages) expect(cols[stage.id].every((d) => d.stage === stage.id)).toBe(true);

    const empty = dealsByStage(emptyState(NOW), crm);
    expect(Object.keys(empty)).toEqual(crm.stages.map((s) => s.id));
    expect(Object.values(empty).every((l) => l.length === 0)).toBe(true);
  });

  it('sorts each column by score then value, descending', () => {
    const cols = dealsByStage(S, crm);
    expect(ids(cols.proposal)).toEqual(['d-harborline-add-in', 'd-lumen-embedded']);
    expect(ids(cols.discovery)).toEqual(['d-copperleaf-discovery', 'd-verity-strategy']);
    expect(ids(cols.won)).toEqual(['d-meridian-phase-1', 'd-brightfield-care', 'd-seabrook-review', 'd-copperleaf-care', 'd-alder-forma', 'd-lumen-workshop']);

    const tied = withDeal(withDeal(S, 'd-lumen-embedded', { score: 78, value: 100 }), 'd-harborline-add-in', { score: 78, value: 38000 });
    expect(ids(dealsByStage(tied, crm).proposal)).toEqual(['d-harborline-add-in', 'd-lumen-embedded']);
    const fullTie = withDeal(withDeal(S, 'd-lumen-embedded', { score: 78, value: 5 }), 'd-harborline-add-in', { score: 78, value: 5 });
    expect(ids(dealsByStage(fullTie, crm).proposal)).toEqual(['d-harborline-add-in', 'd-lumen-embedded']);
  });

  it('filters by track, source and minimum score', () => {
    const count = (f: Parameters<typeof dealsByStage>[2]) => Object.values(dealsByStage(S, crm, f)).flat().length;
    expect(count({ track: 'build' })).toBe(seed.deals.filter((d) => d.track === 'build').length);
    expect(count({ source: 'referral' })).toBe(4);
    expect(count({ minScore: 80 })).toBe(seed.deals.filter((d) => d.score >= 80).length);
    expect(count({ track: 'build', source: 'referral', minScore: 80 })).toBe(
      seed.deals.filter((d) => d.track === 'build' && d.source === 'referral' && d.score >= 80).length,
    );
    expect(count({ track: 'nope' })).toBe(0);
    expect(count({ minScore: 0 })).toBe(seed.deals.length);
  });

  it('filters by a token query over title, summary, account and contact', () => {
    const q = (query: string) => Object.values(dealsByStage(S, crm, { query })).flat().map((d) => d.id).sort();
    expect(q('tidewater')).toEqual(['d-tidewater-configurator', 'd-tidewater-site']);
    expect(q('configurator 3d')).toEqual(['d-tidewater-configurator']);
    expect(q('GRACE whitlock')).toEqual(['d-tidewater-configurator', 'd-tidewater-site']);
    expect(q('configurator whitlock')).toEqual(['d-tidewater-configurator']);
    expect(q('nothing-matches')).toEqual([]);
    expect(q('   ')).toHaveLength(seed.deals.length);
  });

  it('hides archived deals unless asked to include them', () => {
    const archived = withDeal(S, 'd-kestrel-sync', { archived: true });
    expect(dealsByStage(archived, crm).lead.map((d) => d.id)).toEqual(['d-redwood-workshop']);
    expect(ids(dealsByStage(archived, crm, { includeArchived: true }).lead)).toEqual(['d-kestrel-sync', 'd-redwood-workshop']);
  });

  it('drops deals in an unknown stage rather than throwing', () => {
    const odd = withDeal(S, 'd-kestrel-sync', { stage: 'ghost' });
    expect(Object.values(dealsByStage(odd, crm)).flat()).toHaveLength(seed.deals.length - 1);
  });
});

describe('selector purity', () => {
  it('works on a deep-frozen state and config without mutating them', () => {
    const frozen = deepFreeze(structuredClone(S));
    expect(() => {
      kpis(frozen, crm, NOW);
      funnel(frozen, crm);
      forecastByMonth(frozen, crm, NOW);
      staleDeals(frozen, crm, NOW);
      dueTasks(frozen, NOW);
      slaBreaches(frozen, crm, NOW);
      bySource(frozen, crm);
      byTrack(frozen, crm);
      lostReasons(frozen, crm);
      scoreBands(frozen, crm);
      search(frozen, 'revit');
      dealView(frozen, 'd-meridian-phase-2');
      dealsByStage(frozen, crm, { query: 'a' });
    }).not.toThrow();
    expect(frozen).toEqual(S);
  });

  it('returns fresh results for each call (no shared mutable state)', () => {
    const a = dealsByStage(S, crm);
    a.lead.pop();
    expect(dealsByStage(S, crm).lead).toHaveLength(2);
  });
});
