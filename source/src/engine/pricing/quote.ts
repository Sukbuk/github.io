import type { Pricing } from '../../content/schema';
import { priceItem, tryNormalize } from './price';
import { addDays, addWeeks, buildTimeline, startDate, toIsoDate } from './timeline';
import type { ItemPrice, OneTimePrice, Quote, QuoteContext, QuoteCredit, QuotePrice, Selection } from './types';

/** Normalised selections for every item whose package exists; unknown packages are left out. */
export function normalizeQuote(pricing: Pricing, quote: Quote): Selection[] {
  const items = Array.isArray(quote?.items) ? quote.items : [];
  return items.flatMap((item) => tryNormalize(pricing, item) ?? []);
}

const joinOr = (labels: string[]): string =>
  labels.length < 2 ? (labels[0] ?? '') : `${labels.slice(0, -1).join(', ')} or ${labels[labels.length - 1]}`;

/**
 * Prices a set of packages as one engagement. Items are normalised first and ones naming an unknown package
 * are dropped with a warning. Items run back to back, so weeks add up. Each bundle credits the fee of its
 * credit package (add-ons excluded) at most once, and only when that package is quoted alongside a partner.
 */
export function priceQuote(pricing: Pricing, quote: Quote, ctx: QuoteContext): QuotePrice {
  const warnings: string[] = [];
  const rawItems = Array.isArray(quote?.items) ? quote.items : [];
  const items: ItemPrice[] = [];
  for (const raw of rawItems) {
    const sel = tryNormalize(pricing, raw);
    if (sel) items.push(priceItem(pricing, sel));
    else warnings.push(`Package "${String(raw?.packageId)}" is not available and was left out.`);
  }

  const labelOf = (packageId: string): string =>
    pricing.packages.find((p) => p.id === packageId)?.label ?? packageId;

  const credits: QuoteCredit[] = [];
  for (const bundle of pricing.bundles) {
    const credited = items.find((i) => i.packageId === bundle.credit);
    if (!credited) continue;
    const hasPartner = items.some((i) => bundle.with.includes(i.packageId));
    if (!hasPartner) {
      warnings.push(
        `${bundle.label} applies only when ${labelOf(bundle.credit)} is quoted together with ${joinOr(bundle.with.map(labelOf))}.`,
      );
      continue;
    }
    if (!credited.oneTime) continue;
    const fee = credited.oneTime.expected - credited.addOnTotal;
    const amount = -Math.round(fee * bundle.fraction);
    if (amount !== 0) {
      credits.push({ bundleId: bundle.id, label: bundle.label, amount, appliesTo: bundle.credit });
    }
  }

  const creditTotal = credits.reduce((sum, c) => sum + c.amount, 0);
  const oneTime: OneTimePrice = { low: creditTotal, expected: creditTotal, high: creditTotal };
  const hours = { low: 0, high: 0 };
  let monthly = 0;

  for (const item of items) {
    if (item.oneTime) {
      oneTime.low += item.oneTime.low;
      oneTime.expected += item.oneTime.expected;
      oneTime.high += item.oneTime.high;
    }
    if (item.monthly) monthly += item.monthly.monthlyAfterDiscount;
    else if (item.hours) {
      hours.low += item.hours.low;
      hours.high += item.hours.high;
    }
  }

  const durations = items.flatMap((i) => i.weeks ?? []);
  const weeks =
    durations.length > 0
      ? {
          min: durations.reduce((sum, w) => sum + w.min, 0),
          max: durations.reduce((sum, w) => sum + w.max, 0),
        }
      : null;

  const custom = items.filter((i) => i.contact);
  for (const item of custom) {
    warnings.push(`${item.label} is scoped with you on a call and is not included in these totals.`);
  }

  const start = startDate(ctx.nextStart, ctx.now);
  const timeline = weeks ? buildTimeline(ctx.process, weeks, start) : [];
  // Go-live is the end of the launch phase; the support phase that follows is warranty time, not delivery time.
  const launchPhase = timeline.find((p) => p.id === 'launch');
  const launch = launchPhase ? launchPhase.endDate : weeks ? addWeeks(start, (weeks.min + weeks.max) / 2) : start;

  return {
    items,
    credits,
    oneTime,
    monthly,
    firstYear: oneTime.expected + monthly * 12,
    weeks,
    hours,
    timeline,
    start,
    launch,
    validUntil: addDays(toIsoDate(ctx.now), pricing.validDays),
    hasCustom: custom.length > 0,
    warnings,
  };
}
