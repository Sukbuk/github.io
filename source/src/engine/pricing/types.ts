import type { Process } from '../../content/schema';

/** One configured package. Ids refer to entries in the pricing content. */
export interface Selection {
  packageId: string;
  /** Count driver id -> units; select driver id -> option id. */
  drivers: Record<string, number | string>;
  clarity: string;
  urgency: string;
  payment: string;
  /** Months. Subscriptions only; anywhere else it is normalised to the shortest term and ignored. */
  term: number;
  addOns: string[];
}

/** What the engine accepts where a selection is expected: only the package id is required, the rest is repaired. */
export type SelectionInput = Partial<Selection> & Pick<Selection, 'packageId'>;

/** One or more packages priced together, e.g. a discovery sprint plus a launchpad. */
export interface Quote {
  items: Selection[];
}

export type PriceLineKind =
  | 'base' | 'driver' | 'multiplier' | 'adjustment' | 'discount' | 'addon' | 'credit' | 'term';

export interface PriceLine {
  id: string;
  label: string;
  /** Signed whole dollars. */
  amount: number;
  kind: PriceLineKind;
  detail?: string;
}

export interface OneTimePrice {
  low: number;
  expected: number;
  high: number;
}

export interface MonthlyPrice {
  /** List price per month, before any term discount. */
  amount: number;
  /** Included engineering hours per month. */
  hours: number;
  overageRate: number;
  term: number;
  /** Fraction, e.g. 0.05. */
  termDiscount: number;
  termTotal: number;
  monthlyAfterDiscount: number;
}

export interface WeeksRange {
  min: number;
  max: number;
}

export interface HoursRange {
  low: number;
  high: number;
}

export interface ItemPrice {
  packageId: string;
  kind: 'fixed' | 'scoped' | 'subscription' | 'custom';
  label: string;
  /**
   * Ordered breakdown. For one-time packages the amounts sum to `oneTime.expected`. For subscriptions the
   * non-addon lines sum to `monthly.monthlyAfterDiscount`; any addon lines are one-time extras.
   */
  lines: PriceLine[];
  /** Null for custom, and for subscriptions unless one-time add-ons are attached. Fixed prices have low = expected = high. */
  oneTime: OneTimePrice | null;
  monthly: MonthlyPrice | null;
  weeks: WeeksRange | null;
  hours: HoursRange | null;
  /** True when there is nothing to quote and the visitor should talk to us. */
  contact: boolean;
  addOnTotal: number;
  /** True when the expected price went through the nearest-$50 rounding step (scoped packages). */
  rounded: boolean;
}

export interface QuoteCredit {
  bundleId: string;
  label: string;
  /** Negative whole dollars. */
  amount: number;
  /** The package whose fee is being credited. */
  appliesTo: string;
}

export interface TimelinePhase {
  id: string;
  label: string;
  startWeek: number;
  endWeek: number;
  /** ISO dates, YYYY-MM-DD. */
  startDate: string;
  endDate: string;
}

export interface QuoteContext {
  now: Date;
  /** ISO date; the earliest the business can start new work. */
  nextStart: string;
  process: Process;
}

export interface QuotePrice {
  items: ItemPrice[];
  credits: QuoteCredit[];
  oneTime: OneTimePrice;
  /** Sum of every subscription's monthly price after its term discount. */
  monthly: number;
  /** One-time expected plus twelve months of subscriptions. */
  firstYear: number;
  /** Items run back to back, so weeks add up. Null when no item has a duration. */
  weeks: WeeksRange | null;
  /** Project hours only; a subscription's included hours are per month and live on its item. */
  hours: HoursRange;
  timeline: TimelinePhase[];
  start: string;
  launch: string;
  validUntil: string;
  /** A custom-scope item is present and excluded from every total. */
  hasCustom: boolean;
  warnings: string[];
}
