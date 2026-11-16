/**
 * Categorical swatch colours, from the reference app's avatar palette (ui/avatar.js).
 * Used as small decorative markers beside a text label, never as the only carrier of meaning.
 */
export const CATEGORICAL = [
  '#bc2b2b', '#871616', '#ce6d3c', '#527c29', '#1d6328',
  '#298080', '#23688a', '#3d6ac2', '#163b84', '#5b5bc2',
  '#571698', '#801d94', '#be29be', '#8f1d69', '#c84b75',
] as const;

/** Stable colour for a key, so the same technology always gets the same swatch. */
export const categoricalColor = (key: string) => {
  let sum = 0;
  for (let i = 0; i < key.length; i++) sum += key.charCodeAt(i);
  return CATEGORICAL[sum % CATEGORICAL.length];
};
