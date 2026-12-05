import { content } from '../../content';
import { emptyBehavior, isBehavior, recordSignal, registerVisit } from '../runtime/behavior';
import { overridesToSearch, resolveFeatures, type FeatureMap } from '../runtime/flags';
import type { Signal } from '../runtime/signals';
import { resolveSkin, applySkin } from '../runtime/skins';
import { browserStorage } from '../runtime/storage';
import { createStore, jsonCodec } from '../runtime/store';

/**
 * Browser singletons. Everything here is created once at module load and shared by all pages.
 * Engine logic stays in the pure modules; this file only wires them to this browser's storage.
 */
export const local = browserStorage('local');
const session = browserStorage('session');

const MANIFEST_FEATURES = content.engine.features as FeatureMap;
const OVERRIDE_KEY = 'sk:feature-overrides';

/**
 * Feature flags for this session. URL overrides (`?off=crm`) are remembered for the tab, so they
 * survive in-app navigation, and `?reset=1` clears them.
 */
function bootFeatures(): FeatureMap {
  const search = typeof location === 'undefined' ? '' : location.search;
  const params = new URLSearchParams(search);
  if (params.get('reset') === '1') session.removeItem(OVERRIDE_KEY);
  if (params.has('on') || params.has('off')) {
    session.setItem(OVERRIDE_KEY, overridesToSearch(MANIFEST_FEATURES, resolveFeatures(MANIFEST_FEATURES, search)));
  }
  return resolveFeatures(MANIFEST_FEATURES, session.getItem(OVERRIDE_KEY) ?? '');
}

export const features: FeatureMap = bootFeatures();
export const featureOverrides = overridesToSearch(MANIFEST_FEATURES, features);

export const behaviorStore = createStore({
  key: 'sk:behavior',
  storage: local,
  initial: emptyBehavior,
  codec: jsonCodec(1, isBehavior),
});

/** Record something the visitor did. Safe to call from effects; repeat calls only bump a counter. */
export const track = (signal: Signal) => behaviorStore.update((b) => recordSignal(b, signal, new Date()));

export interface Prefs {
  skin: string;
}

const SKIN_KEY = 'skin';
const { presets: SKINS, default: DEFAULT_SKIN } = content.engine.skins;

export const prefsStore = createStore<Prefs>({
  key: 'sk:prefs',
  storage: local,
  initial: () => ({ skin: resolveSkin(local.getItem(SKIN_KEY), SKINS, DEFAULT_SKIN) }),
  codec: jsonCodec<Prefs>(1, (raw): raw is Prefs => typeof (raw as Prefs)?.skin === 'string'),
});

export function setSkin(id: string) {
  const next = resolveSkin(id, SKINS, DEFAULT_SKIN);
  // The pre-paint script in index.html reads this plain key, so it stays in step with the store.
  local.setItem(SKIN_KEY, next);
  applySkin(document.documentElement, next, DEFAULT_SKIN);
  prefsStore.set({ skin: next });
}

/** Called once on boot from main.tsx. */
export function bootRuntime() {
  const skin = features.skins ? resolveSkin(prefsStore.get().skin, SKINS, DEFAULT_SKIN) : DEFAULT_SKIN;
  applySkin(document.documentElement, skin, DEFAULT_SKIN);
  behaviorStore.update((b) => registerVisit(b, new Date()));
  // Another tab changed preferences or behaviour: pick it up.
  window.addEventListener('storage', (e) => {
    if (e.key === behaviorStore.key) behaviorStore.reload();
    if (e.key === prefsStore.key && features.skins) {
      prefsStore.reload();
      applySkin(document.documentElement, prefsStore.get().skin, DEFAULT_SKIN);
    }
  });
}
