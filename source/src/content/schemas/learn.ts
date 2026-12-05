import { z } from 'zod';
import { iconName, isoDate, nonEmpty, practiceIdSchema, slug } from './base';

/**
 * Catalog and learning-content schemas: tracks and services (copy), the solution finder, the
 * readiness assessment, the delivery process, the technology radar, articles and trust commitments.
 * Prices are deliberately absent here; see pricing.ts.
 */

export const trackSchema = z.object({
  id: slug,
  practice: practiceIdSchema,
  label: nonEmpty,
  tagline: nonEmpty,
  summary: nonEmpty,
  icon: iconName,
  /** Plain-language billing model shown beside the track name. */
  billing: nonEmpty,
  /** Who should start here; surfaced on the track page. */
  idealFor: z.array(nonEmpty).min(1),
});

export const serviceSchema = z.object({
  id: slug,
  track: slug,
  name: nonEmpty,
  summary: nonEmpty,
  /** One sentence naming the result the client walks away with. */
  outcome: nonEmpty,
  includes: z.array(nonEmpty).min(1),
});

export const catalogSchema = z.object({
  tracks: z.array(trackSchema).min(1),
  services: z.array(serviceSchema).min(1),
});

/* ---------------------------------------------------------------- solution finder */

const finderOption = z.object({
  id: slug,
  label: nonEmpty,
  hint: nonEmpty.optional(),
  icon: iconName.optional(),
  /** Score added to each listed package id when this option is chosen. */
  weights: z.record(slug, z.number()).default({}),
  /** Defaults this answer implies for the quote builder. */
  sets: z.object({ clarity: slug.optional(), urgency: slug.optional() }).default({}),
});

export const finderSchema = z.object({
  questions: z
    .array(
      z.object({
        id: slug,
        prompt: nonEmpty,
        hint: nonEmpty.optional(),
        options: z.array(finderOption).min(2),
      }),
    )
    .min(2),
  /** Recommended when nothing has been answered yet, so the hero is never empty. */
  fallback: slug,
});

/* ------------------------------------------------------------- readiness assessment */

export const assessmentSchema = z.object({
  dimensions: z.array(z.object({ id: slug, label: nonEmpty, summary: nonEmpty })).min(3),
  questions: z
    .array(
      z.object({
        id: slug,
        dimension: slug,
        prompt: nonEmpty,
        /** Exactly four answers, ordered from least to most mature (scores 0 to 3). */
        options: z.array(nonEmpty).length(4),
      }),
    )
    .min(6),
  levels: z
    .array(z.object({ id: slug, label: nonEmpty, min: z.number().min(0).max(100), summary: nonEmpty }))
    .min(3),
  /** What to do next when this dimension is the weakest. */
  nextSteps: z.array(
    z.object({ dimension: slug, packageId: slug, headline: nonEmpty, body: nonEmpty }),
  ),
});

/* ------------------------------------------------------------------------- process */

export const processSchema = z.object({
  phases: z
    .array(
      z.object({
        id: slug,
        label: nonEmpty,
        summary: nonEmpty,
        /** Share of total effort. Phases must sum to 1. */
        weight: z.number().positive().max(1),
        activities: z.array(nonEmpty).min(1),
        deliverables: z.array(nonEmpty).min(1),
        clientRole: nonEmpty,
        /** The acceptance test that closes the phase. */
        gate: nonEmpty,
        icon: iconName,
      }),
    )
    .min(3),
});

/* ---------------------------------------------------------------------- tech radar */

export const radarSchema = z.object({
  rings: z
    .array(z.object({ id: slug, label: nonEmpty, description: nonEmpty }))
    .min(3),
  quadrants: z.array(z.object({ id: slug, label: nonEmpty })).length(4),
  items: z.array(
    z.object({
      id: slug,
      label: nonEmpty,
      quadrant: slug,
      ring: slug,
      note: nonEmpty,
    }),
  ),
});

/* --------------------------------------------------------------------------- insights */

const block = z.discriminatedUnion('type', [
  z.object({ type: z.literal('p'), text: nonEmpty }),
  z.object({ type: z.literal('h2'), text: nonEmpty }),
  z.object({ type: z.literal('ul'), items: z.array(nonEmpty).min(1) }),
  z.object({ type: z.literal('callout'), title: nonEmpty, text: nonEmpty }),
]);

export const articleSchema = z.object({
  id: slug,
  title: nonEmpty,
  summary: nonEmpty,
  date: isoDate,
  readingMinutes: z.number().int().positive(),
  tags: z.array(nonEmpty).min(1),
  /** Track this article supports, used for "related" links. */
  track: slug.optional(),
  body: z.array(block).min(3),
});

/* ------------------------------------------------------------------------------ trust */

export const trustSchema = z.object({
  commitments: z
    .array(
      z.object({
        id: slug,
        icon: iconName,
        title: nonEmpty,
        body: nonEmpty,
        points: z.array(nonEmpty).min(1),
      }),
    )
    .min(3),
  ownership: z.array(z.object({ label: nonEmpty, value: nonEmpty })).min(2),
  disclosure: nonEmpty,
});

export type Track = z.infer<typeof trackSchema>;
export type Service = z.infer<typeof serviceSchema>;
export type Catalog = z.infer<typeof catalogSchema>;
export type Finder = z.infer<typeof finderSchema>;
export type FinderQuestion = Finder['questions'][number];
export type Assessment = z.infer<typeof assessmentSchema>;
export type Process = z.infer<typeof processSchema>;
export type ProcessPhase = Process['phases'][number];
export type Radar = z.infer<typeof radarSchema>;
export type RadarItem = Radar['items'][number];
export type Article = z.infer<typeof articleSchema>;
export type ArticleBlock = z.infer<typeof block>;
export type Trust = z.infer<typeof trustSchema>;
