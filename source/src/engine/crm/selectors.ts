import type { CrmConfig, Stage } from '../../content/schema';
import { DAY_MS, HOUR_MS, addMonths, isoDay, monthKey, shiftDays } from './dates';
import type { Account, Activity, Contact, CrmState, Deal, InboxLead, Task } from './types';

/** Selectors are pure: they take the state, the pipeline config and (where time matters) an injected `now`. */

const round2 = (n: number) => Math.round(n * 100) / 100;
const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);

// ---- Stage and time helpers ----

export function stageOf(crm: CrmConfig, id: string): Stage | undefined {
  return crm.stages.find((s) => s.id === id);
}

function kindOf(crm: CrmConfig, deal: Deal): Stage['kind'] | undefined {
  return stageOf(crm, deal.stage)?.kind;
}

/** Fractional days between `iso` and `now`; negative when `iso` is in the future, NaN when it is not a date. */
export function daysSince(iso: string, now: Date): number {
  return (now.getTime() - Date.parse(iso)) / DAY_MS;
}

/** Probability-weighted value in dollars and cents. An unknown stage weighs nothing. */
export function weightedValue(deal: Deal, stage: Stage | undefined): number {
  return stage ? round2(deal.value * stage.probability) : 0;
}

/** Open and untouched for longer than `crm.service.staleDays` (exactly at the threshold is not stale yet). */
export function isStale(deal: Deal, crm: CrmConfig, now: Date): boolean {
  return kindOf(crm, deal) === 'open' && daysSince(deal.touchedAt, now) > crm.service.staleDays;
}

/** When a closed deal closed; deals imported without `closedAt` fall back to their last touch. */
const closedTime = (deal: Deal) => deal.closedAt ?? deal.touchedAt;

// ---- Deal groups (archived deals are excluded everywhere except `dealsByStage` with `includeArchived`) ----

function dealsOfKind(state: CrmState, crm: CrmConfig, kind: Stage['kind']): Deal[] {
  return state.deals.filter((d) => !d.archived && kindOf(crm, d) === kind);
}

export const openDeals = (state: CrmState, crm: CrmConfig): Deal[] => dealsOfKind(state, crm, 'open');
export const wonDeals = (state: CrmState, crm: CrmConfig): Deal[] => dealsOfKind(state, crm, 'won');
export const lostDeals = (state: CrmState, crm: CrmConfig): Deal[] => dealsOfKind(state, crm, 'lost');

// ---- KPIs ----

export interface Kpis {
  pipelineValue: number;
  weightedForecast: number;
  openCount: number;
  mrr: number;
  arr: number;
  /** Won / (won + lost) over deals closed in the last 90 days; null when none closed. */
  winRate: number | null;
  /** Mean value of deals won in the last 365 days (0 when none). */
  avgDealSize: number;
  /** Mean days from creation to close over all won deals (0 when none). */
  avgCycleDays: number;
  /** Deals won in the current UTC calendar quarter. */
  wonThisQuarter: { count: number; value: number };
  /** Deals created, plus inbox leads still waiting, in the last 30 days. */
  newLeads30d: number;
}

/** Windows are inclusive: a deal closed exactly 90 days ago still counts toward the 90-day win rate. */
export function kpis(state: CrmState, crm: CrmConfig, now: Date): Kpis {
  const open = openDeals(state, crm);
  const won = wonDeals(state, crm);
  const lost = lostDeals(state, crm);
  const within = (iso: string, days: number) => daysSince(iso, now) <= days;

  const recentWon = won.filter((d) => within(closedTime(d), 90)).length;
  const recentLost = lost.filter((d) => within(closedTime(d), 90)).length;
  const sizeSet = won.filter((d) => within(closedTime(d), 365));
  const mrr = sum(won.map((d) => d.mrr));

  const quarter = Math.floor(now.getUTCMonth() / 3) * 3;
  const quarterStart = Date.UTC(now.getUTCFullYear(), quarter, 1);
  const quarterEnd = Date.UTC(now.getUTCFullYear(), quarter + 3, 1);
  const thisQuarter = won.filter((d) => {
    const t = Date.parse(closedTime(d));
    return t >= quarterStart && t < quarterEnd;
  });

  const cycleDays = won.map((d) => (Date.parse(closedTime(d)) - Date.parse(d.createdAt)) / DAY_MS);

  return {
    pipelineValue: sum(open.map((d) => d.value)),
    weightedForecast: round2(sum(open.map((d) => weightedValue(d, stageOf(crm, d.stage))))),
    openCount: open.length,
    mrr,
    arr: mrr * 12,
    winRate: recentWon + recentLost === 0 ? null : recentWon / (recentWon + recentLost),
    avgDealSize: sizeSet.length ? sum(sizeSet.map((d) => d.value)) / sizeSet.length : 0,
    avgCycleDays: cycleDays.length ? sum(cycleDays) / cycleDays.length : 0,
    wonThisQuarter: { count: thisQuarter.length, value: sum(thisQuarter.map((d) => d.value)) },
    newLeads30d:
      state.deals.filter((d) => !d.archived && within(d.createdAt, 30)).length +
      state.inbox.filter((i) => i.status === 'new' && within(i.receivedAt, 30)).length,
  };
}

// ---- Funnel ----

export interface FunnelRow {
  stage: Stage;
  count: number;
  value: number;
  weighted: number;
  conversionFromPrev: number | null;
}

/**
 * One row per stage in manifest order. Counts are deals currently in the stage. `conversionFromPrev` is
 * reached(stage) / reached(previous ladder stage), where a deal has "reached" every stage at or before the
 * one it is in now (by manifest index). The history of each deal is not recorded, so this is an
 * approximation: a lost deal is credited with the first stage only (we cannot tell how far it got), which
 * makes the later conversion rates a lower bound. The lost row has no conversion.
 */
export function funnel(state: CrmState, crm: CrmConfig): FunnelRow[] {
  const deals = state.deals.filter((d) => !d.archived);
  const depths = deals.map((d) => {
    const i = crm.stages.findIndex((s) => s.id === d.stage);
    return i >= 0 && crm.stages[i].kind === 'lost' ? 0 : i;
  });
  const reached = (index: number) => depths.filter((x) => x >= index).length;

  let previous: number | null = null;
  return crm.stages.map((stage, index) => {
    const here = deals.filter((d) => d.stage === stage.id);
    let conversionFromPrev: number | null = null;
    if (stage.kind !== 'lost') {
      const count = reached(index);
      conversionFromPrev = previous === null || previous === 0 ? null : count / previous;
      previous = count;
    }
    return {
      stage,
      count: here.length,
      value: sum(here.map((d) => d.value)),
      weighted: round2(sum(here.map((d) => weightedValue(d, stage)))),
      conversionFromPrev,
    };
  });
}

// ---- Forecast ----

export interface ForecastBucket {
  count: number;
  value: number;
  weighted: number;
}

export interface ForecastMonth extends ForecastBucket {
  /** `YYYY-MM`. */
  month: string;
}

export interface Forecast {
  /** `months` consecutive months starting with the month of `now`. */
  months: ForecastMonth[];
  /** Expected to close before the current month. */
  overdue: ForecastBucket;
  /** Expected to close after the last month shown. */
  later: ForecastBucket;
  /** Open deals with no expected close date. */
  unscheduled: ForecastBucket;
  /** Won deals by close month for the last 6 months, oldest first, ending with the current month. */
  wonByMonth: { month: string; count: number; value: number }[];
}

const emptyBucket = (): ForecastBucket => ({ count: 0, value: 0, weighted: 0 });

/** Every open deal lands in exactly one bucket, so the weighted values add up to `kpis().weightedForecast`. */
export function forecastByMonth(state: CrmState, crm: CrmConfig, now: Date, months = 6): Forecast {
  const first = monthKey(now.toISOString());
  const keys = Array.from({ length: Math.max(0, Math.floor(months)) }, (_, i) => addMonths(first, i));
  const monthBuckets = new Map(keys.map((k) => [k, emptyBucket()]));
  const overdue = emptyBucket();
  const later = emptyBucket();
  const unscheduled = emptyBucket();

  for (const d of openDeals(state, crm)) {
    const dated = d.expectedClose !== undefined && /^\d{4}-\d{2}/.test(d.expectedClose);
    const key = dated ? monthKey(d.expectedClose!) : '';
    const target = !dated ? unscheduled : (monthBuckets.get(key) ?? (key < first ? overdue : later));
    target.count += 1;
    target.value += d.value;
    target.weighted = round2(target.weighted + weightedValue(d, stageOf(crm, d.stage)));
  }

  const wonKeys = Array.from({ length: 6 }, (_, i) => addMonths(first, i - 5));
  const wonMap = new Map(wonKeys.map((k) => [k, { month: k, count: 0, value: 0 }]));
  for (const d of wonDeals(state, crm)) {
    const bucket = wonMap.get(monthKey(closedTime(d)));
    if (bucket) {
      bucket.count += 1;
      bucket.value += d.value;
    }
  }

  return {
    months: keys.map((month) => ({ month, ...monthBuckets.get(month)! })),
    overdue,
    later,
    unscheduled,
    wonByMonth: wonKeys.map((k) => wonMap.get(k)!),
  };
}

// ---- Attention lists ----

/** Open deals untouched past `crm.service.staleDays`, most stale first. */
export function staleDeals(state: CrmState, crm: CrmConfig, now: Date): Deal[] {
  return openDeals(state, crm)
    .filter((d) => isStale(d, crm, now))
    .sort((a, b) => Date.parse(a.touchedAt) - Date.parse(b.touchedAt) || a.id.localeCompare(b.id));
}

export interface DueTasks {
  overdue: Task[];
  today: Task[];
  /** After today, up to and including 7 days ahead. */
  upcoming: Task[];
}

const PRIORITY_RANK = { high: 0, normal: 1, low: 2 } as const;

/** Open tasks grouped by UTC day. Tasks on archived deals are left out. */
export function dueTasks(state: CrmState, now: Date): DueTasks {
  const today = isoDay(now);
  const horizon = isoDay(shiftDays(now, 7));
  const hidden = new Set(state.deals.filter((d) => d.archived).map((d) => d.id));
  const live = state.tasks
    .filter((t) => !t.done && !(t.dealId !== undefined && hidden.has(t.dealId)))
    .sort((a, b) => a.due.localeCompare(b.due) || PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);
  return {
    overdue: live.filter((t) => t.due < today),
    today: live.filter((t) => t.due === today),
    upcoming: live.filter((t) => t.due > today && t.due <= horizon),
  };
}

export type SlaBreach =
  | { kind: 'inbox'; inbox: InboxLead; ageHours: number }
  | { kind: 'deal'; deal: Deal; ageHours: number };

const FIRST_REPLY_TYPES = new Set(['email', 'call', 'meeting']);

/**
 * Things still waiting for a first reply past `crm.service.firstReplyHours` (strictly older counts):
 * new inbox leads, and deals under 30 days old sitting in the first open stage with no email, call or
 * meeting logged since they were created. Oldest first.
 */
export function slaBreaches(state: CrmState, crm: CrmConfig, now: Date): SlaBreach[] {
  const limit = crm.service.firstReplyHours * HOUR_MS;
  const firstOpen = crm.stages.find((s) => s.kind === 'open');
  const ageMs = (iso: string) => now.getTime() - Date.parse(iso);
  const out: SlaBreach[] = [];

  for (const inbox of state.inbox) {
    if (inbox.status === 'new' && ageMs(inbox.receivedAt) > limit) {
      out.push({ kind: 'inbox', inbox, ageHours: ageMs(inbox.receivedAt) / HOUR_MS });
    }
  }

  if (firstOpen) {
    for (const deal of state.deals) {
      const age = ageMs(deal.createdAt);
      if (deal.archived || deal.stage !== firstOpen.id || !(age > limit) || !(age < 30 * DAY_MS)) continue;
      const created = Date.parse(deal.createdAt);
      const replied = state.activities.some(
        (a) => a.dealId === deal.id && FIRST_REPLY_TYPES.has(a.type) && Date.parse(a.at) >= created,
      );
      if (!replied) out.push({ kind: 'deal', deal, ageHours: age / HOUR_MS });
    }
  }
  return out.sort((a, b) => b.ageHours - a.ageHours);
}

// ---- Breakdowns ----

export interface GroupStats {
  deals: number;
  won: number;
  /** Total value of every deal in the group, whatever its stage. */
  value: number;
  wonValue: number;
  /** Won / (won + lost) over all closed deals in the group; null when none closed. */
  winRate: number | null;
}

export interface SourceStats extends GroupStats {
  source: string;
  label: string;
}

export interface TrackStats extends GroupStats {
  track: string;
  label: string;
}

function stats(deals: readonly Deal[], crm: CrmConfig): GroupStats {
  const won = deals.filter((d) => kindOf(crm, d) === 'won');
  const lost = deals.filter((d) => kindOf(crm, d) === 'lost');
  return {
    deals: deals.length,
    won: won.length,
    value: sum(deals.map((d) => d.value)),
    wonValue: sum(won.map((d) => d.value)),
    winRate: won.length + lost.length === 0 ? null : won.length / (won.length + lost.length),
  };
}

/** Manifest sources in order, then any source id found on a deal but missing from the manifest. */
export function bySource(state: CrmState, crm: CrmConfig): SourceStats[] {
  const live = state.deals.filter((d) => !d.archived);
  const known = crm.sources.map((s) => ({ id: s.id, label: s.label }));
  const extra = [...new Set(live.map((d) => d.source))]
    .filter((id) => !known.some((k) => k.id === id))
    .sort()
    .map((id) => ({ id, label: id }));
  return [...known, ...extra].map(({ id, label }) => ({
    source: id,
    label,
    ...stats(live.filter((d) => d.source === id), crm),
  }));
}

/** Tracks found on deals, biggest first. `labels` maps a track id to its display name. */
export function byTrack(state: CrmState, crm: CrmConfig, labels: Record<string, string> = {}): TrackStats[] {
  const live = state.deals.filter((d) => !d.archived);
  return [...new Set(live.map((d) => d.track))]
    .map((track) => ({ track, label: labels[track] ?? track, ...stats(live.filter((d) => d.track === track), crm) }))
    .sort((a, b) => b.value - a.value || a.track.localeCompare(b.track));
}

export interface LostReasonCount {
  reason: string;
  count: number;
  value: number;
}

/** Why deals were lost, most common first. Lost deals with no reason are grouped as "Unspecified". */
export function lostReasons(state: CrmState, crm: CrmConfig): LostReasonCount[] {
  const groups = new Map<string, LostReasonCount>();
  for (const d of lostDeals(state, crm)) {
    const reason = d.lostReason?.trim() || 'Unspecified';
    const g = groups.get(reason) ?? { reason, count: 0, value: 0 };
    g.count += 1;
    g.value += d.value;
    groups.set(reason, g);
  }
  return [...groups.values()].sort((a, b) => b.count - a.count || b.value - a.value || a.reason.localeCompare(b.reason));
}

/** Open deals by lead score: hot at or above `scoring.hot`, warm at or above `scoring.warm`, else cold. */
export function scoreBands(state: CrmState, crm: CrmConfig): { hot: number; warm: number; cold: number } {
  const bands = { hot: 0, warm: 0, cold: 0 };
  for (const d of openDeals(state, crm)) {
    if (d.score >= crm.scoring.hot) bands.hot += 1;
    else if (d.score >= crm.scoring.warm) bands.warm += 1;
    else bands.cold += 1;
  }
  return bands;
}

// ---- Search ----

export interface SearchResult {
  kind: 'deal' | 'account' | 'contact';
  id: string;
  title: string;
  subtitle: string;
  score: number;
}

const fold = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
const tokensOf = (query: string) => fold(query).split(/\s+/).filter(Boolean);

function atWordStart(haystack: string, token: string): boolean {
  for (let i = haystack.indexOf(token); i !== -1; i = haystack.indexOf(token, i + 1)) {
    if (i === 0 || !/[\p{L}\p{N}]/u.test(haystack[i - 1])) return true;
  }
  return false;
}

/**
 * Token AND match: every token must appear in the primary or a secondary field. Word-start hits in the
 * primary field rank highest; a primary field that equals or starts with the whole query gets a bonus.
 * Returns 0 when something does not match.
 */
function rank(tokens: readonly string[], whole: string, primary: string, secondary: readonly string[]): number {
  const p = fold(primary);
  const s = secondary.map(fold);
  let total = 0;
  for (const token of tokens) {
    let best = 0;
    if (p.includes(token)) best = atWordStart(p, token) ? 10 : 6;
    for (const field of s) {
      if (field.includes(token)) best = Math.max(best, atWordStart(field, token) ? 4 : 2);
    }
    if (best === 0) return 0;
    total += best;
  }
  if (p === whole) total += 20;
  else if (p.startsWith(whole)) total += 8;
  return total;
}

const KIND_ORDER = { deal: 0, account: 1, contact: 2 } as const;

/** Search deals (title, summary), accounts (name) and contacts (name, email). Archived deals are not searched. */
export function search(state: CrmState, query: string, limit = 20): SearchResult[] {
  const tokens = tokensOf(query);
  if (!tokens.length || !(limit > 0)) return [];
  const whole = tokens.join(' ');
  const accountName = new Map(state.accounts.map((a) => [a.id, a.name]));
  const out: SearchResult[] = [];

  for (const d of state.deals) {
    if (d.archived) continue;
    const score = rank(tokens, whole, d.title, [d.summary]);
    if (score) out.push({ kind: 'deal', id: d.id, title: d.title, subtitle: accountName.get(d.accountId) ?? '', score });
  }
  for (const a of state.accounts) {
    const score = rank(tokens, whole, a.name, []);
    if (score) out.push({ kind: 'account', id: a.id, title: a.name, subtitle: [a.industry, a.location].filter(Boolean).join(', '), score });
  }
  for (const c of state.contacts) {
    const score = rank(tokens, whole, c.name, [c.email]);
    if (score) {
      const at = accountName.get(c.accountId);
      out.push({ kind: 'contact', id: c.id, title: c.name, subtitle: [c.title, at].filter(Boolean).join(' at '), score });
    }
  }
  return out
    .sort((a, b) => b.score - a.score || KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.title.localeCompare(b.title))
    .slice(0, Math.floor(limit));
}

// ---- Views ----

export interface DealView {
  deal: Deal;
  account: Account;
  contact: Contact;
  /** Newest first. */
  activities: Activity[];
  /** Open tasks by due date, then done tasks. */
  tasks: Task[];
}

/** Null when the deal is missing, or its account or contact is (a state that failed validation). */
export function dealView(state: CrmState, dealId: string): DealView | null {
  const deal = state.deals.find((d) => d.id === dealId);
  if (!deal) return null;
  const account = state.accounts.find((a) => a.id === deal.accountId);
  const contact = state.contacts.find((c) => c.id === deal.contactId);
  if (!account || !contact) return null;
  const activities = state.activities
    .map((a, index) => ({ a, index }))
    .filter(({ a }) => a.dealId === dealId)
    .sort((x, y) => Date.parse(y.a.at) - Date.parse(x.a.at) || y.index - x.index)
    .map(({ a }) => a);
  const tasks = state.tasks
    .filter((t) => t.dealId === dealId)
    .sort((a, b) => Number(a.done) - Number(b.done) || a.due.localeCompare(b.due));
  return { deal, account, contact, activities, tasks };
}

export interface DealFilters {
  /** Token AND match over deal title, summary, account name and contact name. */
  query?: string;
  track?: string;
  source?: string;
  minScore?: number;
  includeArchived?: boolean;
}

/** Board columns: every stage id is a key, each sorted by score then value (both descending). */
export function dealsByStage(state: CrmState, crm: CrmConfig, filters: DealFilters = {}): Record<string, Deal[]> {
  const tokens = filters.query ? tokensOf(filters.query) : [];
  const accountName = new Map(state.accounts.map((a) => [a.id, a.name]));
  const contactName = new Map(state.contacts.map((c) => [c.id, c.name]));
  const columns: Record<string, Deal[]> = Object.fromEntries(crm.stages.map((s) => [s.id, [] as Deal[]]));

  for (const d of state.deals) {
    if (d.archived && !filters.includeArchived) continue;
    if (filters.track !== undefined && d.track !== filters.track) continue;
    if (filters.source !== undefined && d.source !== filters.source) continue;
    if (filters.minScore !== undefined && d.score < filters.minScore) continue;
    if (tokens.length) {
      const hay = fold([d.title, d.summary, accountName.get(d.accountId) ?? '', contactName.get(d.contactId) ?? ''].join(' \n '));
      if (!tokens.every((t) => hay.includes(t))) continue;
    }
    if (Object.hasOwn(columns, d.stage)) columns[d.stage].push(d);
  }
  for (const list of Object.values(columns)) {
    list.sort((a, b) => b.score - a.score || b.value - a.value || a.id.localeCompare(b.id));
  }
  return columns;
}
