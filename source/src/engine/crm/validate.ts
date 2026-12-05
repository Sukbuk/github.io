import type { CrmConfig } from '../../content/schema';
import { isIsoDateTime, isIsoDay } from './dates';
import { ACTIVITY_TYPES, INBOX_STATUSES, TASK_PRIORITIES } from './types';
import type { CrmState } from './types';

/** Hand-written structural validation (no schema library in the browser). Messages name the exact path. */

export type StateResult = { ok: true; state: CrmState } | { ok: false; error: string };

type Check = (value: unknown) => string | null;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function show(v: unknown): string {
  if (v === undefined) return 'nothing';
  let text: string;
  try {
    text = JSON.stringify(v) ?? String(v);
  } catch {
    text = String(v);
  }
  return text.length > 40 ? `${text.slice(0, 37)}...` : text;
}

const bad = (rule: string, v: unknown) => `${rule} (got ${show(v)})`;

const str: Check = (v) => (typeof v === 'string' ? null : bad('must be a string', v));
const nonEmpty: Check = (v) => (typeof v === 'string' && v.trim() !== '' ? null : bad('must be a non-empty string', v));
const bool: Check = (v) => (typeof v === 'boolean' ? null : bad('must be true or false', v));
const money: Check = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? null : bad('must be a finite number >= 0', v));
const finite: Check = (v) => (typeof v === 'number' && Number.isFinite(v) ? null : bad('must be a finite number', v));
const score: Check = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100 ? null : bad('must be a number from 0 to 100', v));
const dateTime: Check = (v) => (isIsoDateTime(v) ? null : bad('must be an ISO date-time such as 2027-01-15T12:00:00Z', v));
const day: Check = (v) => (isIsoDay(v) ? null : bad('must be a date in YYYY-MM-DD form', v));
const strings: Check = (v) => (Array.isArray(v) && v.every((x) => typeof x === 'string') ? null : bad('must be an array of strings', v));
const stringMap: Check = (v) =>
  isObject(v) && Object.values(v).every((x) => typeof x === 'string') ? null : bad('must be an object of strings', v);
const oneOf =
  (allowed: readonly string[]): Check =>
  (v) =>
    typeof v === 'string' && allowed.includes(v) ? null : bad(`must be one of ${allowed.join(', ')}`, v);
const optional =
  (check: Check): Check =>
  (v) =>
    v === undefined ? null : check(v);

function fields(value: unknown, path: string, spec: Record<string, Check>): string | null {
  if (!isObject(value)) return `${path} must be an object (got ${show(value)})`;
  for (const [key, check] of Object.entries(spec)) {
    const problem = check(value[key]);
    if (problem) return problem.startsWith('.') ? `${path}.${key}${problem}` : `${path}.${key} ${problem}`;
  }
  return null;
}

// A nested problem starts with ".", so `fields` can join it onto the parent path without a space.
const objectOf =
  (spec: Record<string, Check>): Check =>
  (v) =>
    isObject(v) ? fields(v, '', spec) : bad('must be an object', v);

const estimateSpec = { expected: finite, low: finite, high: finite, mrr: finite };
const leadSpec: Record<string, Check> = {
  id: nonEmpty,
  name: nonEmpty,
  email: nonEmpty,
  phone: optional(str),
  company: optional(str),
  message: str,
  interest: strings,
  fields: stringMap,
  quote: optional(str),
  estimate: optional(objectOf(estimateSpec)),
  signals: strings,
  page: str,
  createdAt: dateTime,
  source: nonEmpty,
  score,
  band: oneOf(['hot', 'warm', 'cold']),
  reasons: (v) =>
    Array.isArray(v) && v.every((r) => fields(r, 'reason', { id: str, label: str, points: finite }) === null)
      ? null
      : bad('must be an array of { id, label, points }', v),
};

/** Null when `value` has the shape of a scored `Lead`, otherwise the first problem. */
export function leadProblem(value: unknown): string | null {
  return fields(value, 'lead', leadSpec);
}

const accountSpec: Record<string, Check> = {
  id: nonEmpty, name: nonEmpty, industry: str, size: str, location: str, createdAt: dateTime,
};
const contactSpec: Record<string, Check> = {
  id: nonEmpty, accountId: nonEmpty, name: nonEmpty, title: str, email: nonEmpty, phone: optional(str), createdAt: dateTime,
};
const dealSpec: Record<string, Check> = {
  id: nonEmpty,
  accountId: nonEmpty,
  contactId: nonEmpty,
  title: nonEmpty,
  stage: nonEmpty,
  value: money,
  mrr: money,
  track: nonEmpty,
  source: nonEmpty,
  score,
  createdAt: dateTime,
  touchedAt: dateTime,
  expectedClose: optional(day),
  closedAt: optional(dateTime),
  lostReason: optional(str),
  summary: str,
  packageIds: strings,
  quote: optional(str),
  archived: optional(bool),
};
const activitySpec: Record<string, Check> = {
  id: nonEmpty, dealId: nonEmpty, type: oneOf(ACTIVITY_TYPES), at: dateTime, text: str,
};
const taskSpec: Record<string, Check> = {
  id: nonEmpty, dealId: optional(nonEmpty), title: nonEmpty, due: day, done: bool, priority: oneOf(TASK_PRIORITIES),
};
const inboxSpec: Record<string, Check> = {
  receivedAt: dateTime, status: oneOf(INBOX_STATUSES), dealId: optional(nonEmpty),
};

function rows(value: Record<string, unknown>, key: string, spec: Record<string, Check>): string | null {
  const list = value[key];
  if (!Array.isArray(list)) return `${key} must be an array (got ${show(list)})`;
  for (let i = 0; i < list.length; i++) {
    const problem = fields(list[i], `${key}[${i}]`, spec);
    if (problem) return problem;
  }
  return null;
}

function duplicate(list: readonly { id: string }[], key: string): string | null {
  const seen = new Map<string, number>();
  for (let i = 0; i < list.length; i++) {
    const first = seen.get(list[i].id);
    if (first !== undefined) return `${key}[${i}].id ${show(list[i].id)} duplicates ${key}[${first}].id`;
    seen.set(list[i].id, i);
  }
  return null;
}

function problemWith(value: unknown, crm?: CrmConfig): string | null {
  if (!isObject(value)) return `The state must be an object (got ${show(value)})`;
  if (value.version !== 1) return `Unsupported state version ${show(value.version)}; this app reads version 1`;

  const shape =
    fields(value, 'state', { demo: bool, updatedAt: dateTime }) ??
    rows(value, 'accounts', accountSpec) ??
    rows(value, 'contacts', contactSpec) ??
    rows(value, 'deals', dealSpec) ??
    rows(value, 'activities', activitySpec) ??
    rows(value, 'tasks', taskSpec) ??
    rows(value, 'inbox', inboxSpec);
  if (shape) return shape;

  const s = value as unknown as CrmState;
  for (let i = 0; i < s.inbox.length; i++) {
    const problem = fields(s.inbox[i].lead, `inbox[${i}].lead`, leadSpec);
    if (problem) return problem;
  }

  const dup =
    duplicate(s.accounts, 'accounts') ?? duplicate(s.contacts, 'contacts') ?? duplicate(s.deals, 'deals') ??
    duplicate(s.activities, 'activities') ?? duplicate(s.tasks, 'tasks');
  if (dup) return dup;

  const accounts = new Set(s.accounts.map((a) => a.id));
  const contactAccount = new Map(s.contacts.map((c) => [c.id, c.accountId]));
  const deals = new Set(s.deals.map((d) => d.id));
  const stages = crm ? new Set(crm.stages.map((st) => st.id)) : null;

  for (let i = 0; i < s.contacts.length; i++) {
    if (!accounts.has(s.contacts[i].accountId)) {
      return `contacts[${i}].accountId ${show(s.contacts[i].accountId)} does not match any account`;
    }
  }
  for (let i = 0; i < s.deals.length; i++) {
    const d = s.deals[i];
    if (!accounts.has(d.accountId)) return `deals[${i}].accountId ${show(d.accountId)} does not match any account`;
    if (!contactAccount.has(d.contactId)) return `deals[${i}].contactId ${show(d.contactId)} does not match any contact`;
    if (contactAccount.get(d.contactId) !== d.accountId) {
      return `deals[${i}].contactId ${show(d.contactId)} belongs to a different account than deals[${i}].accountId`;
    }
    if (stages && !stages.has(d.stage)) return `deals[${i}].stage ${show(d.stage)} is not a stage in the pipeline configuration`;
  }
  for (let i = 0; i < s.activities.length; i++) {
    if (!deals.has(s.activities[i].dealId)) return `activities[${i}].dealId ${show(s.activities[i].dealId)} does not match any deal`;
  }
  for (let i = 0; i < s.tasks.length; i++) {
    const id = s.tasks[i].dealId;
    if (id !== undefined && !deals.has(id)) return `tasks[${i}].dealId ${show(id)} does not match any deal`;
  }
  const leadIds = new Map<string, number>();
  for (let i = 0; i < s.inbox.length; i++) {
    const entry = s.inbox[i];
    const first = leadIds.get(entry.lead.id);
    if (first !== undefined) return `inbox[${i}].lead.id ${show(entry.lead.id)} duplicates inbox[${first}].lead.id`;
    leadIds.set(entry.lead.id, i);
    if (entry.dealId !== undefined && !deals.has(entry.dealId)) {
      return `inbox[${i}].dealId ${show(entry.dealId)} does not match any deal`;
    }
  }
  return null;
}

/** Validates a parsed value as a `CrmState`; with `crm`, stage ids are checked against the pipeline too. */
export function validateState(value: unknown, crm?: CrmConfig): StateResult {
  const error = problemWith(value, crm);
  return error ? { ok: false, error } : { ok: true, state: value as CrmState };
}
