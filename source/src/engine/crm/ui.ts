import type { CrmConfig, Pricing, Process, Stage, Transport } from '../../content/schema';
import { bandFor } from '../leads/score';
import { decodeLeadToken, extractTokens } from '../leads/token';
import type { Lead, LeadBand, ScoreReason } from '../leads/types';
import { decodeQuote } from '../pricing/codec';
import { formatDate, formatMoney } from '../pricing/format';
import { priceQuote } from '../pricing/quote';
import type { CrmAction, AccountPatch, ContactPatch, DealPatch, TaskDraft } from './actions';
import { DAY_MS, HOUR_MS, isIsoDay, isoDay } from './dates';
import { serialize } from './persist';
import { dealsByStage, dueTasks, slaBreaches, staleDeals } from './selectors';
import type { Forecast, SearchResult } from './selectors';
import { daysSince, isStale, stageOf, weightedValue } from './selectors';
import type { Account, ActivityType, Contact, CrmState, Deal, Task, TaskPriority } from './types';
import { leadProblem } from './validate';

/**
 * Pure view logic for the CRM console: formatting, filtering and sorting, drag-and-drop target
 * resolution, chart geometry, form parsing and file helpers. React only renders what these return.
 */

export const CRM_PATHS = {
  dashboard: '/crm',
  pipeline: '/crm/pipeline',
  inbox: '/crm/inbox',
  tasks: '/crm/tasks',
  accounts: '/crm/accounts',
  settings: '/crm/settings',
} as const;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const EM_DASH = '\u2014';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);
const fold = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
const tokensOf = (query: string) => fold(query).split(/\s+/).filter(Boolean);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export { plural };

// ---- Formatting ----

export function formatPercent(ratio: number | null | undefined, empty = EM_DASH): string {
  return typeof ratio === 'number' && Number.isFinite(ratio) ? `${Math.round(ratio * 100)}%` : empty;
}

/** "5 min ago", "in 3 h", "12 d ago"; older than 60 days falls back to the calendar date. */
export function relativeTime(iso: string, now: Date): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return EM_DASH;
  const diff = now.getTime() - t;
  const abs = Math.abs(diff);
  const wrap = (text: string) => (diff < 0 ? `in ${text}` : `${text} ago`);
  if (abs < 60_000) return 'just now';
  if (abs < HOUR_MS) return wrap(`${Math.floor(abs / 60_000)} min`);
  if (abs < DAY_MS) return wrap(`${Math.floor(abs / HOUR_MS)} h`);
  if (abs < 60 * DAY_MS) return wrap(`${Math.floor(abs / DAY_MS)} d`);
  return formatDate(iso.slice(0, 10));
}

/** "Jan 11, 2027, 14:05 UTC": CRM timestamps are UTC, so say so. */
export function formatStamp(iso: string): string {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(iso) ? `${formatDate(iso.slice(0, 10))}, ${iso.slice(11, 16)} UTC` : iso;
}

/** Hours as "5 h" under two days, "3 d" beyond. */
export function formatAge(hours: number): string {
  const h = Math.max(0, hours);
  return h < 48 ? `${Math.floor(h)} h` : `${Math.floor(h / 24)} d`;
}

export function formatBytes(n: number): string {
  if (!Number.isFinite(n) || n < 0) return EM_DASH;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} kB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

/** Whole UTC days from today to `day` (`YYYY-MM-DD`); negative when it is in the past. */
export function dayDelta(day: string, now: Date): number {
  return Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${isoDay(now)}T00:00:00Z`)) / DAY_MS);
}

export type DueTone = 'overdue' | 'today' | 'soon' | 'later';

export function dueLabel(day: string, now: Date): { text: string; tone: DueTone } {
  const delta = dayDelta(day, now);
  if (Number.isNaN(delta)) return { text: day, tone: 'later' };
  if (delta < 0) return { text: `Overdue ${-delta} d`, tone: 'overdue' };
  if (delta === 0) return { text: 'Today', tone: 'today' };
  if (delta === 1) return { text: 'Tomorrow', tone: 'soon' };
  if (delta <= 7) return { text: `In ${delta} d`, tone: 'soon' };
  return { text: formatDate(day), tone: 'later' };
}

/** Whole dollars, "12k" and "1.5m" shorthands accepted; null for anything else (including blank). */
export function parseMoney(text: string): number | null {
  const cleaned = text.replace(/[$,\s_]/g, '').toLowerCase();
  const m = /^(\d+(?:\.\d+)?)([km]?)$/.exec(cleaned);
  if (!m) return null;
  const factor = m[2] === 'k' ? 1_000 : m[2] === 'm' ? 1_000_000 : 1;
  const value = Math.round(Number(m[1]) * factor * 100) / 100;
  return Number.isFinite(value) ? value : null;
}

export function monthLabel(key: string, withYear = false): string {
  const m = /^(\d{4})-(\d{2})/.exec(key);
  const name = m && MONTHS[Number(m[2]) - 1];
  if (!m || !name) return key;
  return withYear ? `${name} ${m[1].slice(2)}` : name;
}

// ---- Deal rows, filters and sorting ----

export interface DealFilters {
  query: string;
  source: string;
  track: string;
  onlyStale: boolean;
}

export const NO_FILTERS: DealFilters = { query: '', source: '', track: '', onlyStale: false };

export const hasFilters = (f: DealFilters): boolean => f.query.trim() !== '' || f.source !== '' || f.track !== '' || f.onlyStale;

export interface DealRow {
  deal: Deal;
  stage: Stage | undefined;
  stageIndex: number;
  account: string;
  contact: string;
  weighted: number;
  stale: boolean;
  idleDays: number;
  band: LeadBand;
  /** Earliest open task on the deal. */
  nextTask: Task | undefined;
  overdueTask: boolean;
}

const PRIORITY_RANK: Record<TaskPriority, number> = { high: 0, normal: 1, low: 2 };
const byDue = (a: Task, b: Task) => a.due.localeCompare(b.due) || PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || a.id.localeCompare(b.id);

/** Deals that pass the filters, stage by stage in manifest order, each stage in the engine's score-then-value order. */
export function dealRows(state: CrmState, crm: CrmConfig, filters: DealFilters, now: Date): DealRow[] {
  const columns = dealsByStage(state, crm, {
    query: filters.query.trim() || undefined,
    source: filters.source || undefined,
    track: filters.track || undefined,
  });
  const accounts = new Map(state.accounts.map((a) => [a.id, a.name]));
  const contacts = new Map(state.contacts.map((c) => [c.id, c.name]));
  const nextTask = new Map<string, Task>();
  for (const t of state.tasks) {
    if (t.done || t.dealId === undefined) continue;
    const current = nextTask.get(t.dealId);
    if (!current || byDue(t, current) < 0) nextTask.set(t.dealId, t);
  }
  const today = isoDay(now);

  const rows: DealRow[] = [];
  crm.stages.forEach((stage, stageIndex) => {
    for (const deal of columns[stage.id] ?? []) {
      const stale = isStale(deal, crm, now);
      if (filters.onlyStale && !stale) continue;
      const task = nextTask.get(deal.id);
      rows.push({
        deal,
        stage,
        stageIndex,
        account: accounts.get(deal.accountId) ?? '',
        contact: contacts.get(deal.contactId) ?? '',
        weighted: weightedValue(deal, stage),
        stale,
        idleDays: Math.max(0, Math.floor(daysSince(deal.touchedAt, now))),
        band: bandFor(crm.scoring, deal.score),
        nextTask: task,
        overdueTask: task !== undefined && task.due < today,
      });
    }
  });
  return rows;
}

export interface BoardColumn {
  stage: Stage;
  rows: DealRow[];
  value: number;
  weighted: number;
}

/** One column per manifest stage, including empty ones, with the totals shown in its header. */
export function boardColumns(state: CrmState, crm: CrmConfig, filters: DealFilters, now: Date): BoardColumn[] {
  const rows = dealRows(state, crm, filters, now);
  return crm.stages.map((stage) => {
    const here = rows.filter((r) => r.deal.stage === stage.id);
    return { stage, rows: here, value: sum(here.map((r) => r.deal.value)), weighted: sum(here.map((r) => r.weighted)) };
  });
}

export type SortKey = 'title' | 'account' | 'stage' | 'value' | 'weighted' | 'score' | 'touched' | 'close';
export type SortDir = 'asc' | 'desc';
export interface Sort {
  key: SortKey;
  dir: SortDir;
}

const TEXT_KEYS: readonly SortKey[] = ['title', 'account', 'stage'];

/** Choosing the active column flips direction; a new column starts ascending for text and descending for numbers. */
export function nextSort(current: Sort, key: SortKey): Sort {
  if (current.key === key) return { key, dir: current.dir === 'asc' ? 'desc' : 'asc' };
  return { key, dir: TEXT_KEYS.includes(key) ? 'asc' : 'desc' };
}

/** Stable: ties fall back to the deal id. Deals without a close date always sort last. */
export function sortRows(rows: readonly DealRow[], { key, dir }: Sort): DealRow[] {
  const sign = dir === 'asc' ? 1 : -1;
  const value = (r: DealRow): string | number | undefined => {
    switch (key) {
      case 'title': return fold(r.deal.title);
      case 'account': return fold(r.account);
      case 'stage': return r.stageIndex;
      case 'value': return r.deal.value;
      case 'weighted': return r.weighted;
      case 'score': return r.deal.score;
      case 'touched': return Date.parse(r.deal.touchedAt);
      case 'close': return r.deal.expectedClose;
    }
  };
  return [...rows].sort((a, b) => {
    const x = value(a);
    const y = value(b);
    if (x === undefined && y !== undefined) return 1;
    if (y === undefined && x !== undefined) return -1;
    if (x !== undefined && y !== undefined && x !== y) {
      const order = typeof x === 'string' ? x.localeCompare(String(y)) : Number(x) - Number(y);
      if (order !== 0) return order * sign;
    }
    return a.deal.id.localeCompare(b.deal.id);
  });
}

// ---- Moving deals ----

export type MoveOutcome =
  | { kind: 'none' }
  | { kind: 'move'; stage: Stage; reopens: boolean }
  | { kind: 'lost'; stage: Stage }
  | { kind: 'won'; stage: Stage };

/** What dropping `deal` on a stage (or choosing it in the menu) should do. Lost needs a reason; won needs a confirmation. */
export function resolveMove(crm: CrmConfig, deal: Pick<Deal, 'stage'>, stageId: string): MoveOutcome {
  const target = stageOf(crm, stageId);
  if (!target || target.id === deal.stage) return { kind: 'none' };
  if (target.kind === 'lost') return { kind: 'lost', stage: target };
  if (target.kind === 'won') return { kind: 'won', stage: target };
  return { kind: 'move', stage: target, reopens: stageOf(crm, deal.stage)?.kind !== 'open' };
}

export interface MoveOption {
  stage: Stage;
  current: boolean;
  outcome: MoveOutcome;
}

/** Every stage in order for the "Move to..." menu, with the current one marked. */
export function moveOptions(crm: CrmConfig, deal: Pick<Deal, 'stage'>): MoveOption[] {
  return crm.stages.map((stage) => ({ stage, current: stage.id === deal.stage, outcome: resolveMove(crm, deal, stage.id) }));
}

export const DRAG_MIME = 'application/x-crm-deal';

// ---- Attention and counts ----

export interface NavCounts {
  inbox: number;
  overdue: number;
  stale: number;
}

export function navCounts(state: CrmState, crm: CrmConfig, now: Date): NavCounts {
  return {
    inbox: state.inbox.filter((i) => i.status === 'new').length,
    overdue: dueTasks(state, now).overdue.length,
    stale: staleDeals(state, crm, now).length,
  };
}

export type Severity = 'error' | 'warn' | 'info';

export interface AttentionItem {
  key: string;
  title: string;
  detail: string;
  severity: Severity;
  /** Opens this deal in the drawer. */
  dealId?: string;
  /** Otherwise links here. */
  to?: string;
}

export interface Attention {
  sla: AttentionItem[];
  stale: AttentionItem[];
  tasks: AttentionItem[];
  total: number;
}

export function attention(state: CrmState, crm: CrmConfig, now: Date): Attention {
  const limit = crm.service.firstReplyHours;
  const dealTitle = new Map(state.deals.map((d) => [d.id, d.title]));

  const sla = slaBreaches(state, crm, now).map<AttentionItem>((b) =>
    b.kind === 'inbox'
      ? {
          key: `sla-inbox-${b.inbox.lead.id}`,
          title: `${b.inbox.lead.name} is waiting for a first reply`,
          detail: `${formatAge(b.ageHours)} since the enquiry; the target is ${limit} h`,
          severity: 'error',
          to: CRM_PATHS.inbox,
        }
      : {
          key: `sla-deal-${b.deal.id}`,
          title: b.deal.title,
          detail: `No reply logged after ${formatAge(b.ageHours)}; the target is ${limit} h`,
          severity: 'error',
          dealId: b.deal.id,
        },
  );

  const stale = staleDeals(state, crm, now).map<AttentionItem>((d) => ({
    key: `stale-${d.id}`,
    title: d.title,
    detail: `Untouched for ${Math.floor(daysSince(d.touchedAt, now))} d; flagged after ${crm.service.staleDays} d`,
    severity: 'warn',
    dealId: d.id,
  }));

  const due = dueTasks(state, now);
  const taskItem = (t: Task, severity: Severity): AttentionItem => ({
    key: `task-${t.id}`,
    title: t.title,
    detail: [t.dealId !== undefined ? dealTitle.get(t.dealId) : undefined, dueLabel(t.due, now).text].filter(Boolean).join(' \u00b7 '),
    severity,
    ...(t.dealId !== undefined ? { dealId: t.dealId } : { to: CRM_PATHS.tasks }),
  });
  const tasks = [...due.overdue.map((t) => taskItem(t, 'error')), ...due.today.map((t) => taskItem(t, 'info'))];

  return { sla, stale, tasks, total: sla.length + stale.length + tasks.length };
}

// ---- Tasks ----

export interface TaskGroups {
  overdue: Task[];
  today: Task[];
  upcoming: Task[];
  done: Task[];
}

/** Tasks on archived deals are hidden. Upcoming is everything after today, however far out. */
export function groupTasks(state: CrmState, now: Date): TaskGroups {
  const today = isoDay(now);
  const hidden = new Set(state.deals.filter((d) => d.archived).map((d) => d.id));
  const visible = state.tasks.filter((t) => !(t.dealId !== undefined && hidden.has(t.dealId)));
  const open = visible.filter((t) => !t.done).sort(byDue);
  return {
    overdue: open.filter((t) => t.due < today),
    today: open.filter((t) => t.due === today),
    upcoming: open.filter((t) => t.due > today),
    done: visible.filter((t) => t.done).sort((a, b) => b.due.localeCompare(a.due) || a.id.localeCompare(b.id)),
  };
}

// ---- Accounts ----

export interface AccountRow {
  account: Account;
  contacts: Contact[];
  /** Not archived. */
  deals: Deal[];
  openCount: number;
  openValue: number;
  wonValue: number;
  lastTouchedAt: string | null;
}

/** Accounts A to Z; a query must match every token in the account, its contacts or its deals' titles. */
export function accountRows(state: CrmState, crm: CrmConfig, query = ''): AccountRow[] {
  const tokens = tokensOf(query);
  const rows = state.accounts.map<AccountRow>((account) => {
    const contacts = state.contacts.filter((c) => c.accountId === account.id);
    const deals = state.deals.filter((d) => d.accountId === account.id && !d.archived);
    const kind = (d: Deal) => stageOf(crm, d.stage)?.kind;
    const touched = deals.map((d) => d.touchedAt).sort();
    return {
      account,
      contacts,
      deals,
      openCount: deals.filter((d) => kind(d) === 'open').length,
      openValue: sum(deals.filter((d) => kind(d) === 'open').map((d) => d.value)),
      wonValue: sum(deals.filter((d) => kind(d) === 'won').map((d) => d.value)),
      lastTouchedAt: touched.length ? touched[touched.length - 1] : null,
    };
  });
  const matches = (row: AccountRow) => {
    if (!tokens.length) return true;
    const hay = fold(
      [
        row.account.name, row.account.industry, row.account.location, row.account.size,
        ...row.contacts.flatMap((c) => [c.name, c.email, c.title]),
        ...row.deals.map((d) => d.title),
      ].join(' \n '),
    );
    return tokens.every((t) => hay.includes(t));
  };
  return rows.filter(matches).sort((a, b) => a.account.name.localeCompare(b.account.name) || a.account.id.localeCompare(b.account.id));
}

/** Where a search hit leads: deals open the drawer, accounts and contacts open the account. */
export function searchTarget(result: SearchResult, state: CrmState): { kind: 'deal'; id: string } | { kind: 'account'; id: string } | null {
  if (result.kind === 'deal') return { kind: 'deal', id: result.id };
  if (result.kind === 'account') return { kind: 'account', id: result.id };
  const contact = state.contacts.find((c) => c.id === result.id);
  return contact ? { kind: 'account', id: contact.accountId } : null;
}

// ---- Leads ----

export interface TokenPreview {
  token: string;
  lead: Lead | null;
  status: 'ready' | 'duplicate' | 'invalid';
  problem?: string;
}

/** What pasting text would add. Tokens are unsigned, so every one is shown before anything is imported. */
export function previewTokens(text: string, state: CrmState): TokenPreview[] {
  return extractTokens(text).map<TokenPreview>((token) => {
    const lead = decodeLeadToken(token);
    if (!lead) return { token, lead: null, status: 'invalid', problem: 'Not a readable lead token. It may be cut off or edited.' };
    const problem = leadProblem(lead);
    if (problem) return { token, lead, status: 'invalid', problem };
    if (state.inbox.some((i) => i.lead.id === lead.id)) return { token, lead, status: 'duplicate', problem: 'Already in the inbox' };
    return { token, lead, status: 'ready' };
  });
}

export interface SlaClock {
  ageHours: number;
  remainingHours: number;
  breached: boolean;
  label: string;
}

/** First-reply clock for a lead received at `receivedAt`; strictly older than the limit is breached. */
export function slaClock(receivedAt: string, now: Date, limitHours: number): SlaClock {
  const ageHours = Math.max(0, (now.getTime() - Date.parse(receivedAt)) / HOUR_MS);
  const remainingHours = limitHours - ageHours;
  const breached = ageHours > limitHours;
  return {
    ageHours,
    remainingHours,
    breached,
    label: breached ? `Reply overdue by ${formatAge(-remainingHours)}` : `Reply due in ${formatAge(remainingHours)}`,
  };
}

const TRANSPORT_TEXT: Record<Transport['type'], { label: string; detail: string }> = {
  local: { label: 'Saved in this browser', detail: 'A lead sent from this browser lands in the inbox straight away.' },
  mailto: { label: 'Email draft', detail: 'The visitor sends a prepared email that carries a lead token. Paste that email text below to import it.' },
  'github-issue': { label: 'GitHub issue', detail: 'The visitor opens a prefilled issue that carries a lead token. Paste the issue text below to import it.' },
  webhook: { label: 'Webhook', detail: 'The lead is posted to the configured endpoint, not to this console. Paste the lead token from that system to import it.' },
};

export function describeTransport(type: Transport['type']): { label: string; detail: string } {
  return TRANSPORT_TEXT[type] ?? { label: type, detail: '' };
}

export interface ScoreExplanation {
  score: number;
  band: LeadBand;
  /** Reasons recorded when the lead arrived; empty when the deal was entered by hand or seeded. */
  reasons: ScoreReason[];
  recorded: boolean;
  summary: string;
}

export function scoreExplanation(deal: Deal, state: CrmState, crm: CrmConfig): ScoreExplanation {
  const band = bandFor(crm.scoring, deal.score);
  const entry = state.inbox.find((i) => i.dealId === deal.id);
  const reasons = entry?.lead.reasons ?? [];
  const { hot, warm } = crm.scoring;
  const threshold =
    band === 'hot' ? `at or above the hot threshold of ${hot}`
    : band === 'warm' ? `at or above the warm threshold of ${warm} and below ${hot}`
    : `below the warm threshold of ${warm}`;
  const lead = entry && entry.lead.score !== deal.score ? ` The lead scored ${entry.lead.score} when it arrived.` : '';
  return {
    score: deal.score,
    band,
    reasons,
    recorded: reasons.length > 0,
    summary: `Score ${deal.score} is ${band}: ${threshold}.${lead}`,
  };
}

// ---- Quote linked to a deal ----

export interface QuoteItemView {
  label: string;
  price: string;
  details: string[];
}

export interface QuoteView {
  token: string;
  items: QuoteItemView[];
  credits: { label: string; amount: string }[];
  oneTime: string | null;
  monthly: string | null;
  firstYear: string | null;
  hasCustom: boolean;
}

export const quoteLink = (token: string): string => `/quote?q=${encodeURIComponent(token)}`;

/** Accepts a bare quote token or a quote-page link; returns the token only when the pricing engine can read it. */
export function extractQuoteToken(text: string, pricing: Pricing): string | null {
  const trimmed = text.trim();
  if (trimmed === '') return null;
  const candidates: string[] = [];
  const param = /[?&]q=([^&#\s]+)/.exec(trimmed);
  if (param) {
    try {
      candidates.push(decodeURIComponent(param[1]));
    } catch {
      candidates.push(param[1]);
    }
  }
  candidates.push(trimmed.split(/\s+/)[0]);
  return candidates.find((c) => decodeQuote(pricing, c) !== null) ?? null;
}

/** Decodes a deal's quote token and prices it with the same engine the quote page uses. Null when it cannot be read. */
export function quoteView(token: string, pricing: Pricing, process: Process, nextStart: string, now: Date): QuoteView | null {
  const quote = decodeQuote(pricing, token);
  if (!quote) return null;
  const priced = priceQuote(pricing, quote, { now, nextStart, process });
  const label = <T extends { id: string; label: string }>(list: readonly T[], id: string) => list.find((x) => x.id === id)?.label ?? id;

  const items = quote.items.map<QuoteItemView>((sel, index) => {
    const price = priced.items[index];
    const pkg = pricing.packages.find((p) => p.id === sel.packageId);
    const details = [
      label(pricing.clarity, sel.clarity),
      label(pricing.urgency, sel.urgency),
      label(pricing.payment, sel.payment),
      ...(price?.monthly ? [pricing.terms.find((t) => t.months === sel.term)?.label ?? `${sel.term} months`] : []),
      ...sel.addOns.map((id) => label(pricing.addOns, id)),
    ];
    const text = !price || price.contact ? 'Custom scope'
      : price.monthly ? `${formatMoney(price.monthly.monthlyAfterDiscount)}/month`
      : formatMoney(price.oneTime?.expected ?? 0);
    return { label: pkg?.label ?? sel.packageId, price: text, details };
  });

  return {
    token,
    items,
    credits: priced.credits.map((c) => ({ label: c.label, amount: formatMoney(c.amount) })),
    oneTime: priced.oneTime.expected !== 0 ? formatMoney(priced.oneTime.expected) : null,
    monthly: priced.monthly > 0 ? `${formatMoney(priced.monthly)}/month` : null,
    firstYear: priced.firstYear > 0 ? formatMoney(priced.firstYear) : null,
    hasCustom: priced.hasCustom,
  };
}

// ---- Follow-up email ----

export interface EmailDraft {
  subject: string;
  body: string;
}

export interface FollowUpInput {
  contactName: string;
  accountName: string;
  dealTitle: string;
  /** The latest logged email, call, meeting or quote. */
  lastTouch?: { kind: ActivityType; at: string };
  quoteLabels?: readonly string[];
  sender: string;
}

const TOUCH_WORDS: Partial<Record<ActivityType, string>> = {
  email: 'email',
  call: 'call',
  meeting: 'meeting',
  quote: 'quote',
};

/** Only what the record says: the deal, the last contact and any quoted packages. No promises, no dates we do not hold. */
export function followUpDraft(input: FollowUpInput): EmailDraft {
  const first = input.contactName.trim().split(/\s+/)[0] || 'there';
  const lines = [`Hi ${first},`, '', `I am following up on "${input.dealTitle}" for ${input.accountName}.`];
  const word = input.lastTouch && TOUCH_WORDS[input.lastTouch.kind];
  if (input.lastTouch && word) lines.push(`Our last ${word} was on ${formatDate(input.lastTouch.at.slice(0, 10))}.`);
  if (input.quoteLabels && input.quoteLabels.length > 0) lines.push(`The quote I have on file covers: ${input.quoteLabels.join(', ')}.`);
  lines.push('', 'Is there anything you need from me to move this forward? I am happy to set up a short call.', '', 'Best regards,', input.sender);
  return { subject: `Re: ${input.dealTitle}`, body: lines.join('\n') };
}

export const isEmail = (value: string): boolean => EMAIL.test(value.trim());

/** A mailto: link for a draft. The address is trusted only if it looks like one; otherwise the link has no recipient. */
export function mailtoUrl(to: string, draft: EmailDraft): string {
  const address = isEmail(to) ? encodeURIComponent(to.trim()).replace(/%40/g, '@') : '';
  return `mailto:${address}?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body).replace(/%0A/g, '%0D%0A')}`;
}

export function telUrl(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}

// ---- Form parsing ----

export type FormResult<T, K extends string> = { ok: true; value: T } | { ok: false; errors: Partial<Record<K, string>> };

const failed = <K extends string>(errors: Partial<Record<K, string>>): { ok: false; errors: Partial<Record<K, string>> } => ({ ok: false, errors });

function money(text: string, errors: Record<string, string>, key: string, label: string): number {
  if (text.trim() === '') return 0;
  const n = parseMoney(text);
  if (n === null) errors[key] = `${label} must be an amount such as 12000 or 12k.`;
  return n ?? 0;
}

function optionalDay(text: string, errors: Record<string, string>, key: string): string | undefined {
  const t = text.trim();
  if (t === '') return undefined;
  if (!isIsoDay(t)) errors[key] = 'Use a real date.';
  return t;
}

function wholeScore(text: string, errors: Record<string, string>, key: string): number | undefined {
  const t = text.trim();
  if (t === '') return undefined;
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0 || n > 100) {
    errors[key] = 'Score is a number from 0 to 100.';
    return undefined;
  }
  return Math.round(n);
}

export interface DealEditInput {
  title: string;
  value: string;
  mrr: string;
  expectedClose: string;
  score: string;
  summary: string;
}

export function parseDealEdit(input: DealEditInput): FormResult<DealPatch, keyof DealEditInput> {
  const errors: Record<string, string> = {};
  if (input.title.trim() === '') errors.title = 'Give the deal a title.';
  const value = money(input.value, errors, 'value', 'Value');
  const mrr = money(input.mrr, errors, 'mrr', 'Monthly value');
  const expectedClose = optionalDay(input.expectedClose, errors, 'expectedClose');
  const score = wholeScore(input.score, errors, 'score');
  if (Object.keys(errors).length > 0) return failed(errors);
  return {
    ok: true,
    value: {
      title: input.title.trim(),
      value,
      mrr,
      expectedClose: expectedClose ?? null,
      ...(score !== undefined ? { score } : {}),
      summary: input.summary,
    },
  };
}

export interface NewDealInput {
  title: string;
  /** Empty string means a new account. */
  accountId: string;
  accountName: string;
  industry: string;
  location: string;
  /** Empty string means a new contact (for a new account this is always the case). */
  contactId: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  value: string;
  mrr: string;
  source: string;
  track: string;
  stage: string;
  expectedClose: string;
  summary: string;
}

export type NewDealField = keyof NewDealInput;

export interface NewDealContext {
  crm: CrmConfig;
  state: CrmState;
  newId: () => string;
}

/** Builds a `deal/create` action with a caller-chosen id so the console can open the deal it just made. */
export function parseNewDeal(input: NewDealInput, ctx: NewDealContext): FormResult<{ action: Extract<CrmAction, { type: 'deal/create' }>; dealId: string }, NewDealField> {
  const errors: Partial<Record<NewDealField, string>> = {};
  const e = errors as Record<string, string>;
  if (input.title.trim() === '') e.title = 'Give the deal a title.';

  const existingAccount = input.accountId !== '';
  if (existingAccount && !ctx.state.accounts.some((a) => a.id === input.accountId)) e.accountId = 'Choose an account from the list.';
  if (!existingAccount && input.accountName.trim() === '') e.accountName = 'Name the account.';

  const existingContact = existingAccount && input.contactId !== '';
  if (existingContact && !ctx.state.contacts.some((c) => c.id === input.contactId && c.accountId === input.accountId)) {
    e.contactId = 'Choose a contact at this account.';
  }
  if (!existingContact) {
    if (input.contactName.trim() === '') e.contactName = 'Name the contact.';
    if (!isEmail(input.contactEmail)) e.contactEmail = 'Enter an email address such as name@company.com.';
  }

  const stage = stageOf(ctx.crm, input.stage);
  if (!stage || stage.kind !== 'open') e.stage = 'Choose an open stage.';
  if (!ctx.crm.sources.some((s) => s.id === input.source)) e.source = 'Choose a source.';
  if (input.track.trim() === '') e.track = 'Choose a track.';

  const value = money(input.value, e, 'value', 'Value');
  const mrr = money(input.mrr, e, 'mrr', 'Monthly value');
  const expectedClose = optionalDay(input.expectedClose, e, 'expectedClose');
  if (Object.keys(errors).length > 0) return failed(errors);

  const dealId = ctx.newId();
  const phone = input.contactPhone.trim();
  const action: Extract<CrmAction, { type: 'deal/create' }> = {
    type: 'deal/create',
    ...(existingAccount
      ? { accountId: input.accountId }
      : { account: { name: input.accountName.trim(), industry: input.industry.trim(), location: input.location.trim() } }),
    ...(existingContact
      ? { contactId: input.contactId }
      : { contact: { name: input.contactName.trim(), email: input.contactEmail.trim(), ...(phone ? { phone } : {}) } }),
    deal: {
      id: dealId,
      title: input.title.trim(),
      stage: stage!.id,
      value,
      mrr,
      source: input.source,
      track: input.track,
      summary: input.summary,
      ...(expectedClose ? { expectedClose } : {}),
    },
  };
  return { ok: true, value: { action, dealId } };
}

export interface TaskInput {
  title: string;
  due: string;
  priority: TaskPriority;
}

export function parseTask(input: TaskInput, dealId?: string): FormResult<TaskDraft, keyof TaskInput> {
  const errors: Record<string, string> = {};
  if (input.title.trim() === '') errors.title = 'Describe the task.';
  if (!isIsoDay(input.due.trim())) errors.due = 'Choose a due date.';
  if (Object.keys(errors).length > 0) return failed(errors);
  return { ok: true, value: { title: input.title.trim(), due: input.due.trim(), priority: input.priority, ...(dealId !== undefined ? { dealId } : {}) } };
}

export interface AccountEditInput {
  name: string;
  industry: string;
  size: string;
  location: string;
}

export function parseAccountEdit(input: AccountEditInput): FormResult<AccountPatch, keyof AccountEditInput> {
  if (input.name.trim() === '') return failed({ name: 'The account needs a name.' });
  return { ok: true, value: { name: input.name, industry: input.industry, size: input.size, location: input.location } };
}

export interface ContactEditInput {
  name: string;
  title: string;
  email: string;
  phone: string;
}

export function parseContactEdit(input: ContactEditInput): FormResult<ContactPatch, keyof ContactEditInput> {
  const errors: Record<string, string> = {};
  if (input.name.trim() === '') errors.name = 'The contact needs a name.';
  if (!isEmail(input.email)) errors.email = 'Enter an email address such as name@company.com.';
  if (Object.keys(errors).length > 0) return failed(errors);
  return { ok: true, value: { name: input.name, title: input.title, email: input.email, phone: input.phone.trim() === '' ? null : input.phone } };
}

// ---- Data, files ----

export interface StateCounts {
  deals: number;
  accounts: number;
  contacts: number;
  activities: number;
  tasks: number;
  inbox: number;
}

export function stateCounts(state: CrmState): StateCounts {
  return {
    deals: state.deals.length,
    accounts: state.accounts.length,
    contacts: state.contacts.length,
    activities: state.activities.length,
    tasks: state.tasks.length,
    inbox: state.inbox.length,
  };
}

/** Characters in the stored JSON, which is what localStorage quota is counted in. */
export function storageSize(state: CrmState): number {
  return serialize(state).length;
}

export type ExportKind = 'backup' | 'deals' | 'activities';

export function exportFilename(kind: ExportKind, now: Date): string {
  return `crm-${kind}-${isoDay(now)}.${kind === 'backup' ? 'json' : 'csv'}`;
}

/** A leading byte-order mark makes spreadsheets read the CSV as UTF-8. */
export const csvForDownload = (csv: string): string => `\uFEFF${csv}`;

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

/** A reason to refuse a file before reading it, or null. */
export function checkImportFile(file: { name: string; size: number }): string | null {
  if (file.size === 0) return `${file.name} is empty.`;
  if (file.size > MAX_IMPORT_BYTES) return `${file.name} is ${formatBytes(file.size)}; the limit is ${formatBytes(MAX_IMPORT_BYTES)}.`;
  return null;
}

/** Saves text as a file by way of a temporary link. Browser only. */
export function downloadText(filename: string, text: string, mime: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: `${mime};charset=utf-8` }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Whether this browser lets the page write to localStorage; when it does not, the console keeps data for the tab only. */
export function localStorageAvailable(): boolean {
  try {
    const probe = '__crm_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

// ---- Chart geometry ----

/** The smallest 1, 2, 2.5, 5 times a power of ten that is at least `value` (1 for zero or less). */
export function niceCeil(value: number): number {
  if (!(value > 0) || !Number.isFinite(value)) return 1;
  const exp = Math.floor(Math.log10(value));
  const base = 10 ** exp;
  const frac = value / base;
  const step = [1, 2, 2.5, 5, 10].find((s) => frac <= s + 1e-9) ?? 10;
  return step * base;
}

/** Evenly spaced gridline values from 0 to the nice maximum. */
export function axisTicks(max: number, count = 4): number[] {
  const top = niceCeil(max);
  const n = Math.max(1, Math.floor(count));
  return Array.from({ length: n + 1 }, (_, i) => (top / n) * i);
}

export interface ColumnDatum {
  /** Full height of the bar. */
  outer: number;
  /** Inner, filled part (for example the weighted value inside the unweighted one). */
  inner: number;
}

export interface ColumnBox {
  width: number;
  height: number;
  padLeft: number;
  padRight: number;
  padTop: number;
  padBottom: number;
  gap: number;
  maxBarWidth: number;
}

export interface ColumnBar {
  x: number;
  width: number;
  cx: number;
  outerY: number;
  outerH: number;
  innerY: number;
  innerH: number;
}

export interface ColumnGeometry {
  bars: ColumnBar[];
  max: number;
  ticks: { value: number; y: number }[];
  baseline: number;
}

/** Bars sit on a baseline, scaled to a nice maximum; any non-zero value is at least 2px tall so it never vanishes. */
export function columnChart(data: readonly ColumnDatum[], box: ColumnBox): ColumnGeometry {
  const plotW = Math.max(0, box.width - box.padLeft - box.padRight);
  const plotH = Math.max(0, box.height - box.padTop - box.padBottom);
  const baseline = box.padTop + plotH;
  const max = niceCeil(Math.max(0, ...data.map((d) => Math.max(d.outer, d.inner))));
  const height = (v: number) => (v > 0 ? Math.min(plotH, Math.max(2, (v / max) * plotH)) : 0);
  const slot = data.length ? plotW / data.length : 0;
  const width = Math.max(0, Math.min(box.maxBarWidth, slot - box.gap));

  return {
    max,
    baseline,
    ticks: axisTicks(max).map((value) => ({ value, y: baseline - (value / max) * plotH })),
    bars: data.map((d, i) => {
      const outerH = height(d.outer);
      const innerH = Math.min(outerH, height(d.inner));
      const x = box.padLeft + i * slot + (slot - width) / 2;
      return { x, width, cx: x + width / 2, outerY: baseline - outerH, outerH, innerY: baseline - innerH, innerH };
    }),
  };
}

/** Each value as a percentage of the largest (or of `max`), with a 2% floor so small non-zero values stay visible. */
export function barPercents(values: readonly number[], max?: number): number[] {
  const top = max ?? Math.max(0, ...values);
  if (!(top > 0)) return values.map(() => 0);
  return values.map((v) => (v > 0 ? Math.min(100, Math.max(2, (v / top) * 100)) : 0));
}

/** Widths for a single stacked bar; zero values get no width and an all-zero input gives all zeros. */
export function stackSegments(values: readonly number[], width: number): { x: number; width: number }[] {
  const total = sum(values);
  let x = 0;
  return values.map((v) => {
    const w = total > 0 ? (v / total) * width : 0;
    const seg = { x, width: w };
    x += w;
    return seg;
  });
}

export interface ForecastBucketView {
  key: string;
  label: string;
  count: number;
  value: number;
  weighted: number;
}

/**
 * The forecast as a flat list for the chart and its table: every month, plus the overdue, later and
 * unscheduled buckets only when they hold something. Together they cover every open deal exactly once.
 */
export function forecastBuckets(forecast: Forecast): ForecastBucketView[] {
  const extra = (key: string, label: string, b: { count: number; value: number; weighted: number }) =>
    b.count > 0 ? [{ key, label, count: b.count, value: b.value, weighted: b.weighted }] : [];
  return [
    ...extra('overdue', 'Overdue', forecast.overdue),
    ...forecast.months.map((m, i) => ({
      key: m.month,
      label: monthLabel(m.month, i === 0 || m.month.endsWith('-01')),
      count: m.count,
      value: m.value,
      weighted: m.weighted,
    })),
    ...extra('later', 'Later', forecast.later),
    ...extra('unscheduled', 'No date', forecast.unscheduled),
  ];
}
