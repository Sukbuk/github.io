import type { CrmConfig } from '../../content/schema';
import type { CrmState } from './types';
import { validateState } from './validate';
import type { StateResult } from './validate';

/** Persisted form: the state itself as compact JSON. The runtime store owns the storage key and adapter. */
export function serialize(state: CrmState): string {
  return JSON.stringify(state);
}

/** Parses stored text into a validated state, or says why it cannot (so the store can warn before it falls back). */
export function readState(text: string | null, crm?: CrmConfig): StateResult {
  if (text === null) return { ok: false, error: 'Nothing is stored yet' };
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (e) {
    return { ok: false, error: `Stored data is not valid JSON: ${e instanceof Error ? e.message : String(e)}` };
  }
  return validateState(parsed, crm);
}

/** Null, corrupt, structurally invalid or unknown-version data all yield `fallback()`; it never throws. */
export function deserialize(text: string | null, fallback: () => CrmState, crm?: CrmConfig): CrmState {
  const result = readState(text, crm);
  return result.ok ? result.state : fallback();
}
