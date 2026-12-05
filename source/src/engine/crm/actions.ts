import type { CrmConfig } from '../../content/schema';
import type { Lead } from '../leads/types';
import { isIsoDateTime, isIsoDay, isoDay, shiftDays } from './dates';
import { emptyState, materializeSeed } from './seed';
import { stageOf } from './selectors';
import { ACTIVITY_TYPES, TASK_PRIORITIES } from './types';
import type { Account, Activity, ActivityType, Contact, CrmState, Deal, InboxLead, Task, TaskPriority } from './types';
import { leadProblem, validateState } from './validate';

/**
 * The CRM reducer. Pure: it never mutates its input, takes time and ids from `ctx`, and returns the very
 * same state object when an action changes nothing. An action that references an unknown id, or carries
 * invalid input (blank title, negative value, bad date, a lost stage without a listed reason...), is a no-op.
 * New ids are drawn from `ctx.newId` only once the action is known to be valid, and are made unique within
 * their collection.
 */

export interface CrmContext {
  now: Date;
  newId: () => string;
  crm: CrmConfig;
  /** Maps a package id to its track; used to classify imported leads. Without it, imports default to `build`. */
  trackOfPackage?: (id: string) => string | undefined;
}

export interface NewAccount {
  name: string;
  industry?: string;
  size?: string;
  location?: string;
}

export interface NewContact {
  name: string;
  email: string;
  title?: string;
  phone?: string;
}

/** Fields for a new deal. Omitted fields default: first open stage, value 0, mrr 0, score 0, track `build`, first source. */
export interface DealDraft {
  /** Optional caller-chosen id (so a UI can open the new deal); an id already in use makes the action a no-op. */
  id?: string;
  title: string;
  stage?: string;
  /** Required when `stage` is a lost stage. */
  lostReason?: string;
  value?: number;
  mrr?: number;
  track?: string;
  source?: string;
  score?: number;
  expectedClose?: string;
  summary?: string;
  packageIds?: string[];
  quote?: string;
}

/** `null` clears an optional field. `lostReason` may only be changed while the deal is in a lost stage. */
export interface DealPatch {
  title?: string;
  contactId?: string;
  value?: number;
  mrr?: number;
  track?: string;
  source?: string;
  score?: number;
  expectedClose?: string | null;
  summary?: string;
  packageIds?: string[];
  quote?: string | null;
  lostReason?: string;
}

export interface TaskDraft {
  title: string;
  /** `YYYY-MM-DD`. */
  due: string;
  dealId?: string;
  priority?: TaskPriority;
}

export interface TaskPatch {
  title?: string;
  due?: string;
  priority?: TaskPriority;
  done?: boolean;
  /** `null` detaches the task from its deal. */
  dealId?: string | null;
}

export interface AccountPatch {
  name?: string;
  industry?: string;
  size?: string;
  location?: string;
}

export interface ContactPatch {
  name?: string;
  title?: string;
  email?: string;
  /** `null` or an empty string clears it. */
  phone?: string | null;
}

export type CrmAction =
  | { type: 'deal/create'; deal: DealDraft; accountId?: string; account?: NewAccount; contactId?: string; contact?: NewContact }
  | { type: 'deal/update'; id: string; patch: DealPatch }
  | { type: 'deal/move'; id: string; stage: string; lostReason?: string }
  | { type: 'deal/archive'; id: string; archived?: boolean }
  | { type: 'deal/delete'; id: string }
  | { type: 'activity/add'; dealId: string; kind: ActivityType; text: string; at?: string }
  | { type: 'task/add'; task: TaskDraft }
  | { type: 'task/toggle'; id: string }
  | { type: 'task/update'; id: string; patch: TaskPatch }
  | { type: 'task/delete'; id: string }
  | { type: 'account/update'; id: string; patch: AccountPatch }
  | { type: 'contact/update'; id: string; patch: ContactPatch }
  | { type: 'lead/ingest'; lead: Lead }
  | { type: 'lead/import'; leadId: string }
  | { type: 'lead/dismiss'; leadId: string }
  | { type: 'demo/clear' }
  | { type: 'demo/reset' }
  | { type: 'state/replace'; state: CrmState };

// ---- Helpers ----

const nowIso = (ctx: CrmContext) => ctx.now.toISOString();

const stamp = (state: CrmState, changes: Partial<CrmState>, ctx: CrmContext): CrmState => ({
  ...state,
  ...changes,
  updatedAt: nowIso(ctx),
});

function uniqueId(newId: () => string, taken: (id: string) => boolean): string {
  const base = newId();
  if (!taken(base)) return base;
  for (let n = 2; ; n++) {
    const candidate = `${base}-${n}`;
    if (!taken(candidate)) return candidate;
  }
}

const isMoney = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const clampScore = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(100, Math.max(0, Math.round(v))) : null;
const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);
const loose = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const emailOf = (v: unknown): string | null => {
  const t = text(v);
  return t !== null && /^[^\s@]+@[^\s@]+$/.test(t) ? t : null;
};
const isStrings = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');

const sameValue = (a: unknown, b: unknown): boolean =>
  Object.is(a, b) || (Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => x === b[i]));

/** Applies a cleaned patch (a `null` value deletes the field). Returns `base` itself when nothing changes. */
function applyPatch<T extends object>(base: T, clean: Record<string, unknown>): T {
  let next: Record<string, unknown> | null = null;
  for (const [key, value] of Object.entries(clean)) {
    const current = (base as Record<string, unknown>)[key];
    if (value === null ? current === undefined : sameValue(current, value)) continue;
    next ??= { ...(base as Record<string, unknown>) };
    if (value === null) delete next[key];
    else next[key] = value;
  }
  return (next ?? base) as T;
}

function omit<T extends object, K extends keyof T>(obj: T, ...keys: K[]): Omit<T, K> {
  const copy = { ...obj } as Partial<T>;
  for (const k of keys) delete copy[k];
  return copy as Omit<T, K>;
}

const swap = <T extends { id: string }>(list: readonly T[], item: T): T[] => list.map((x) => (x.id === item.id ? item : x));

// ---- Deals ----

function createDeal(state: CrmState, a: Extract<CrmAction, { type: 'deal/create' }>, ctx: CrmContext): CrmState {
  const { crm } = ctx;
  const d = a.deal;
  if (!d) return state;

  const title = text(d.title);
  const stage = d.stage === undefined ? crm.stages.find((s) => s.kind === 'open') : stageOf(crm, d.stage);
  const value = d.value ?? 0;
  const mrr = d.mrr ?? 0;
  const score = clampScore(d.score ?? 0);
  const track = d.track === undefined ? 'build' : text(d.track);
  const source = d.source === undefined ? (crm.sources[0]?.id ?? 'manual') : text(d.source);
  const packageIds = d.packageIds ?? [];
  if (!title || !stage || !isMoney(value) || !isMoney(mrr) || score === null || !track || !source || !isStrings(packageIds)) return state;
  if (d.expectedClose !== undefined && !isIsoDay(d.expectedClose)) return state;
  if (d.summary !== undefined && typeof d.summary !== 'string') return state;
  if (d.quote !== undefined && !text(d.quote)) return state;
  if (stage.kind === 'lost' && !(d.lostReason && crm.lostReasons.includes(d.lostReason))) return state;
  const wantedId = d.id === undefined ? undefined : text(d.id);
  if (d.id !== undefined && (!wantedId || state.deals.some((x) => x.id === wantedId))) return state;

  let account: Account | undefined = a.accountId === undefined ? undefined : state.accounts.find((x) => x.id === a.accountId);
  let newAccount: NewAccount | null = null;
  if (a.accountId !== undefined) {
    if (!account) return state;
  } else if (a.account && text(a.account.name)) {
    newAccount = a.account;
  } else {
    return state;
  }

  let contact: Contact | undefined = a.contactId === undefined ? undefined : state.contacts.find((x) => x.id === a.contactId);
  let newContact: NewContact | null = null;
  if (a.contactId !== undefined) {
    if (!contact || !account || contact.accountId !== account.id) return state;
  } else if (a.contact && text(a.contact.name) && emailOf(a.contact.email)) {
    newContact = a.contact;
  } else {
    return state;
  }

  const stamped = nowIso(ctx);
  let accounts = state.accounts;
  let contacts = state.contacts;
  if (newAccount) {
    account = {
      id: uniqueId(ctx.newId, (id) => accounts.some((x) => x.id === id)),
      name: text(newAccount.name)!,
      industry: loose(newAccount.industry),
      size: loose(newAccount.size),
      location: loose(newAccount.location),
      createdAt: stamped,
    };
    accounts = [...accounts, account];
  }
  if (newContact) {
    const phone = text(newContact.phone);
    contact = {
      id: uniqueId(ctx.newId, (id) => contacts.some((x) => x.id === id)),
      accountId: account!.id,
      name: text(newContact.name)!,
      title: loose(newContact.title),
      email: emailOf(newContact.email)!,
      ...(phone ? { phone } : {}),
      createdAt: stamped,
    };
    contacts = [...contacts, contact];
  }

  const deal: Deal = {
    id: wantedId ?? uniqueId(ctx.newId, (id) => state.deals.some((x) => x.id === id)),
    accountId: account!.id,
    contactId: contact!.id,
    title,
    stage: stage.id,
    value,
    mrr,
    track,
    source,
    score,
    createdAt: stamped,
    touchedAt: stamped,
    ...(d.expectedClose !== undefined ? { expectedClose: d.expectedClose } : {}),
    ...(stage.kind !== 'open' ? { closedAt: stamped } : {}),
    ...(stage.kind === 'lost' ? { lostReason: d.lostReason } : {}),
    summary: loose(d.summary),
    packageIds: [...packageIds],
    ...(d.quote !== undefined ? { quote: d.quote.trim() } : {}),
  };
  return stamp(state, { accounts, contacts, deals: [...state.deals, deal] }, ctx);
}

function cleanDealPatch(p: DealPatch, deal: Deal, state: CrmState, crm: CrmConfig): Record<string, unknown> | null {
  const out: Record<string, unknown> = {};
  if (p.title !== undefined) {
    const t = text(p.title);
    if (!t) return null;
    out.title = t;
  }
  if (p.contactId !== undefined) {
    const c = state.contacts.find((x) => x.id === p.contactId);
    if (!c || c.accountId !== deal.accountId) return null;
    out.contactId = c.id;
  }
  for (const key of ['value', 'mrr'] as const) {
    if (p[key] === undefined) continue;
    if (!isMoney(p[key])) return null;
    out[key] = p[key];
  }
  for (const key of ['track', 'source'] as const) {
    if (p[key] === undefined) continue;
    const t = text(p[key]);
    if (!t) return null;
    out[key] = t;
  }
  if (p.score !== undefined) {
    const s = clampScore(p.score);
    if (s === null) return null;
    out.score = s;
  }
  if (p.expectedClose !== undefined) {
    if (p.expectedClose !== null && !isIsoDay(p.expectedClose)) return null;
    out.expectedClose = p.expectedClose;
  }
  if (p.summary !== undefined) {
    if (typeof p.summary !== 'string') return null;
    out.summary = p.summary.trim();
  }
  if (p.packageIds !== undefined) {
    if (!isStrings(p.packageIds)) return null;
    out.packageIds = [...p.packageIds];
  }
  if (p.quote !== undefined) {
    const q = p.quote === null ? null : text(p.quote);
    if (p.quote !== null && !q) return null;
    out.quote = q;
  }
  if (p.lostReason !== undefined) {
    if (stageOf(crm, deal.stage)?.kind !== 'lost' || !crm.lostReasons.includes(p.lostReason)) return null;
    out.lostReason = p.lostReason;
  }
  return out;
}

function updateDeal(state: CrmState, a: Extract<CrmAction, { type: 'deal/update' }>, ctx: CrmContext): CrmState {
  const deal = state.deals.find((d) => d.id === a.id);
  if (!deal || !a.patch) return state;
  const clean = cleanDealPatch(a.patch, deal, state, ctx.crm);
  if (!clean) return state;
  const next = applyPatch(deal, clean);
  return next === deal ? state : stamp(state, { deals: swap(state.deals, next) }, ctx);
}

function moveDeal(state: CrmState, a: Extract<CrmAction, { type: 'deal/move' }>, ctx: CrmContext): CrmState {
  const deal = state.deals.find((d) => d.id === a.id);
  const to = stageOf(ctx.crm, a.stage);
  if (!deal || !to || deal.stage === to.id) return state;
  if (to.kind === 'lost' && !(a.lostReason && ctx.crm.lostReasons.includes(a.lostReason))) return state;

  const stamped = nowIso(ctx);
  const from = stageOf(ctx.crm, deal.stage);
  const moved: Deal = {
    ...omit(deal, 'closedAt', 'lostReason'),
    stage: to.id,
    touchedAt: stamped,
    ...(to.kind !== 'open' ? { closedAt: stamped } : {}),
    ...(to.kind === 'lost' ? { lostReason: a.lostReason } : {}),
  };
  const activity: Activity = {
    id: uniqueId(ctx.newId, (id) => state.activities.some((x) => x.id === id)),
    dealId: deal.id,
    type: 'system',
    at: stamped,
    text: `Moved from ${from?.label ?? deal.stage} to ${to.label}`,
  };
  return stamp(state, { deals: swap(state.deals, moved), activities: [...state.activities, activity] }, ctx);
}

function archiveDeal(state: CrmState, a: Extract<CrmAction, { type: 'deal/archive' }>, ctx: CrmContext): CrmState {
  const deal = state.deals.find((d) => d.id === a.id);
  if (!deal) return state;
  const archive = a.archived ?? true;
  if (archive === (deal.archived === true)) return state;
  const next: Deal = archive ? { ...deal, archived: true } : omit(deal, 'archived');
  return stamp(state, { deals: swap(state.deals, next) }, ctx);
}

function deleteDeal(state: CrmState, a: Extract<CrmAction, { type: 'deal/delete' }>, ctx: CrmContext): CrmState {
  if (!state.deals.some((d) => d.id === a.id)) return state;
  return stamp(
    state,
    {
      deals: state.deals.filter((d) => d.id !== a.id),
      activities: state.activities.filter((x) => x.dealId !== a.id),
      tasks: state.tasks.filter((t) => t.dealId !== a.id),
      // The lead stays marked imported; only the dead link goes.
      inbox: state.inbox.map((i) => (i.dealId === a.id ? omit(i, 'dealId') : i)),
    },
    ctx,
  );
}

// ---- Activities and tasks ----

function addActivity(state: CrmState, a: Extract<CrmAction, { type: 'activity/add' }>, ctx: CrmContext): CrmState {
  const deal = state.deals.find((d) => d.id === a.dealId);
  const body = text(a.text);
  const at = a.at === undefined ? nowIso(ctx) : a.at;
  if (!deal || !body || !ACTIVITY_TYPES.includes(a.kind) || !isIsoDateTime(at)) return state;

  const activity: Activity = {
    id: uniqueId(ctx.newId, (id) => state.activities.some((x) => x.id === id)),
    dealId: deal.id,
    type: a.kind,
    at,
    text: body,
  };
  // Logging real contact counts as a touch, but backdating an entry never moves the touch backwards.
  const touches = a.kind !== 'system' && Date.parse(at) > Date.parse(deal.touchedAt);
  return stamp(
    state,
    {
      activities: [...state.activities, activity],
      ...(touches ? { deals: swap(state.deals, { ...deal, touchedAt: at }) } : {}),
    },
    ctx,
  );
}

function addTask(state: CrmState, a: Extract<CrmAction, { type: 'task/add' }>, ctx: CrmContext): CrmState {
  const t = a.task;
  if (!t) return state;
  const title = text(t.title);
  const priority = t.priority ?? 'normal';
  if (!title || !isIsoDay(t.due) || !TASK_PRIORITIES.includes(priority)) return state;
  if (t.dealId !== undefined && !state.deals.some((d) => d.id === t.dealId)) return state;
  const task: Task = {
    id: uniqueId(ctx.newId, (id) => state.tasks.some((x) => x.id === id)),
    ...(t.dealId !== undefined ? { dealId: t.dealId } : {}),
    title,
    due: t.due,
    done: false,
    priority,
  };
  return stamp(state, { tasks: [...state.tasks, task] }, ctx);
}

function updateTask(state: CrmState, a: Extract<CrmAction, { type: 'task/update' }>, ctx: CrmContext): CrmState {
  const task = state.tasks.find((t) => t.id === a.id);
  const p = a.patch;
  if (!task || !p) return state;
  const clean: Record<string, unknown> = {};
  if (p.title !== undefined) {
    const t = text(p.title);
    if (!t) return state;
    clean.title = t;
  }
  if (p.due !== undefined) {
    if (!isIsoDay(p.due)) return state;
    clean.due = p.due;
  }
  if (p.priority !== undefined) {
    if (!TASK_PRIORITIES.includes(p.priority)) return state;
    clean.priority = p.priority;
  }
  if (p.done !== undefined) {
    if (typeof p.done !== 'boolean') return state;
    clean.done = p.done;
  }
  if (p.dealId !== undefined) {
    if (p.dealId !== null && !state.deals.some((d) => d.id === p.dealId)) return state;
    clean.dealId = p.dealId;
  }
  const next = applyPatch(task, clean);
  return next === task ? state : stamp(state, { tasks: swap(state.tasks, next) }, ctx);
}

function toggleTask(state: CrmState, id: string, ctx: CrmContext): CrmState {
  const task = state.tasks.find((t) => t.id === id);
  return task ? stamp(state, { tasks: swap(state.tasks, { ...task, done: !task.done }) }, ctx) : state;
}

// ---- Accounts and contacts ----

function updateAccount(state: CrmState, a: Extract<CrmAction, { type: 'account/update' }>, ctx: CrmContext): CrmState {
  const account = state.accounts.find((x) => x.id === a.id);
  const p = a.patch;
  if (!account || !p) return state;
  const clean: Record<string, unknown> = {};
  if (p.name !== undefined) {
    const n = text(p.name);
    if (!n) return state;
    clean.name = n;
  }
  for (const key of ['industry', 'size', 'location'] as const) {
    const v = p[key];
    if (v === undefined) continue;
    if (typeof v !== 'string') return state;
    clean[key] = v.trim();
  }
  const next = applyPatch(account, clean);
  return next === account ? state : stamp(state, { accounts: swap(state.accounts, next) }, ctx);
}

function updateContact(state: CrmState, a: Extract<CrmAction, { type: 'contact/update' }>, ctx: CrmContext): CrmState {
  const contact = state.contacts.find((x) => x.id === a.id);
  const p = a.patch;
  if (!contact || !p) return state;
  const clean: Record<string, unknown> = {};
  if (p.name !== undefined) {
    const n = text(p.name);
    if (!n) return state;
    clean.name = n;
  }
  if (p.title !== undefined) {
    if (typeof p.title !== 'string') return state;
    clean.title = p.title.trim();
  }
  if (p.email !== undefined) {
    const e = emailOf(p.email);
    if (!e) return state;
    clean.email = e;
  }
  if (p.phone !== undefined) {
    if (p.phone !== null && typeof p.phone !== 'string') return state;
    clean.phone = p.phone === null ? null : text(p.phone);
  }
  const next = applyPatch(contact, clean);
  return next === contact ? state : stamp(state, { contacts: swap(state.contacts, next) }, ctx);
}

// ---- Lead inbox ----

function ingestLead(state: CrmState, lead: Lead, ctx: CrmContext): CrmState {
  if (leadProblem(lead) !== null || state.inbox.some((i) => i.lead.id === lead.id)) return state;
  const entry: InboxLead = { lead, receivedAt: nowIso(ctx), status: 'new' };
  return stamp(state, { inbox: [...state.inbox, entry] }, ctx);
}

/**
 * Converts an inbox lead into a deal in the first open stage. A lead from a known contact (same email) or a
 * known company (same name, any case) attaches to that account instead of creating a duplicate.
 */
function importLead(state: CrmState, leadId: string, ctx: CrmContext): CrmState {
  const { crm } = ctx;
  const entry = state.inbox.find((i) => i.lead.id === leadId);
  const firstOpen = crm.stages.find((s) => s.kind === 'open');
  if (!entry || entry.status === 'imported' || !firstOpen) return state;

  const lead = entry.lead;
  const stamped = nowIso(ctx);
  const email = lead.email.trim();
  const personName = lead.name.trim();
  const companyName = lead.company?.trim() || personName;

  let accounts = state.accounts;
  let contacts = state.contacts;
  const known = contacts.find((c) => c.email.toLowerCase() === email.toLowerCase());
  let account: Account | undefined = known && accounts.find((x) => x.id === known.accountId);
  let contact: Contact | undefined = account ? known : undefined;

  account ??= accounts.find((x) => x.name.trim().toLowerCase() === companyName.toLowerCase());
  if (!account) {
    account = {
      id: uniqueId(ctx.newId, (id) => accounts.some((x) => x.id === id)),
      name: companyName,
      industry: '',
      size: '',
      location: '',
      createdAt: stamped,
    };
    accounts = [...accounts, account];
  }
  if (!contact) {
    const phone = lead.phone?.trim();
    contact = {
      id: uniqueId(ctx.newId, (id) => contacts.some((x) => x.id === id)),
      accountId: account.id,
      name: personName,
      title: '',
      email,
      ...(phone ? { phone } : {}),
      createdAt: stamped,
    };
    contacts = [...contacts, contact];
  }

  const track = lead.interest.map((id) => ctx.trackOfPackage?.(id)).find((t): t is string => Boolean(t));
  const message = lead.message.trim();
  const sourceLabel = crm.sources.find((s) => s.id === lead.source)?.label ?? lead.source;
  const estimate = lead.estimate;

  const deal: Deal = {
    id: uniqueId(ctx.newId, (id) => state.deals.some((x) => x.id === id)),
    accountId: account.id,
    contactId: contact.id,
    title: `${account.name} enquiry`,
    stage: firstOpen.id,
    value: estimate && isMoney(estimate.expected) ? estimate.expected : 0,
    mrr: estimate && isMoney(estimate.mrr) ? estimate.mrr : 0,
    track: track ?? 'build',
    source: lead.source,
    score: clampScore(lead.score) ?? 0,
    // The enquiry's own timestamp, unless the visitor's clock put it in the future.
    createdAt: Date.parse(lead.createdAt) <= ctx.now.getTime() ? lead.createdAt : stamped,
    touchedAt: stamped,
    summary: message || `Enquiry from ${personName}`,
    packageIds: [...lead.interest],
    ...(lead.quote ? { quote: lead.quote } : {}),
  };
  const activity: Activity = {
    id: uniqueId(ctx.newId, (id) => state.activities.some((x) => x.id === id)),
    dealId: deal.id,
    type: 'system',
    at: stamped,
    text: `Imported from the inbox (${sourceLabel}, score ${lead.score}).${message ? ` ${message}` : ''}`,
  };
  const task: Task = {
    id: uniqueId(ctx.newId, (id) => state.tasks.some((x) => x.id === id)),
    dealId: deal.id,
    title: `Reply to ${personName}`,
    due: isoDay(shiftDays(ctx.now, 1)),
    done: false,
    priority: lead.band === 'hot' ? 'high' : 'normal',
  };

  return stamp(
    state,
    {
      accounts,
      contacts,
      deals: [...state.deals, deal],
      activities: [...state.activities, activity],
      tasks: [...state.tasks, task],
      inbox: state.inbox.map((i) => (i === entry ? { ...i, status: 'imported' as const, dealId: deal.id } : i)),
    },
    ctx,
  );
}

function dismissLead(state: CrmState, leadId: string, ctx: CrmContext): CrmState {
  const entry = state.inbox.find((i) => i.lead.id === leadId);
  if (!entry || entry.status !== 'new') return state;
  return stamp(state, { inbox: state.inbox.map((i) => (i === entry ? { ...i, status: 'dismissed' as const } : i)) }, ctx);
}

// ---- Demo data and replacement ----

/** Inbox leads survive a demo clear or reset (they are real); imported ones go, since their deals do. */
const keptInbox = (state: CrmState): InboxLead[] => state.inbox.filter((i) => i.status !== 'imported');

function clearDemo(state: CrmState, ctx: CrmContext): CrmState {
  const inbox = keptInbox(state);
  const alreadyEmpty =
    !state.demo &&
    !state.accounts.length && !state.contacts.length && !state.deals.length &&
    !state.activities.length && !state.tasks.length &&
    inbox.length === state.inbox.length;
  return alreadyEmpty ? state : { ...emptyState(ctx.now), inbox };
}

export function reduce(state: CrmState, action: CrmAction, ctx: CrmContext): CrmState {
  switch (action.type) {
    case 'deal/create': return createDeal(state, action, ctx);
    case 'deal/update': return updateDeal(state, action, ctx);
    case 'deal/move': return moveDeal(state, action, ctx);
    case 'deal/archive': return archiveDeal(state, action, ctx);
    case 'deal/delete': return deleteDeal(state, action, ctx);
    case 'activity/add': return addActivity(state, action, ctx);
    case 'task/add': return addTask(state, action, ctx);
    case 'task/toggle': return toggleTask(state, action.id, ctx);
    case 'task/update': return updateTask(state, action, ctx);
    case 'task/delete':
      return state.tasks.some((t) => t.id === action.id)
        ? stamp(state, { tasks: state.tasks.filter((t) => t.id !== action.id) }, ctx)
        : state;
    case 'account/update': return updateAccount(state, action, ctx);
    case 'contact/update': return updateContact(state, action, ctx);
    case 'lead/ingest': return ingestLead(state, action.lead, ctx);
    case 'lead/import': return importLead(state, action.leadId, ctx);
    case 'lead/dismiss': return dismissLead(state, action.leadId, ctx);
    case 'demo/clear': return clearDemo(state, ctx);
    case 'demo/reset': return { ...materializeSeed(ctx.crm, ctx.now), inbox: keptInbox(state) };
    case 'state/replace': {
      const checked = validateState(action.state, ctx.crm);
      return checked.ok ? checked.state : state;
    }
    default: return state;
  }
}
