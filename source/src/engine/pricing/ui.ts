import type { Faq, Pricing, PricingPackage, Service, Track } from '../../content/schema';
import { decodeQuote, encodeQuote } from './codec';
import { formatHours, formatMoney } from './format';
import { defaultSelection, priceItem } from './price';
import type { RoiInput, RoiResult } from './roi';
import type { ItemPrice, OneTimePrice, PriceLine, Selection, TimelinePhase } from './types';

/**
 * View logic for the pricing hub, the quote builder and the ROI calculator. Everything here is a pure
 * function of its arguments (URL state, grouping, chart geometry, explanations), so React only renders it.
 */

// ---- Shared small helpers ----

/** Rounds to a multiple of `step`; used for headline figures so a band reads as a clean number. */
export const roundTo = (n: number, step = 50): number => Math.round(n / step) * step;

/** 0.05 -> "5%", 0.125 -> "12.5%". */
export const percentLabel = (fraction: number): string => `${Math.round(fraction * 1000) / 10}%`;

/** A multiplier as a change: 1.2 -> "+20%", 0.95 -> "-5%", 1 -> "No change". */
export function signedDelta(factor: number): string {
  const pct = Math.round((factor - 1) * 1000) / 10;
  if (pct === 0) return 'No change';
  return `${pct > 0 ? '+' : '-'}${Math.abs(pct)}%`;
}

/** "+$3,500", "-$250" and "$15,000" for a line amount. */
export const formatSigned = (amount: number): string => (amount > 0 ? `+${formatMoney(amount)}` : formatMoney(amount));

/** "1 month", "5.1 months". */
export const formatMonths = (months: number): string => {
  const n = Math.round(months * 10) / 10;
  return `${n} ${n === 1 ? 'month' : 'months'}`;
};

/** The payback in words: "5.4 months", "Never", or "Immediately" when there is nothing to pay back. */
export const paybackLabel = (months: number | null): string =>
  months === null ? 'Never' : months === 0 ? 'Immediately' : formatMonths(months);

// ---- Quote builder: URL state ----

export const QUOTE_TOKEN_PARAM = 'q';
export const QUOTE_PACKAGE_PARAM = 'pkg';

export type QuoteOrigin = 'empty' | 'package' | 'shared';

export interface QuoteLoad {
  items: Selection[];
  origin: QuoteOrigin;
  /** Something in the link could not be used; shown to the visitor, never thrown. */
  error: string | null;
}

/**
 * What a /quote URL asks for. `q` (a shared quote token) wins over `pkg` (one or more comma-separated
 * package ids to preselect). Unknown ids and unreadable tokens never throw; they come back as `error`.
 */
export function quoteFromSearch(pricing: Pricing, params: URLSearchParams): QuoteLoad {
  let error: string | null = null;

  const token = params.get(QUOTE_TOKEN_PARAM);
  if (token) {
    const decoded = decodeQuote(pricing, token);
    if (decoded) return { items: decoded.items, origin: 'shared', error: null };
    error = 'That shared quote link could not be read, so you are starting from a blank quote.';
  }

  const wanted = [...new Set((params.get(QUOTE_PACKAGE_PARAM) ?? '').split(',').map((s) => s.trim()).filter(Boolean))];
  const known = wanted.filter((id) => pricing.packages.some((p) => p.id === id));
  if (wanted.length > known.length && !error) {
    error = 'Some packages in that link are not available, so they were left out.';
  }
  if (known.length > 0) {
    return { items: known.map((id) => defaultSelection(pricing, id)), origin: 'package', error };
  }
  return { items: [], origin: 'empty', error };
}

/** The shareable token for a configuration, or null when nothing is selected. */
export const quoteToken = (items: readonly Selection[]): string | null =>
  items.length > 0 ? encodeQuote({ items: [...items] }) : null;

/** `params` with the configuration written as `q`; `pkg` is consumed, every other parameter is kept. */
export function quoteSearch(params: URLSearchParams, items: readonly Selection[]): URLSearchParams {
  const next = new URLSearchParams(params);
  next.delete(QUOTE_PACKAGE_PARAM);
  const token = quoteToken(items);
  if (token) next.set(QUOTE_TOKEN_PARAM, token);
  else next.delete(QUOTE_TOKEN_PARAM);
  return next;
}

// ---- Package grouping and filtering ----

export type BillingFilter = 'all' | PricingPackage['kind'];

export const BILLING_FILTERS: readonly BillingFilter[] = ['all', 'fixed', 'scoped', 'subscription', 'custom'];

export const BILLING_LABEL: Record<BillingFilter, string> = {
  all: 'All',
  fixed: 'Fixed',
  scoped: 'Scoped',
  subscription: 'Monthly',
  custom: 'Custom',
};

export function parseBillingFilter(value: string | null): BillingFilter {
  return BILLING_FILTERS.find((f) => f === value) ?? 'all';
}

export function filterPackages<T extends PricingPackage>(packages: readonly T[], filter: BillingFilter): T[] {
  return packages.filter((p) => filter === 'all' || p.kind === filter);
}

export function kindCounts(packages: readonly PricingPackage[]): Record<BillingFilter, number> {
  const counts: Record<BillingFilter, number> = { all: packages.length, fixed: 0, scoped: 0, subscription: 0, custom: 0 };
  for (const p of packages) counts[p.kind] += 1;
  return counts;
}

export interface TrackGroup {
  track: Track;
  packages: PricingPackage[];
}

/** Packages grouped under the track of their service, in track order. Tracks with no packages are left out. */
export function groupPackagesByTrack(
  tracks: readonly Track[],
  services: readonly Service[],
  packages: readonly PricingPackage[],
): TrackGroup[] {
  const trackOf = new Map(services.map((s) => [s.id, s.track]));
  return tracks
    .map((track) => ({ track, packages: packages.filter((p) => trackOf.get(p.serviceId) === track.id) }))
    .filter((g) => g.packages.length > 0);
}

const middle = <T>(list: readonly T[]): T => list[Math.floor((list.length - 1) / 2)];

/**
 * The package to highlight in a group, chosen from the data rather than by name: the first fixed-price
 * package (the cheapest way in), otherwise the middle tier when there are three or more tiers of one kind.
 */
export function featuredPackageId(packages: readonly PricingPackage[]): string | undefined {
  const fixed = packages.find((p) => p.kind === 'fixed');
  if (fixed) return fixed.id;
  for (const kind of ['subscription', 'scoped'] as const) {
    const tiers = packages.filter((p) => p.kind === kind);
    if (tiers.length >= 3) return middle(tiers).id;
  }
  return undefined;
}

// ---- Bundles ----

export interface BundleHint {
  bundleId: string;
  label: string;
  hint: string;
  /** True when adding the candidate would make the credit apply right now. */
  active: boolean;
}

/** Which bundle credits adding `candidateId` to a quote of `quotedIds` would trigger, or move closer to. */
export function bundleHintsFor(pricing: Pricing, quotedIds: readonly string[], candidateId: string): BundleHint[] {
  const after = new Set([...quotedIds, candidateId]);
  return pricing.bundles.flatMap((b) => {
    const involved = candidateId === b.credit || b.with.includes(candidateId);
    if (!involved) return [];
    const active = after.has(b.credit) && b.with.some((id) => after.has(id));
    return [{ bundleId: b.id, label: b.label, hint: b.hint, active }];
  });
}

// ---- Price explanations ----

const durationPhrase = (factor: number): string =>
  factor === 1 ? 'the standard duration' : `${percentLabel(Math.abs(factor - 1))} ${factor < 1 ? 'shorter' : 'longer'} than standard`;

/** Plain-English reason for one price line, drawn from the content that produced it. Empty when there is nothing to add. */
export function explainLine(pricing: Pricing, item: ItemPrice, sel: Selection | undefined, line: PriceLine): string {
  const pkg = pricing.packages.find((p) => p.id === item.packageId);
  if (line.id === 'base') {
    if (item.kind === 'fixed') return 'The published fixed price for this package.';
    if (item.kind === 'subscription') return 'The monthly fee before any term discount.';
    return 'The starting price for the standard scope, before the choices below are applied.';
  }
  if (line.id.startsWith('driver:')) {
    const id = line.id.slice('driver:'.length);
    const driver = pkg?.kind === 'scoped' ? pkg.drivers.find((d) => d.id === id) : undefined;
    return driver ? driver.hint : '';
  }
  if (line.id === 'clarity') {
    const clarity = pricing.clarity.find((c) => c.id === sel?.clarity);
    return clarity
      ? `${clarity.hint} The less defined the scope, the more we allow for unknowns, so the price rises and the estimate range widens to about plus or minus ${percentLabel(clarity.band)}.`
      : '';
  }
  if (line.id === 'urgency') {
    const urgency = pricing.urgency.find((u) => u.id === sel?.urgency);
    return urgency ? `${urgency.hint} Delivery takes ${durationPhrase(urgency.durationFactor)}.` : '';
  }
  if (line.id === 'payment') return pricing.payment.find((p) => p.id === sel?.payment)?.hint ?? '';
  if (line.id === 'rounding') return 'Scoped prices are rounded to a round figure so quotes are easy to compare and discuss.';
  if (line.id === 'term') return 'A longer commitment earns a discount on the monthly fee.';
  if (line.id.startsWith('addon:')) {
    const id = line.id.slice('addon:'.length);
    return pricing.addOns.find((a) => a.id === id)?.hint ?? '';
  }
  return line.detail ?? '';
}

// ---- Quote visuals ----

export interface BandGeometry {
  hasRange: boolean;
  /** Percent positions on an axis that starts at zero, so a wider band is visibly less certain. */
  lowPct: number;
  expectedPct: number;
  highPct: number;
}

/** Where the estimate band and the expected price sit on a zero-based axis. */
export function bandGeometry(price: OneTimePrice): BandGeometry {
  const axis = Math.max(1, price.high * 1.1);
  const pct = (n: number): number => Math.round(Math.min(100, Math.max(0, (n / axis) * 100)) * 100) / 100;
  return {
    hasRange: Math.round(price.low) !== Math.round(price.high),
    lowPct: pct(price.low),
    expectedPct: pct(price.expected),
    highPct: pct(price.high),
  };
}

export interface PhaseBar {
  id: string;
  label: string;
  startDate: string;
  endDate: string;
  /** Percent of the whole engagement. */
  left: number;
  width: number;
}

/** Gantt geometry for the phases, as percentages of the full duration. Empty when there is no duration. */
export function phaseBars(phases: readonly TimelinePhase[]): PhaseBar[] {
  const total = phases.reduce((max, p) => Math.max(max, p.endWeek), 0);
  if (total <= 0) return [];
  const pct = (n: number): number => Math.round((n / total) * 10000) / 100;
  return phases.map((p) => ({
    id: p.id,
    label: p.label,
    startDate: p.startDate,
    endDate: p.endDate,
    left: pct(p.startWeek),
    width: Math.max(1.5, pct(p.endWeek - p.startWeek)),
  }));
}

// ---- Pricing hub ----

const PRICING_TOPIC = /\b(pric\w*|cost\w*|quote\w*|fees?|rates?|pay\w*|budget\w*|invoice\w*)\b/i;

/** FAQ entries about money if the content has any; otherwise the whole list. */
export function pricingFaqs(faqs: readonly Faq[]): Faq[] {
  const about = faqs.filter((f) => PRICING_TOPIC.test(f.q));
  return about.length > 0 ? about : [...faqs];
}

/** Answers that follow directly from the pricing data, so they can never drift from it. */
export function derivedPricingFaqs(pricing: Pricing): Faq[] {
  const out: Faq[] = [];

  const bands = [...pricing.clarity].sort((a, b) => a.band - b.band);
  const tight = bands[0];
  const wide = bands[bands.length - 1];
  out.push({
    q: 'Why does scoped work show a range?',
    a: `The range reflects how much is still unknown. A scope described as ${tight.label.toLowerCase()} carries about plus or minus ${percentLabel(tight.band)}; one described as ${wide.label.toLowerCase()} carries about plus or minus ${percentLabel(wide.band)}. Write the scope down and the range narrows.`,
  });

  out.push({
    q: 'How long does a quote stay valid?',
    a: `A quote stays valid for ${pricing.validDays} days from the day you build it. The expiry date is printed on the quote.`,
  });

  const prepay = pricing.payment.find((p) => p.discount > 0);
  if (prepay) {
    const bestTerm = pricing.terms.reduce((best, t) => (t.discount > best.discount ? t : best), pricing.terms[0]);
    const termNote = bestTerm.discount > 0 ? ` Monthly plans take a term discount instead, up to ${percentLabel(bestTerm.discount)} on a ${bestTerm.label.toLowerCase()} term.` : '';
    out.push({
      q: 'Can I pay upfront for a discount?',
      a: `Yes. ${prepay.label} saves ${percentLabel(prepay.discount)} on one-time packages.${termNote}`,
    });
  }

  if (pricing.status === 'proposed') {
    out.push({
      q: 'Is this the final price?',
      a: 'These figures are proposed pricing. Every engagement is confirmed in a written proposal before any work starts.',
    });
  }
  return out;
}

// ---- ROI calculator ----

export type RoiKey = keyof RoiInput;

/** Short URL names for each calculator input. */
export const ROI_PARAM: Record<RoiKey, string> = {
  runsPerWeek: 'runs',
  minutesEach: 'min',
  hourlyCost: 'rate',
  buildCost: 'build',
  yearlyUpkeep: 'upkeep',
  automationShare: 'share',
  horizonMonths: 'months',
};

const ROI_KEYS = Object.keys(ROI_PARAM) as RoiKey[];

/** The share is written as a whole percent (75) because that is how people read and edit it. */
const toParam = (key: RoiKey, value: number): string =>
  String(key === 'automationShare' ? Math.round(value * 100) : Math.round(value * 100) / 100);

/** Only values that differ from `defaults` are written, so an untouched calculator has a clean URL. */
export function roiToParams(input: RoiInput, defaults: RoiInput, base: URLSearchParams = new URLSearchParams()): URLSearchParams {
  const next = new URLSearchParams(base);
  for (const key of ROI_KEYS) {
    if (input[key] === defaults[key]) next.delete(ROI_PARAM[key]);
    else next.set(ROI_PARAM[key], toParam(key, input[key]));
  }
  return next;
}

/** Reads the calculator inputs from a URL. Anything missing, negative or not a number falls back to `defaults`. */
export function roiFromParams(params: URLSearchParams, defaults: RoiInput): RoiInput {
  const out: RoiInput = { ...defaults };
  for (const key of ROI_KEYS) {
    const raw = params.get(ROI_PARAM[key]);
    if (raw === null || raw.trim() === '') continue;
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0) continue;
    if (key === 'automationShare') out[key] = Math.min(1, n / 100);
    else if (key === 'horizonMonths') out[key] = Math.max(1, Math.round(n));
    else out[key] = n;
  }
  return out;
}

/** One sentence per fact, readable aloud: what the task costs, what automating saves, and when it pays back. */
export function roiSummary(input: RoiInput, result: RoiResult): string {
  if (result.yearlyCost === 0) {
    return 'Enter how often the task runs, how long it takes and what the time costs to see the result.';
  }
  const share = percentLabel(input.automationShare);
  const parts = [
    `The task takes about ${formatHours(result.hoursPerYear)} a year and costs ${formatMoney(result.yearlyCost)}.`,
    `Automating ${share} of it saves ${formatMoney(result.yearlySavings)} a year, which is ${formatMoney(result.netYearly)} after ${formatMoney(input.yearlyUpkeep)} of yearly upkeep.`,
  ];
  const { months, net, roiPct } = result.horizon;
  const build = formatMoney(input.buildCost);
  if (result.paybackMonths === null) {
    parts.push(`At these numbers the savings do not cover upkeep, so the ${build} build never pays back.`);
  } else if (result.paybackMonths === 0) {
    parts.push('With no build cost, the automation is ahead from the first month.');
  } else if (result.paybackMonths <= months) {
    parts.push(
      `The ${build} build pays back in ${formatMonths(result.paybackMonths)}, and after ${months} months you are ${formatMoney(net)} ahead, a ${roiPct}% return on the build.`,
    );
  } else {
    parts.push(
      `The ${build} build takes ${formatMonths(result.paybackMonths)} to pay back, which is beyond your ${months}-month horizon, when you would still be ${formatMoney(Math.abs(net))} behind.`,
    );
  }
  return parts.join(' ');
}

export interface RoiPoint {
  month: number;
  /** Cumulative savings to date. */
  savings: number;
  /** Cumulative cost to date: the build plus upkeep so far. */
  cost: number;
  /** Savings minus cost, straight from the engine's series. */
  net: number;
}

/** Cost and savings per month, derived so that `savings - cost` is always exactly the engine's cumulative net. */
export function roiSeries(result: RoiResult): RoiPoint[] {
  return result.series.map(({ month, cumulative }) => {
    const savings = Math.round((result.yearlySavings * month) / 12);
    return { month, savings, cost: savings - cumulative, net: cumulative };
  });
}

/** Round tick values from 0 up to at least `max`, about `target` of them. */
export function niceTicks(max: number, target = 4): number[] {
  if (!(max > 0) || !Number.isFinite(max)) return [0];
  const rough = max / target;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const norm = rough / magnitude;
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * magnitude;
  const ticks: number[] = [];
  for (let i = 0; ; i += 1) {
    ticks.push(Math.round(i * step * 1e6) / 1e6);
    if (i * step >= max) break;
  }
  return ticks;
}

/** Month ticks: 0 and multiples of the smallest friendly step that keeps the axis to about six labels. */
export function monthTicks(horizon: number): number[] {
  const step = [1, 2, 3, 6, 12, 24].find((s) => horizon / s <= 6) ?? 24;
  const ticks: number[] = [];
  for (let m = 0; m <= horizon; m += step) ticks.push(m);
  return ticks;
}

export interface ChartBox {
  width: number;
  height: number;
  margin: { top: number; right: number; bottom: number; left: number };
}

export interface RoiChartModel {
  x: (month: number) => number;
  y: (dollars: number) => number;
  plot: { left: number; right: number; top: number; bottom: number };
  savingsPath: string;
  costPath: string;
  /** Between the lines before payback (cost ahead), and after it (savings ahead). */
  lossArea: string;
  gainArea: string;
  xTicks: { value: number; x: number }[];
  yTicks: { value: number; y: number }[];
  payback: { month: number; x: number; y: number } | null;
}

const r2 = (n: number): number => Math.round(n * 100) / 100;
const poly = (points: [number, number][]): string => `${points.map(([px, py], i) => `${i === 0 ? 'M' : 'L'}${r2(px)} ${r2(py)}`).join(' ')} Z`;

/** Geometry for the cumulative cost-versus-savings chart. Both lines are straight, so they are drawn from their end points. */
export function roiChart(result: RoiResult, box: ChartBox): RoiChartModel {
  const points = roiSeries(result);
  const months = Math.max(1, result.horizon.months);
  const first = points[0];
  const last = points[points.length - 1];

  const yTicksValues = niceTicks(Math.max(last.savings, last.cost, first.cost, 1));
  const yMax = yTicksValues[yTicksValues.length - 1];
  const plot = {
    left: box.margin.left,
    right: box.width - box.margin.right,
    top: box.margin.top,
    bottom: box.height - box.margin.bottom,
  };
  const x = (month: number): number => r2(plot.left + (month / months) * (plot.right - plot.left));
  const y = (dollars: number): number => r2(plot.bottom - (dollars / yMax) * (plot.bottom - plot.top));

  const savingsAt = (m: number): number => (last.savings * m) / months;
  const costAt = (m: number): number => first.cost + ((last.cost - first.cost) * m) / months;

  const pm = result.paybackMonths;
  const crossing = pm !== null && pm <= months ? pm : null;
  const split = crossing ?? months;

  const band = (from: number, to: number): string =>
    poly([[x(from), y(savingsAt(from))], [x(to), y(savingsAt(to))], [x(to), y(costAt(to))], [x(from), y(costAt(from))]]);

  return {
    x,
    y,
    plot,
    savingsPath: `M${x(0)} ${y(savingsAt(0))} L${x(months)} ${y(savingsAt(months))}`,
    costPath: `M${x(0)} ${y(costAt(0))} L${x(months)} ${y(costAt(months))}`,
    lossArea: split > 0 ? band(0, split) : '',
    gainArea: crossing !== null && crossing < months ? band(crossing, months) : '',
    xTicks: monthTicks(months).map((value) => ({ value, x: x(value) })),
    yTicks: yTicksValues.map((value) => ({ value, y: y(value) })),
    payback: crossing === null ? null : { month: crossing, x: x(crossing), y: y(savingsAt(crossing)) },
  };
}

export interface PackageFit {
  packageId: string;
  /** The package's price at its default selection. */
  amount: number;
}

/**
 * The one-time package whose default price is nearest `budget`, when it is within `tolerance` of it
 * (a fraction of the budget). Used to carry a project cost from the ROI calculator into a quote.
 */
export function closestPackage(pricing: Pricing, budget: number, tolerance = 0.5): PackageFit | null {
  if (!(budget > 0)) return null;
  let best: PackageFit | null = null;
  for (const pkg of pricing.packages) {
    if (pkg.kind !== 'fixed' && pkg.kind !== 'scoped') continue;
    const amount = priceItem(pricing, defaultSelection(pricing, pkg.id)).oneTime?.expected ?? 0;
    if (amount <= 0 || Math.abs(amount - budget) / budget > tolerance) continue;
    if (!best || Math.abs(amount - budget) < Math.abs(best.amount - budget)) best = { packageId: pkg.id, amount };
  }
  return best;
}
