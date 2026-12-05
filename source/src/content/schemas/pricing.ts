import { z } from 'zod';
import { money, nonEmpty, ratio, slug } from './base';

/**
 * Pricing schema. Numbers live here and only here; marketing copy lives in services.json.
 * A "package" is a priced configuration of a service. The price engine (src/engine/pricing)
 * interprets these shapes, so adding a package is a data change, never a code change.
 */

const rate = z.object({
  id: slug,
  label: nonEmpty,
  hourly: money,
});

/** How well the client knows what they need. Unclear scope costs more and gets a wider estimate band. */
const clarity = z.object({
  id: slug,
  label: nonEmpty,
  hint: nonEmpty,
  /** Multiplies the scoped subtotal. */
  multiplier: z.number().min(1).max(3),
  /** Half-width of the estimate band, as a fraction of the expected price. */
  band: ratio,
});

const urgency = z.object({
  id: slug,
  label: nonEmpty,
  hint: nonEmpty,
  priceFactor: z.number().min(0.5).max(2),
  durationFactor: z.number().min(0.5).max(2),
});

const payment = z.object({
  id: slug,
  label: nonEmpty,
  hint: nonEmpty,
  discount: ratio,
});

const term = z.object({
  months: z.number().int().positive(),
  label: nonEmpty,
  discount: ratio,
});

const countDriver = z.object({
  type: z.literal('count'),
  id: slug,
  label: nonEmpty,
  hint: nonEmpty,
  included: z.number().int().nonnegative(),
  max: z.number().int().positive(),
  unitPrice: money,
  /** Calendar weeks each extra unit adds. */
  weeksEach: z.number().nonnegative(),
});

const selectDriver = z.object({
  type: z.literal('select'),
  id: slug,
  label: nonEmpty,
  hint: nonEmpty,
  options: z
    .array(z.object({ id: slug, label: nonEmpty, price: money, weeks: z.number().nonnegative() }))
    .min(2),
});

export const driverSchema = z.discriminatedUnion('type', [countDriver, selectDriver]);

const packageBase = {
  id: slug,
  serviceId: slug,
  label: nonEmpty,
  summary: nonEmpty,
  /** Shown as bullet points on cards and on the proposal. */
  deliverables: z.array(nonEmpty).min(1),
  /** Add-ons that can be attached to this package. */
  addOns: z.array(slug).default([]),
};

const fixedPackage = z.object({
  ...packageBase,
  kind: z.literal('fixed'),
  price: money,
  weeks: z.object({ min: z.number().positive(), max: z.number().positive() }),
});

const scopedPackage = z.object({
  ...packageBase,
  kind: z.literal('scoped'),
  base: money,
  baseWeeks: z.number().positive(),
  drivers: z.array(driverSchema).default([]),
});

const subscriptionPackage = z.object({
  ...packageBase,
  kind: z.literal('subscription'),
  monthly: money,
  hours: z.number().int().positive(),
  response: nonEmpty,
  coverage: nonEmpty,
  /** Hourly rate for work beyond the included hours. */
  overage: money,
  /** Term discounts apply to this package. */
  termDiscounts: z.boolean().default(true),
});

const customPackage = z.object({
  ...packageBase,
  kind: z.literal('custom'),
});

export const packageSchema = z.discriminatedUnion('kind', [
  fixedPackage,
  scopedPackage,
  subscriptionPackage,
  customPackage,
]);

const addOn = z.object({
  id: slug,
  label: nonEmpty,
  hint: nonEmpty,
  price: money,
  weeks: z.number().nonnegative(),
});

const bundle = z.object({
  id: slug,
  label: nonEmpty,
  hint: nonEmpty,
  /** The credit package is waived (up to this fraction of its price) when any `with` package is also quoted. */
  credit: slug,
  with: z.array(slug).min(1),
  fraction: ratio,
});

export const pricingSchema = z.object({
  /** "proposed" means the figures are the template's suggestion and have not been signed off by the owner. */
  status: z.enum(['proposed', 'approved']),
  currency: z.literal('USD'),
  /** Days a quote stays valid. */
  validDays: z.number().int().positive(),
  /** Rate card, used for time-and-materials work, change requests and hour estimates. */
  rates: z.array(rate).min(1),
  /** Blended hourly rate used to turn a price into an engineering-hours estimate. */
  blendedRate: money,
  clarity: z.array(clarity).min(2),
  urgency: z.array(urgency).min(2),
  payment: z.array(payment).min(1),
  terms: z.array(term).min(1),
  addOns: z.array(addOn),
  packages: z.array(packageSchema).min(1),
  bundles: z.array(bundle),
  /** Commitments that reduce buyer risk; shown on the pricing page and the proposal. */
  guarantees: z.array(z.object({ id: slug, title: nonEmpty, body: nonEmpty })).min(1),
});

export type Pricing = z.infer<typeof pricingSchema>;
export type PricingPackage = z.infer<typeof packageSchema>;
export type FixedPackage = z.infer<typeof fixedPackage>;
export type ScopedPackage = z.infer<typeof scopedPackage>;
export type SubscriptionPackage = z.infer<typeof subscriptionPackage>;
export type CustomPackage = z.infer<typeof customPackage>;
export type Driver = z.infer<typeof driverSchema>;
export type AddOn = z.infer<typeof addOn>;
export type Bundle = z.infer<typeof bundle>;
export type Clarity = z.infer<typeof clarity>;
export type Urgency = z.infer<typeof urgency>;
export type Payment = z.infer<typeof payment>;
export type Term = z.infer<typeof term>;
export type Rate = z.infer<typeof rate>;
