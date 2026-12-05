import type { Pricing } from '../../content/schema';
import { formatMoney } from './format';
import { defaultSelection, priceItem } from './price';

export interface PriceLabel {
  /** "From" for scoped work, empty otherwise. */
  lead: string;
  /** "$5,000", "$1,200", or "Custom". */
  amount: string;
  /** "/month" for subscriptions. */
  unit: string;
  /** One line on how the number behaves: fixed, scoped, hours included, or scoped on a call. */
  note: string;
}

/**
 * The headline price for a package card, taken from the same engine that prices quotes so the two can
 * never disagree. Scoped packages show their low band rounded down to $100, because "from" must be a
 * figure the visitor can actually reach.
 */
export function packagePriceLabel(pricing: Pricing, packageId: string): PriceLabel {
  const item = priceItem(pricing, defaultSelection(pricing, packageId));
  if (item.contact) return { lead: '', amount: 'Custom', unit: '', note: 'Scoped with you on a call' };
  if (item.monthly) {
    return { lead: '', amount: formatMoney(item.monthly.amount), unit: '/month', note: `${item.monthly.hours} engineering hours included` };
  }
  if (item.oneTime && item.kind === 'scoped') {
    return { lead: 'From', amount: formatMoney(Math.floor(item.oneTime.low / 100) * 100), unit: '', note: 'Scoped to your needs' };
  }
  return { lead: '', amount: formatMoney(item.oneTime?.expected ?? 0), unit: '', note: 'Fixed price' };
}
