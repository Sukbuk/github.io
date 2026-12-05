import { z } from 'zod';
import { money, nonEmpty, ratio, slug } from './base';

/**
 * CRM configuration and demo seed. The pipeline's shape (stages, sources, scoring, service levels)
 * is data, so a different business reshapes its pipeline without touching code. Seed dates are
 * relative ("daysAgo") so the demo always looks current.
 */

export const stageSchema = z.object({
  id: slug,
  label: nonEmpty,
  hint: nonEmpty,
  /** Win probability used for the weighted forecast. */
  probability: ratio,
  kind: z.enum(['open', 'won', 'lost']),
});

const scoringCondition = z.discriminatedUnion('on', [
  /** A behaviour the visitor's browser recorded (see engine/runtime/events). */
  z.object({ on: z.literal('signal'), signal: slug }),
  /** An answer on the lead form. */
  z.object({ on: z.literal('field'), field: slug, equals: nonEmpty }),
  /** Estimated value at or above a threshold. */
  z.object({ on: z.literal('value'), atLeast: money }),
  /** Work-domain email rather than a free mailbox. */
  z.object({ on: z.literal('businessEmail') }),
  /** The lead gave a phone number. */
  z.object({ on: z.literal('phone') }),
]);

export const scoringRuleSchema = z.object({
  id: slug,
  label: nonEmpty,
  when: scoringCondition,
  points: z.number().int().min(-50).max(50),
});

const seedAccount = z.object({
  id: slug,
  name: nonEmpty,
  industry: nonEmpty,
  size: nonEmpty,
  location: nonEmpty,
});

const seedContact = z.object({
  id: slug,
  accountId: slug,
  name: nonEmpty,
  title: nonEmpty,
  email: z.string().email(),
  phone: nonEmpty.optional(),
});

const seedDeal = z.object({
  id: slug,
  accountId: slug,
  contactId: slug,
  title: nonEmpty,
  stage: slug,
  value: money,
  /** Monthly recurring value for care plans or retainers (counts toward MRR once won). */
  mrr: money.default(0),
  track: slug,
  source: slug,
  score: z.number().int().min(0).max(100),
  createdDaysAgo: z.number().int().nonnegative(),
  /** Days since last touch; drives stale-deal warnings. */
  touchedDaysAgo: z.number().int().nonnegative(),
  /** Days from now to expected close. Negative values are in the past. */
  closeInDays: z.number().int().optional(),
  /** For won or lost deals. */
  closedDaysAgo: z.number().int().nonnegative().optional(),
  lostReason: nonEmpty.optional(),
  summary: nonEmpty,
  packageIds: z.array(slug).default([]),
});

const seedActivity = z.object({
  dealId: slug,
  type: z.enum(['note', 'email', 'call', 'meeting', 'quote', 'system']),
  daysAgo: z.number().int().nonnegative(),
  text: nonEmpty,
});

const seedTask = z.object({
  dealId: slug.optional(),
  title: nonEmpty,
  /** Days from now; negative means overdue. */
  dueInDays: z.number().int(),
  done: z.boolean().default(false),
  priority: z.enum(['low', 'normal', 'high']).default('normal'),
});

export const crmSchema = z.object({
  stages: z.array(stageSchema).min(4),
  sources: z.array(z.object({ id: slug, label: nonEmpty })).min(1),
  lostReasons: z.array(nonEmpty).min(2),
  scoring: z.object({
    base: z.number().int().min(0).max(100),
    hot: z.number().int().min(1).max(100),
    warm: z.number().int().min(1).max(100),
    rules: z.array(scoringRuleSchema).min(1),
  }),
  service: z.object({
    /** A new lead should get a first reply within this many hours. */
    firstReplyHours: z.number().int().positive(),
    /** An open deal untouched this long is flagged stale. */
    staleDays: z.number().int().positive(),
  }),
  seed: z.object({
    accounts: z.array(seedAccount),
    contacts: z.array(seedContact),
    deals: z.array(seedDeal),
    activities: z.array(seedActivity),
    tasks: z.array(seedTask),
  }),
});

export type CrmConfig = z.infer<typeof crmSchema>;
export type Stage = z.infer<typeof stageSchema>;
export type ScoringRule = z.infer<typeof scoringRuleSchema>;
export type CrmSeed = CrmConfig['seed'];
export type SeedDeal = z.infer<typeof seedDeal>;
