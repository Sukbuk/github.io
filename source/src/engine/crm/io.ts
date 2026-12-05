import type { CrmConfig } from '../../content/schema';
import { validateState } from './validate';
import type { StateResult } from './validate';
import type { CrmState, Deal } from './types';

const EXPORT_KIND = 'crm-export';

export type ImportResult = StateResult;

/** Pretty-printed JSON envelope (`kind` and `version` first) so a file can be recognised and migrated later. */
export function exportJson(state: CrmState): string {
  return JSON.stringify({ kind: EXPORT_KIND, version: state.version, state }, null, 2);
}

/**
 * Parses and validates an export. Nothing is dropped or repaired: the first problem is reported with its
 * exact path, e.g. `deals[3].accountId "x" does not match any account`. Pass `crm` to also check stage ids.
 */
export function importJson(text: string, crm?: CrmConfig): ImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (e) {
    return { ok: false, error: `Not valid JSON: ${e instanceof Error ? e.message : String(e)}` };
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, error: 'Not a CRM export: expected a JSON object' };
  }
  const envelope = parsed as Record<string, unknown>;
  if (envelope.kind !== EXPORT_KIND) {
    return { ok: false, error: `Not a CRM export: expected kind "${EXPORT_KIND}"` };
  }
  if (envelope.version !== 1) {
    return { ok: false, error: `Unsupported export version ${JSON.stringify(envelope.version) ?? 'nothing'}; this app reads version 1` };
  }
  if (!('state' in envelope)) return { ok: false, error: 'The export has no "state"' };
  return validateState(envelope.state, crm);
}

// ---- CSV ----

/** RFC 4180 quoting, plus a guard against spreadsheet formula injection: a leading = + - @ (or tab/CR) gets an apostrophe. */
function cell(value: string | number | undefined): string {
  if (value === undefined) return '';
  let s = String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const toCsv = (header: readonly string[], rows: readonly (string | number | undefined)[][]): string =>
  [header.map(cell), ...rows.map((r) => r.map(cell))].map((r) => r.join(',')).join('\r\n');

const DEAL_COLUMNS = [
  'id', 'title', 'account', 'contact', 'email', 'stage', 'value', 'mrr', 'score', 'source', 'track',
  'created', 'touched', 'expected_close', 'closed', 'lost_reason',
] as const;

/** One row per deal; stage and source are shown by label. Archived deals are left out unless asked for. */
export function dealsToCsv(state: CrmState, crm: CrmConfig, options: { includeArchived?: boolean } = {}): string {
  const accounts = new Map(state.accounts.map((a) => [a.id, a]));
  const contacts = new Map(state.contacts.map((c) => [c.id, c]));
  const stageLabel = new Map(crm.stages.map((s) => [s.id, s.label]));
  const sourceLabel = new Map(crm.sources.map((s) => [s.id, s.label]));
  const deals: Deal[] = state.deals.filter((d) => options.includeArchived || !d.archived);
  return toCsv(
    DEAL_COLUMNS,
    deals.map((d) => [
      d.id,
      d.title,
      accounts.get(d.accountId)?.name,
      contacts.get(d.contactId)?.name,
      contacts.get(d.contactId)?.email,
      stageLabel.get(d.stage) ?? d.stage,
      d.value,
      d.mrr,
      d.score,
      sourceLabel.get(d.source) ?? d.source,
      d.track,
      d.createdAt,
      d.touchedAt,
      d.expectedClose,
      d.closedAt,
      d.lostReason,
    ]),
  );
}

const ACTIVITY_COLUMNS = ['id', 'deal_id', 'deal', 'type', 'at', 'text'] as const;

export function activitiesToCsv(state: CrmState): string {
  const titles = new Map(state.deals.map((d) => [d.id, d.title]));
  return toCsv(
    ACTIVITY_COLUMNS,
    state.activities.map((a) => [a.id, a.dealId, titles.get(a.dealId), a.type, a.at, a.text]),
  );
}
