import { deserialize, emptyState, readState, serialize } from '../../../source/src/engine/crm';
import type { CrmState } from '../../../source/src/engine/crm';
import { NOW, crm, seeded } from './helpers';

const S = seeded();

/** A fallback that records whether it was called. */
function fallbackSpy() {
  const calls: number[] = [];
  const state = emptyState(NOW);
  return { calls, fallback: () => { calls.push(1); return state; }, state };
}

describe('serialize and deserialize', () => {
  it('serializes compactly and round-trips exactly without touching the fallback', () => {
    const text = serialize(S);
    expect(text).not.toContain('\n');
    expect(JSON.parse(text)).toEqual(S);
    const spy = fallbackSpy();
    expect(deserialize(text, spy.fallback, crm)).toEqual(S);
    expect(spy.calls).toEqual([]);
  });

  it('falls back when nothing is stored', () => {
    const spy = fallbackSpy();
    expect(deserialize(null, spy.fallback)).toBe(spy.state);
    expect(spy.calls).toHaveLength(1);
  });

  it('falls back for corrupt text instead of throwing', () => {
    for (const text of ['', '{', '{"version":1,', 'undefined', 'not json at all', '\u0000\u0001']) {
      const spy = fallbackSpy();
      expect(deserialize(text, spy.fallback)).toBe(spy.state);
      expect(spy.calls).toHaveLength(1);
    }
  });

  it('falls back for JSON that is not a state', () => {
    for (const text of ['null', '42', 'true', '"state"', '[]', '{}', '{"version":1}']) {
      const spy = fallbackSpy();
      expect(deserialize(text, spy.fallback)).toBe(spy.state);
      expect(spy.calls).toHaveLength(1);
    }
  });

  it('falls back for an unknown version, even if everything else is right', () => {
    for (const version of [0, 2, '1', null]) {
      const spy = fallbackSpy();
      expect(deserialize(JSON.stringify({ ...S, version }), spy.fallback)).toBe(spy.state);
      expect(spy.calls).toHaveLength(1);
    }
  });

  it('falls back for a state with a broken reference or field rather than repairing it', () => {
    const broken: CrmState = { ...S, deals: [{ ...S.deals[0], accountId: 'ghost' }, ...S.deals.slice(1)] };
    const spy = fallbackSpy();
    expect(deserialize(serialize(broken), spy.fallback)).toBe(spy.state);
    const missing = JSON.stringify({ ...S, tasks: undefined });
    expect(deserialize(missing, spy.fallback)).toBe(spy.state);
    expect(spy.calls).toHaveLength(2);
  });

  it('falls back for an export file, which is a different format', () => {
    const spy = fallbackSpy();
    const envelope = JSON.stringify({ kind: 'crm-export', version: 1, state: S });
    expect(deserialize(envelope, spy.fallback)).toBe(spy.state);
    expect(spy.calls).toHaveLength(1);
  });

  it('checks stage ids when the pipeline is supplied', () => {
    const odd: CrmState = { ...S, deals: [{ ...S.deals[0], stage: 'ghost' }, ...S.deals.slice(1)] };
    const spy = fallbackSpy();
    expect(deserialize(serialize(odd), spy.fallback)).toEqual(odd);
    expect(deserialize(serialize(odd), spy.fallback, crm)).toBe(spy.state);
  });

  it('can fall back to the demo seed or to an empty state, whichever the caller chooses', () => {
    expect(deserialize(null, () => S)).toBe(S);
    expect(deserialize('oops', () => emptyState(NOW)).demo).toBe(false);
  });
});

describe('readState', () => {
  it('explains why stored data cannot be used', () => {
    expect(readState(null)).toEqual({ ok: false, error: 'Nothing is stored yet' });
    const bad = readState('{oops');
    expect(bad.ok === false && bad.error).toMatch(/^Stored data is not valid JSON: /);
    expect(readState(JSON.stringify({ ...S, version: 2 }))).toEqual({ ok: false, error: 'Unsupported state version 2; this app reads version 1' });
    expect(readState('[]')).toEqual({ ok: false, error: 'The state must be an object (got [])' });
    expect(readState(JSON.stringify({ ...S, deals: 'many' }))).toEqual({ ok: false, error: 'deals must be an array (got "many")' });
  });

  it('returns the parsed state when it is valid', () => {
    const r = readState(serialize(S), crm);
    expect(r).toEqual({ ok: true, state: S });
  });
});
