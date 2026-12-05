import { z } from 'zod';
import { isoDate, nonEmpty, slug } from './base';

/**
 * Engine manifest schema. This file is the contract between a business's configuration and the
 * engine: which features are on, which routes exist and what renders them, how navigation is
 * built, how leads leave the browser, when the owner is available, and which skins are offered.
 */

export const FEATURE_KEYS = [
  'palette', 'pricing', 'quote', 'toolkit', 'roi', 'readiness', 'radar', 'insights',
  'booking', 'trust', 'crm', 'capacityBadge', 'skins', 'demoLoop',
] as const;
export const featureKeySchema = z.enum(FEATURE_KEYS);
export type FeatureKey = z.infer<typeof featureKeySchema>;

/** Every page component the registry (src/engine/routes.ts) can render. */
export const PAGE_IDS = [
  'home', 'services', 'track', 'practice', 'pricing', 'quote', 'toolkit', 'roi', 'readiness',
  'radar', 'portfolio', 'insights', 'article', 'book', 'trust', 'resume', 'contact', 'crm',
] as const;
export const pageIdSchema = z.enum(PAGE_IDS);
export type PageId = z.infer<typeof pageIdSchema>;

const path = z.string().regex(/^\/[A-Za-z0-9\-_/:*]*$/, 'path must start with /');

export const routeSchema = z.object({
  path,
  page: pageIdSchema,
  /** Tab title and default link label. */
  title: nonEmpty,
  description: nonEmpty,
  /** Route exists only when this feature flag is on. */
  feature: featureKeySchema.optional(),
  /** For parameterised routes: which collection supplies the values, used by static emission. */
  expand: z.enum(['practices', 'tracks', 'articles']).optional(),
  /** Search engines are told to skip this route, and it stays out of the sitemap. */
  noindex: z.boolean().default(false),
  priority: z.number().min(0).max(1).default(0.5),
});

const navLink = z.object({
  label: nonEmpty,
  to: path,
  feature: featureKeySchema.optional(),
  hint: nonEmpty.optional(),
});

export const navSchema = z.object({
  primary: z.array(
    navLink.extend({
      /** A flyout; when `from` is set the children are generated from that collection. */
      from: z.enum(['tracks']).optional(),
    }),
  ),
  cta: z.object({ label: nonEmpty, to: path }),
  secondaryCta: z.object({ label: nonEmpty, to: path }),
  footer: z.array(z.object({ title: nonEmpty, links: z.array(navLink).min(1) })).min(1),
  /** Small-screen action bar pinned to the bottom of the viewport. */
  mobileBar: z.array(navLink.extend({ icon: nonEmpty })).max(4),
});

const transport = z.discriminatedUnion('type', [
  /** Saves to the console in this browser. The demo loop and the owner's own device both use it. */
  z.object({ type: z.literal('local') }),
  /** Opens the visitor's mail client with a prefilled message and a lead token. */
  z.object({ type: z.literal('mailto'), to: z.string().email() }),
  /** POSTs JSON to a form or automation endpoint (Formspree, Web3Forms, n8n, Zapier, your own). */
  z.object({ type: z.literal('webhook'), url: z.string().url() }),
  /** Opens a prefilled new-issue page on a (private) repo; the owner imports the token in the console. */
  z.object({ type: z.literal('github-issue'), repo: z.string().regex(/^[\w.-]+\/[\w.-]+$/), labels: z.array(nonEmpty).default([]) }),
]);

export const engineSchema = z.object({
  version: z.literal(1),
  brand: z.object({
    wordmark: nonEmpty,
    /** One line shown under the wordmark in the footer and palette. */
    descriptor: nonEmpty,
  }),
  features: z.object(Object.fromEntries(FEATURE_KEYS.map((k) => [k, z.boolean()])) as Record<FeatureKey, z.ZodBoolean>),
  routes: z.array(routeSchema).min(1),
  nav: navSchema,
  capacity: z.object({
    status: z.enum(['open', 'limited', 'waitlist']),
    label: nonEmpty,
    detail: nonEmpty,
    /** Earliest date new work can start; drives estimated launch dates in quotes. */
    nextStart: isoDate,
  }),
  scheduling: z.object({
    provider: z.enum(['native', 'link']),
    /** Used when provider is "link", e.g. a Calendly or Cal.com URL. */
    link: z.string().url().optional(),
    /** IANA time zone the working hours are expressed in. */
    timezone: nonEmpty,
    /** 0 = Sunday. */
    weekdays: z.array(z.number().int().min(0).max(6)).min(1),
    startHour: z.number().int().min(0).max(23),
    endHour: z.number().int().min(1).max(24),
    /** Hours of notice required before a slot can be requested. */
    leadHours: z.number().int().nonnegative(),
    horizonDays: z.number().int().positive(),
    blackout: z.array(isoDate).default([]),
    meetingTypes: z
      .array(z.object({ id: slug, label: nonEmpty, minutes: z.number().int().positive(), summary: nonEmpty }))
      .min(1),
  }),
  leads: z.object({
    transports: z.array(transport).min(1),
    /** What the form promises about reply time. Keep it true. */
    responseTime: nonEmpty,
    /**
     * Optional qualifying questions asked on the contact form. The answers land in `lead.fields`, which
     * the CRM scoring rules read, so every `field` rule must name a question and option listed here.
     */
    qualifiers: z.array(
      z.object({
        id: slug,
        label: nonEmpty,
        options: z.array(z.object({ id: slug, label: nonEmpty })).min(2),
      }),
    ),
  }),
  analytics: z.object({
    provider: z.enum(['none', 'plausible', 'goatcounter']),
    /** Plausible: the site domain. GoatCounter: the code (subdomain). */
    domain: nonEmpty.optional(),
  }),
  skins: z.object({
    default: slug,
    presets: z.array(z.object({ id: slug, label: nonEmpty })).min(1),
  }),
});

export type EngineManifest = z.infer<typeof engineSchema>;
export type Route = z.infer<typeof routeSchema>;
export type Transport = z.infer<typeof transport>;
export type Nav = z.infer<typeof navSchema>;
