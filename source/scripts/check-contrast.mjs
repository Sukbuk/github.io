// Verifies every token pair in src/styles/globals.css against WCAG 2.2.
// Text pairs need 4.5:1; non-text UI (icons, input borders, focus rings) needs 3:1.
// Run: npm run check:contrast
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/styles/globals.css', import.meta.url), 'utf8');

function block(selector) {
  const m = css.match(new RegExp(`(?:^|\\n)${selector}\\s*\\{([\\s\\S]*?)\\n\\}`));
  if (!m) throw new Error(`block ${selector} not found`);
  return Object.fromEntries(
    [...m[1].matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)].map((x) => [x[1], x[2]]),
  );
}

const channel = (c) => {
  c /= 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};
const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const surfaces = ['canvas', 'panel', 'panel-alt'];
const TEXT = ['ink', 'ink-muted', 'accent-ink', 'success-ink', 'warn-ink', 'error-ink'];
const NON_TEXT = ['icon', 'rule-strong', 'accent', 'focus'];
const ON_FILL = [['on-accent', 'accent'], ['on-accent', 'accent-hover']];

let failures = 0;
const report = (theme, label, fg, bg, need) => {
  const r = ratio(fg, bg);
  const ok = r >= need;
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${theme.padEnd(11)} ${label.padEnd(34)} ${r.toFixed(2).padStart(5)} (need ${need})`);
};

const skins = [...new Set([...css.matchAll(/:root(?:\.dark)?\[data-skin='([\w-]+)'\]\s*\{/g)].map((m) => m[1]))];

for (const [theme, selector, skinPrefix] of [
  ['light', ':root', ':root'],
  ['dark', '\\.dark', ':root\\.dark'],
]) {
  const base = block(selector);
  // The default skin is the base block; each named skin overrides only the accent family.
  for (const skin of [null, ...skins]) {
    const t = skin ? { ...base, ...block(`${skinPrefix}\\[data-skin='${skin}'\\]`) } : base;
    const name = skin ?? 'aps';
    for (const s of surfaces) {
      for (const k of TEXT) report(`${theme}/${name}`, `${k} on ${s}`, t[k], t[s], 4.5);
      for (const k of NON_TEXT) report(`${theme}/${name}`, `${k} on ${s}`, t[k], t[s], 3);
    }
    for (const [fg, bg] of ON_FILL) report(`${theme}/${name}`, `${fg} on ${bg}`, t[fg], t[bg], 4.5);
  }
}

console.log(failures ? `\n${failures} failing pair(s)` : '\nAll pairs pass');
process.exit(failures ? 1 : 0);
