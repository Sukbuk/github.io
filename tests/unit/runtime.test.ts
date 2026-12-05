import { content } from '../../source/src/content';
import { isTypingTarget, matchShortcut, parseShortcut, shortcutKeys } from '../../source/src/engine/runtime/actions';
import { activeSignals, emptyBehavior, hasSignal, isBehavior, recordSignal, registerVisit } from '../../source/src/engine/runtime/behavior';
import { FEATURE_KEYS_RUNTIME } from '../../source/src/engine/runtime/featureKeys';
import { overridesToSearch, resolveFeatures, type FeatureMap } from '../../source/src/engine/runtime/flags';
import { searchItems, type SearchItem } from '../../source/src/engine/runtime/search';
import { applySkin, resolveSkin } from '../../source/src/engine/runtime/skins';
import { browserStorage, memoryStorage } from '../../source/src/engine/runtime/storage';
import { createStore, jsonCodec } from '../../source/src/engine/runtime/store';

describe('store', () => {
  const make = (storage = memoryStorage()) =>
    createStore({ key: 'k', storage, initial: () => ({ n: 0 }), codec: jsonCodec<{ n: number }>(1) });

  it('persists, notifies and keeps a stable snapshot until the value changes', () => {
    const storage = memoryStorage();
    const s = make(storage);
    const seen: number[] = [];
    const off = s.subscribe(() => seen.push(s.get().n));
    const first = s.get();
    expect(s.get()).toBe(first);
    s.update((v) => ({ n: v.n + 1 }));
    s.set(s.get());
    off();
    s.set({ n: 9 });
    expect(seen).toEqual([1]);
    expect(make(storage).get()).toEqual({ n: 9 });
  });

  it('ignores corrupt data and a different version', () => {
    expect(make(memoryStorage({ k: '{nope' })).get()).toEqual({ n: 0 });
    expect(make(memoryStorage({ k: JSON.stringify({ v: 2, d: { n: 5 } }) })).get()).toEqual({ n: 0 });
  });

  it('reload picks up a write made elsewhere (another tab)', () => {
    const storage = memoryStorage();
    const a = make(storage);
    storage.setItem('k', JSON.stringify({ v: 1, d: { n: 7 } }));
    a.reload();
    expect(a.get().n).toBe(7);
  });

  it('survives a storage that throws', () => {
    const broken = { getItem: () => null, setItem: () => { throw new Error('quota'); }, removeItem: () => {} };
    const s = make(broken);
    expect(() => s.set({ n: 3 })).not.toThrow();
    expect(s.get().n).toBe(3);
  });

  it('falls back to memory when no browser storage exists', () => {
    const s = browserStorage();
    s.setItem('x', '1');
    expect(s.getItem('x')).toBe('1');
  });
});

describe('behavior', () => {
  const day = (d: string) => new Date(`${d}T10:00:00Z`);

  it('records signals with counts and first/last timestamps', () => {
    let b = recordSignal(emptyBehavior(), 'pricing-viewed', day('2027-01-04'));
    b = recordSignal(b, 'pricing-viewed', day('2027-01-05'));
    expect(b.signals['pricing-viewed']).toMatchObject({ count: 2, first: '2027-01-04T10:00:00.000Z', last: '2027-01-05T10:00:00.000Z' });
    expect(hasSignal(b, 'quote-built')).toBe(false);
    expect(activeSignals(b)).toEqual(['pricing-viewed']);
  });

  it('counts a visit once per day and flags the second day as a return visit', () => {
    let b = registerVisit(emptyBehavior(), day('2027-01-04'));
    b = registerVisit(b, day('2027-01-04'));
    expect(b.visits).toBe(1);
    expect(hasSignal(b, 'return-visit')).toBe(false);
    b = registerVisit(b, day('2027-01-06'));
    expect(b.visits).toBe(2);
    expect(hasSignal(b, 'return-visit')).toBe(true);
  });

  it('rejects stored data with unknown signals', () => {
    expect(isBehavior({ signals: { nonsense: {} }, visits: 1, lastVisitDay: null })).toBe(false);
    expect(isBehavior(emptyBehavior())).toBe(true);
  });
});

describe('feature flags', () => {
  const base = content.engine.features as FeatureMap;

  it('keeps the runtime key list in step with the manifest', () => {
    expect([...FEATURE_KEYS_RUNTIME].sort()).toEqual(Object.keys(base).sort());
  });

  it('applies on/off overrides, ignores unknown keys, and cascades parent flags', () => {
    expect(resolveFeatures(base, '?off=crm,palette,bogus').crm).toBe(false);
    expect(resolveFeatures(base, '?off=toolkit')).toMatchObject({ roi: false, readiness: false, radar: false });
    expect(resolveFeatures(base, '?off=pricing').quote).toBe(false);
    expect(resolveFeatures({ ...base, crm: false }, '?on=crm').crm).toBe(true);
  });

  it('serialises only the differences', () => {
    expect(overridesToSearch(base, base)).toBe('');
    expect(overridesToSearch(base, resolveFeatures(base, '?off=crm'))).toBe('off=crm');
  });
});

describe('actions and shortcuts', () => {
  const ev = (key: string, m: Partial<Record<'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey', boolean>> = {}) =>
    ({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...m });

  it('matches mod via either Ctrl or Cmd and rejects extra modifiers', () => {
    expect(matchShortcut(ev('k', { ctrlKey: true }), 'mod+k')).toBe(true);
    expect(matchShortcut(ev('K', { metaKey: true }), 'mod+k')).toBe(true);
    expect(matchShortcut(ev('k'), 'mod+k')).toBe(false);
    expect(matchShortcut(ev('k', { ctrlKey: true, shiftKey: true }), 'mod+k')).toBe(false);
    expect(parseShortcut('shift+/')).toEqual({ key: '/', mod: false, shift: true, alt: false });
  });

  it('does not treat form fields as shortcut targets', () => {
    expect(isTypingTarget({ tagName: 'input' })).toBe(true);
    expect(isTypingTarget({ tagName: 'DIV', isContentEditable: true })).toBe(true);
    expect(isTypingTarget({ tagName: 'BUTTON' })).toBe(false);
  });

  it('formats keys per platform', () => {
    expect(shortcutKeys('mod+k', true)).toEqual(['⌘', 'K']);
    expect(shortcutKeys('mod+k', false)).toEqual(['Ctrl', 'K']);
  });
});

describe('search', () => {
  const items: SearchItem[] = [
    { id: '1', kind: 'page', title: 'Pricing', subtitle: 'Packages and rates' },
    { id: '2', kind: 'package', title: 'Launchpad', subtitle: 'Scoped build', keywords: 'portal mvp pricing' },
    { id: '3', kind: 'article', title: 'What a discovery sprint delivers' },
    { id: '4', kind: 'action', title: 'Toggle theme', keywords: 'dark light' },
  ];

  it('ranks title matches above keyword matches and requires every token', () => {
    expect(searchItems(items, 'pricing').map((i) => i.id)).toEqual(['1', '2']);
    expect(searchItems(items, 'discovery sprint').map((i) => i.id)).toEqual(['3']);
    expect(searchItems(items, 'discovery nothing')).toEqual([]);
  });

  it('returns nothing for an empty query, ignores accents and respects the limit', () => {
    expect(searchItems(items, '  ')).toEqual([]);
    expect(searchItems(items, 'prïcing').map((i) => i.id)).toEqual(['1', '2']);
    expect(searchItems(items, 'p', 1)).toHaveLength(1);
  });

  it('matches letters in order for longer tokens', () => {
    expect(searchItems(items, 'lnchpd').map((i) => i.id)).toEqual(['2']);
  });
});

describe('skins', () => {
  const presets = content.engine.skins.presets;
  const calls: string[] = [];
  const root = { setAttribute: (n: string, v: string) => calls.push(`set ${n}=${v}`), removeAttribute: (n: string) => calls.push(`remove ${n}`) };

  it('falls back for unknown ids and omits the attribute for the default skin', () => {
    expect(resolveSkin('forge', presets, 'aps')).toBe('forge');
    expect(resolveSkin('gone', presets, 'aps')).toBe('aps');
    expect(resolveSkin(null, presets, 'aps')).toBe('aps');
    applySkin(root, 'aps', 'aps');
    applySkin(root, 'moss', 'aps');
    expect(calls).toEqual(['remove data-skin', 'set data-skin=moss']);
  });
});
