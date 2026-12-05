import type {
  AddOn, FixedPackage, Pricing, PricingPackage, ScopedPackage, SubscriptionPackage,
} from '../../content/schema';
import { formatMoney, formatWeeks } from './format';
import type { ItemPrice, PriceLine, Selection, SelectionInput } from './types';

const ROUND_TO = 50;

const roundHalf = (n: number): number => Math.round(n * 2) / 2;
const percent = (fraction: number): string => `${Math.round(fraction * 1000) / 10}%`;
const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function need<T>(found: T | undefined, what: string): T {
  if (found === undefined) throw new Error(`Pricing content has no ${what}`);
  return found;
}

export function findPackage(pricing: Pricing, packageId: string): PricingPackage | undefined {
  return pricing.packages.find((p) => p.id === packageId);
}

/** The ids a selection starts from: the neutral clarity, urgency and payment entries and the shortest term. */
function baseDefaults(pricing: Pricing) {
  return {
    clarity: (pricing.clarity.find((c) => c.multiplier === 1) ?? pricing.clarity[0]).id,
    urgency: (pricing.urgency.find((u) => u.priceFactor === 1) ?? pricing.urgency[0]).id,
    payment: (pricing.payment.find((p) => p.discount === 0) ?? pricing.payment[0]).id,
    term: Math.min(...pricing.terms.map((t) => t.months)),
  };
}

function toNumber(value: unknown): number {
  if (typeof value === 'number') return value;
  if (typeof value === 'string' && value.trim() !== '') return Number(value);
  return NaN;
}

/**
 * Repairs a selection so pricing it cannot fail: unknown ids fall back to defaults, counts are clamped to
 * whole numbers within [0, max], and add-ons the package does not offer (or repeats) are dropped. Anything
 * that is not a usable value is treated as missing. A selection for an unknown package keeps its id and
 * loses its drivers and add-ons; use `tryNormalize` to detect that case.
 */
export function normalizeSelection(pricing: Pricing, input: SelectionInput): Selection {
  const pkg = findPackage(pricing, String(input.packageId ?? ''));
  const defaults = baseDefaults(pricing);
  const pick = (ids: string[], value: unknown, fallback: string): string =>
    typeof value === 'string' && ids.includes(value) ? value : fallback;

  const rawDrivers = isRecord(input.drivers) ? input.drivers : {};
  const drivers: Selection['drivers'] = {};
  if (pkg?.kind === 'scoped') {
    for (const driver of pkg.drivers) {
      const raw = Object.hasOwn(rawDrivers, driver.id) ? rawDrivers[driver.id] : undefined;
      if (driver.type === 'count') {
        const n = toNumber(raw);
        drivers[driver.id] = Number.isNaN(n) ? driver.included : Math.min(driver.max, Math.max(0, Math.round(n)));
      } else {
        drivers[driver.id] = pick(driver.options.map((o) => o.id), raw, driver.options[0].id);
      }
    }
  }

  const allowed = new Set(pkg?.addOns ?? []);
  const known = new Set(pricing.addOns.map((a) => a.id));
  const addOns: string[] = [];
  if (Array.isArray(input.addOns)) {
    for (const id of input.addOns) {
      if (typeof id === 'string' && allowed.has(id) && known.has(id) && !addOns.includes(id)) addOns.push(id);
    }
  }

  const months = pricing.terms.map((t) => t.months);
  const term = Number(input.term);
  return {
    packageId: pkg ? pkg.id : String(input.packageId ?? ''),
    drivers,
    clarity: pick(pricing.clarity.map((c) => c.id), input.clarity, defaults.clarity),
    urgency: pick(pricing.urgency.map((u) => u.id), input.urgency, defaults.urgency),
    payment: pick(pricing.payment.map((p) => p.id), input.payment, defaults.payment),
    term: pkg?.kind === 'subscription' && months.includes(term) ? term : defaults.term,
    addOns,
  };
}

/** `normalizeSelection`, or null when the package does not exist. */
export function tryNormalize(pricing: Pricing, input: SelectionInput): Selection | null {
  if (!isRecord(input) || !findPackage(pricing, String(input.packageId ?? ''))) return null;
  return normalizeSelection(pricing, input);
}

/** A package at its included quantities, first options, and the neutral clarity, urgency and payment. */
export function defaultSelection(
  pricing: Pricing,
  packageId: string,
  overrides: Partial<Selection> = {},
): Selection {
  return normalizeSelection(pricing, { ...overrides, packageId });
}

function chosenAddOns(pricing: Pricing, sel: Selection) {
  const chosen = sel.addOns
    .map((id) => pricing.addOns.find((a) => a.id === id))
    .filter((a): a is AddOn => a !== undefined);
  const lines: PriceLine[] = chosen.map((a) => ({
    id: `addon:${a.id}`,
    label: a.label,
    amount: a.price,
    kind: 'addon',
    ...(a.weeks > 0 ? { detail: `Adds ${formatWeeks({ min: a.weeks, max: a.weeks })}` } : {}),
  }));
  return {
    lines,
    total: chosen.reduce((sum, a) => sum + a.price, 0),
    weeks: chosen.reduce((sum, a) => sum + a.weeks, 0),
  };
}

const hoursFor = (pricing: Pricing, dollars: number): number =>
  pricing.blendedRate > 0 ? Math.round(dollars / pricing.blendedRate) : 0;

function prepayLine(pricing: Pricing, sel: Selection, amount: number): PriceLine | null {
  const payment = need(pricing.payment.find((p) => p.id === sel.payment), `payment "${sel.payment}"`);
  const discount = Math.round(amount * payment.discount);
  if (discount === 0) return null;
  return {
    id: 'payment',
    label: payment.label,
    amount: -discount,
    kind: 'discount',
    detail: `-${percent(payment.discount)} on the package`,
  };
}

function priceFixed(pricing: Pricing, pkg: FixedPackage, sel: Selection): ItemPrice {
  const lines: PriceLine[] = [{ id: 'base', label: pkg.label, amount: pkg.price, kind: 'base' }];
  const prepay = prepayLine(pricing, sel, pkg.price);
  if (prepay) lines.push(prepay);
  const addOns = chosenAddOns(pricing, sel);
  lines.push(...addOns.lines);

  const expected = lines.reduce((sum, l) => sum + l.amount, 0);
  return {
    packageId: pkg.id,
    kind: 'fixed',
    label: pkg.label,
    lines,
    oneTime: { low: expected, expected, high: expected },
    monthly: null,
    weeks: { min: pkg.weeks.min + addOns.weeks, max: pkg.weeks.max + addOns.weeks },
    hours: { low: hoursFor(pricing, expected), high: hoursFor(pricing, expected) },
    contact: false,
    addOnTotal: addOns.total,
    rounded: false,
  };
}

function priceScoped(pricing: Pricing, pkg: ScopedPackage, sel: Selection): ItemPrice {
  const clarity = need(pricing.clarity.find((c) => c.id === sel.clarity), `clarity "${sel.clarity}"`);
  const urgency = need(pricing.urgency.find((u) => u.id === sel.urgency), `urgency "${sel.urgency}"`);

  const lines: PriceLine[] = [{ id: 'base', label: `${pkg.label} base`, amount: pkg.base, kind: 'base' }];
  let subtotal = pkg.base;
  let weeks = pkg.baseWeeks;

  for (const driver of pkg.drivers) {
    const chosen = sel.drivers[driver.id];
    if (driver.type === 'count') {
      const units = typeof chosen === 'number' ? chosen : driver.included;
      const extra = Math.max(0, units - driver.included);
      if (extra === 0) continue;
      const amount = extra * driver.unitPrice;
      subtotal += amount;
      weeks += extra * driver.weeksEach;
      lines.push({
        id: `driver:${driver.id}`,
        label: driver.label,
        amount,
        kind: 'driver',
        detail: `${extra} beyond the ${driver.included} included, at ${formatMoney(driver.unitPrice)} each`,
      });
    } else {
      const option = driver.options.find((o) => o.id === chosen) ?? driver.options[0];
      weeks += option.weeks;
      if (option.price === 0) continue;
      subtotal += option.price;
      lines.push({
        id: `driver:${driver.id}`,
        label: `${driver.label}: ${option.label}`,
        amount: option.price,
        kind: 'driver',
      });
    }
  }

  const afterClarity = Math.round(subtotal * clarity.multiplier);
  if (afterClarity !== subtotal) {
    lines.push({
      id: 'clarity',
      label: `Scope clarity: ${clarity.label}`,
      amount: afterClarity - subtotal,
      kind: 'multiplier',
      detail: `\u00d7${clarity.multiplier}`,
    });
  }

  const afterUrgency = Math.round(afterClarity * urgency.priceFactor);
  if (afterUrgency !== afterClarity) {
    lines.push({
      id: 'urgency',
      label: `Schedule: ${urgency.label}`,
      amount: afterUrgency - afterClarity,
      kind: 'adjustment',
      detail: `\u00d7${urgency.priceFactor}`,
    });
  }

  let amount = afterUrgency;
  const prepay = prepayLine(pricing, sel, amount);
  if (prepay) {
    lines.push(prepay);
    amount += prepay.amount;
  }

  const pkgAmount = Math.round(amount / ROUND_TO) * ROUND_TO;
  if (pkgAmount !== amount) {
    lines.push({
      id: 'rounding',
      label: `Rounded to the nearest ${formatMoney(ROUND_TO)}`,
      amount: pkgAmount - amount,
      kind: 'adjustment',
    });
  }

  const addOns = chosenAddOns(pricing, sel);
  lines.push(...addOns.lines);

  const low = Math.round(pkgAmount * (1 - clarity.band)) + addOns.total;
  const high = Math.round(pkgAmount * (1 + clarity.band)) + addOns.total;
  const totalWeeks = weeks * urgency.durationFactor + addOns.weeks;

  return {
    packageId: pkg.id,
    kind: 'scoped',
    label: pkg.label,
    lines,
    oneTime: { low, expected: pkgAmount + addOns.total, high },
    monthly: null,
    weeks: {
      min: Math.max(1, roundHalf(totalWeeks * (1 - clarity.band / 2))),
      max: Math.max(1, roundHalf(totalWeeks * (1 + clarity.band))),
    },
    hours: { low: hoursFor(pricing, low), high: hoursFor(pricing, high) },
    contact: false,
    addOnTotal: addOns.total,
    rounded: true,
  };
}

function priceSubscription(pricing: Pricing, pkg: SubscriptionPackage, sel: Selection): ItemPrice {
  const term = need(pricing.terms.find((t) => t.months === sel.term), `term of ${sel.term} months`);
  const termDiscount = pkg.termDiscounts ? term.discount : 0;
  const monthlyAfterDiscount = Math.round(pkg.monthly * (1 - termDiscount));

  const lines: PriceLine[] = [
    { id: 'base', label: `${pkg.label}, per month`, amount: pkg.monthly, kind: 'base' },
  ];
  if (monthlyAfterDiscount !== pkg.monthly) {
    lines.push({
      id: 'term',
      label: `Term discount: ${term.label}`,
      amount: monthlyAfterDiscount - pkg.monthly,
      kind: 'term',
      detail: `-${percent(termDiscount)}`,
    });
  }
  const addOns = chosenAddOns(pricing, sel);
  lines.push(...addOns.lines);

  return {
    packageId: pkg.id,
    kind: 'subscription',
    label: pkg.label,
    lines,
    oneTime: addOns.total > 0 ? { low: addOns.total, expected: addOns.total, high: addOns.total } : null,
    monthly: {
      amount: pkg.monthly,
      hours: pkg.hours,
      overageRate: pkg.overage,
      term: sel.term,
      termDiscount,
      termTotal: monthlyAfterDiscount * sel.term,
      monthlyAfterDiscount,
    },
    weeks: null,
    hours: { low: pkg.hours, high: pkg.hours },
    contact: false,
    addOnTotal: addOns.total,
    rounded: false,
  };
}

/**
 * Prices one package. The selection is normalised first, so a malformed one still prices; only an unknown
 * package id throws (check with `tryNormalize` when the id comes from outside).
 */
export function priceItem(pricing: Pricing, selection: SelectionInput): ItemPrice {
  const sel = tryNormalize(pricing, selection);
  const pkg = sel && findPackage(pricing, sel.packageId);
  if (!sel || !pkg) throw new Error(`Unknown package "${selection.packageId}"`);

  switch (pkg.kind) {
    case 'fixed':
      return priceFixed(pricing, pkg, sel);
    case 'scoped':
      return priceScoped(pricing, pkg, sel);
    case 'subscription':
      return priceSubscription(pricing, pkg, sel);
    case 'custom':
      return {
        packageId: pkg.id,
        kind: 'custom',
        label: pkg.label,
        lines: [],
        oneTime: null,
        monthly: null,
        weeks: null,
        hours: null,
        contact: true,
        addOnTotal: 0,
        rounded: false,
      };
  }
}
