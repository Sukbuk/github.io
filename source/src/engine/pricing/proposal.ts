import type { Pricing } from '../../content/schema';
import { formatDate, formatHours, formatMoney, formatRange, formatWeeks } from './format';
import { normalizeQuote } from './quote';
import type { ItemPrice, PriceLine, Quote, QuotePrice, Selection } from './types';

const signed = (line: PriceLine): string =>
  line.kind === 'base' || line.amount < 0 ? formatMoney(line.amount) : `+${formatMoney(line.amount)}`;

function selectionNotes(pricing: Pricing, item: ItemPrice, sel: Selection | undefined): string | null {
  if (!sel) return null;
  const label = <T extends { id: string; label: string }>(list: T[], id: string): string =>
    list.find((e) => e.id === id)?.label ?? id;
  if (item.kind === 'scoped') {
    return `Scope: ${label(pricing.clarity, sel.clarity)}. Schedule: ${label(pricing.urgency, sel.urgency)}. Payment: ${label(pricing.payment, sel.payment)}.`;
  }
  if (item.kind === 'fixed') return `Payment: ${label(pricing.payment, sel.payment)}.`;
  return null;
}

function itemBlock(pricing: Pricing, index: number, item: ItemPrice, sel: Selection | undefined): string[] {
  const out = [`## ${index + 1}. ${item.label}`];
  const notes = selectionNotes(pricing, item, sel);
  if (notes) out.push(notes);

  if (item.contact) {
    out.push('Scoped with you on a call. Not included in the totals below.', '');
    return out;
  }
  if (item.monthly) {
    const m = item.monthly;
    out.push(
      `Monthly: ${formatMoney(m.monthlyAfterDiscount)} on a ${m.term}-month term (${formatMoney(m.termTotal)} over the term).`,
      `Includes ${formatHours(m.hours)} a month; extra work at ${formatMoney(m.overageRate)} an hour.`,
    );
  }
  if (item.oneTime) {
    const range = item.oneTime.low === item.oneTime.high ? '' : ` (estimate range ${formatRange(item.oneTime.low, item.oneTime.high)})`;
    out.push(`One-time: ${formatMoney(item.oneTime.expected)}${range}.`);
  }
  if (item.weeks) out.push(`Duration: ${formatWeeks(item.weeks)}.`);
  for (const line of item.lines) {
    out.push(`- ${line.label}${line.detail ? ` (${line.detail})` : ''}: ${signed(line)}`);
  }
  out.push('');
  return out;
}

/**
 * Plain-text/markdown summary for pasting into an email. `quote` supplies the choices each line was priced
 * from; `price` must come from `priceQuote` on the same quote.
 */
export function proposalText(
  pricing: Pricing,
  quote: Quote,
  price: QuotePrice,
  ctx: { brand: string; who?: string },
): string {
  const selections = normalizeQuote(pricing, quote);
  const out: string[] = [`# ${ctx.brand} proposal${ctx.who ? ` for ${ctx.who}` : ''}`, ''];

  price.items.forEach((item, i) => {
    const sel = selections[i];
    out.push(...itemBlock(pricing, i, item, sel?.packageId === item.packageId ? sel : undefined));
  });

  if (price.credits.length > 0) {
    out.push('## Credits');
    for (const credit of price.credits) out.push(`- ${credit.label}: ${formatMoney(credit.amount)}`);
    out.push('');
  }

  out.push('## Totals');
  const oneTime = price.oneTime;
  if (price.items.some((i) => i.oneTime)) {
    const range = oneTime.low === oneTime.high ? '' : ` (estimate range ${formatRange(oneTime.low, oneTime.high)})`;
    out.push(`- One-time: ${formatMoney(oneTime.expected)}${range}`);
  }
  if (price.monthly > 0) {
    out.push(`- Monthly: ${formatMoney(price.monthly)}`);
    out.push(`- First year: ${formatMoney(price.firstYear)} (one-time plus 12 months of monthly fees)`);
  }
  if (price.weeks) out.push(`- Duration: ${formatWeeks(price.weeks)}`);
  if (price.hours.high > 0) out.push(`- Estimated engineering effort: ${formatHours(price.hours)}`);
  if (price.hasCustom) out.push('- Plus custom scope, quoted separately.');
  out.push('');

  if (price.timeline.length > 0) {
    out.push('## Timeline', `Start: ${formatDate(price.start)}. Estimated finish: ${formatDate(price.launch)}.`);
    for (const phase of price.timeline) {
      out.push(`- ${phase.label}: ${formatDate(phase.startDate)} to ${formatDate(phase.endDate)}`);
    }
    out.push('');
  }

  out.push(`Valid until ${formatDate(price.validUntil)}.`);
  if (price.warnings.length > 0) {
    out.push('', 'Notes:');
    for (const warning of price.warnings) out.push(`- ${warning}`);
  }
  if (pricing.status === 'proposed') {
    out.push('', 'This is proposed pricing, confirmed in a written proposal before any work starts.');
  }
  return out.join('\n');
}
