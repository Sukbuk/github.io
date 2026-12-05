import { FEATURE_KEYS_RUNTIME } from './featureKeys';

export type FeatureKey = (typeof FEATURE_KEYS_RUNTIME)[number];
export type FeatureMap = Record<FeatureKey, boolean>;

const isKey = (k: string): k is FeatureKey => (FEATURE_KEYS_RUNTIME as readonly string[]).includes(k);

/**
 * Resolve feature flags: the manifest sets the defaults and the URL can override them
 * (`?off=crm,palette&on=skins`), which lets one build demonstrate every configuration of the template.
 * Unknown keys are ignored.
 */
export function resolveFeatures(base: FeatureMap, search: string): FeatureMap {
  const params = new URLSearchParams(search);
  const next = { ...base };
  const apply = (name: string, value: boolean) => {
    for (const raw of (params.get(name) ?? '').split(',')) {
      const key = raw.trim();
      if (isKey(key)) next[key] = value;
    }
  };
  apply('on', true);
  apply('off', false);
  // Quote and toolkit sub-pages are meaningless without their parents.
  if (!next.toolkit) {
    next.roi = false;
    next.readiness = false;
    next.radar = false;
  }
  if (!next.pricing) next.quote = false;
  return next;
}

/** Serialise only the differences from the manifest, so shared links stay short. */
export function overridesToSearch(base: FeatureMap, current: FeatureMap): string {
  const on: string[] = [];
  const off: string[] = [];
  for (const key of FEATURE_KEYS_RUNTIME) {
    if (current[key] === base[key]) continue;
    (current[key] ? on : off).push(key);
  }
  const params = new URLSearchParams();
  if (on.length) params.set('on', on.join(','));
  if (off.length) params.set('off', off.join(','));
  return params.toString();
}
