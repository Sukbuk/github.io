import { z } from 'zod';

/**
 * Content schemas. These are the single source of truth: every TypeScript type used by the site is
 * derived from them with z.infer, so types can never drift from the data. `npm run check:content`
 * validates the JSON against them and fails the build on any problem.
 *
 * Editing guide: add content by editing the JSON files in this folder. The only reason to touch this
 * file is to introduce a genuinely new kind of field.
 */

const nonEmpty = z.string().trim().min(1);
/** Calendar month, e.g. "2022-05". */
const yearMonth = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'use YYYY-MM');
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'use kebab-case');

export const practiceIdSchema = z.enum(['consulting', 'coaching']);
export type PracticeId = z.infer<typeof practiceIdSchema>;

/** Controlled vocabularies, so a typo cannot silently create a phantom filter. */
export const taxonomySchema = z.object({
  industry: z.array(nonEmpty).min(1),
  platform: z.array(nonEmpty).min(1),
  engagement: z.array(nonEmpty).min(1),
});

export const practiceSchema = z.object({
  id: practiceIdSchema,
  label: nonEmpty,
  /** One line naming what this practice does, used as a section heading. */
  headline: nonEmpty,
  summary: nonEmpty,
  cta: z.object({ label: nonEmpty, to: nonEmpty }),
  /** Draft practices are hidden everywhere: no nav entry, no route, no section. */
  draft: z.boolean().default(false),
});

export const siteSchema = z.object({
  name: nonEmpty,
  title: nonEmpty,
  tagline: nonEmpty,
  email: z.string().email(),
  phone: nonEmpty,
  location: nonEmpty,
  remote: z.boolean(),
  bio: nonEmpty,
  summary: nonEmpty,
  /** Current technology focus, shown in the home title block. */
  focus: z.array(nonEmpty).min(1),
  strengths: z.array(nonEmpty).min(1),
  social: z.object({ linkedin: z.string().url() }),
  seo: z.object({
    url: z.string().url(),
    defaultTitle: nonEmpty,
    description: nonEmpty,
  }),
  practices: z.array(practiceSchema).min(1),
  /** Narrative pillars shown on the home page. */
  pillars: z
    .array(z.object({ id: slug, label: nonEmpty, body: nonEmpty }))
    .min(1),
});

export const experienceSchema = z.object({
  id: slug,
  company: nonEmpty,
  /** Shown as "(formerly X)" where a company has been renamed. */
  formerly: nonEmpty.optional(),
  position: nonEmpty,
  location: nonEmpty,
  type: nonEmpty,
  startDate: yearMonth,
  endDate: yearMonth.nullable(),
  current: z.boolean(),
  description: nonEmpty,
  highlights: z.array(nonEmpty).min(1),
  skills: z.array(nonEmpty).min(1),
});

export const projectSchema = z.object({
  id: slug,
  title: nonEmpty,
  subtitle: nonEmpty,
  company: nonEmpty,
  date: nonEmpty,
  practice: practiceIdSchema,
  challenge: nonEmpty,
  solution: nonEmpty,
  outcome: nonEmpty,
  impact: nonEmpty,
  technologies: z.array(nonEmpty).min(1),
  highlights: z.array(nonEmpty).min(1),
  industry: nonEmpty,
  platform: z.array(nonEmpty).min(1),
  engagement: nonEmpty,
  /** Headline readout. Must be a sourced figure or a plain status word, never an estimate. */
  metric: z.object({ value: nonEmpty, label: nonEmpty }),
});

export const serviceSchema = z.object({
  id: slug,
  practice: practiceIdSchema,
  name: nonEmpty,
  /** Ordering within a practice; shown as "Tier 01". Must be unique per practice. */
  tier: z.number().int().positive(),
  priceRange: nonEmpty,
  summary: nonEmpty,
  includes: z.array(nonEmpty).min(1),
});

export const skillLevelSchema = z.enum(['expert', 'proficient', 'familiar']);
export type SkillLevel = z.infer<typeof skillLevelSchema>;

export const skillCategorySchema = z.object({
  name: nonEmpty,
  skills: z
    .array(z.object({ name: nonEmpty, level: skillLevelSchema, years: z.number().int().positive() }))
    .min(1),
});

export const credentialSchema = z.object({
  id: slug,
  kind: z.enum(['education', 'certification']),
  title: nonEmpty,
  issuer: nonEmpty,
  /** Omitted where the source does not state one (e.g. a degree with no recorded month). */
  date: yearMonth.optional(),
  note: nonEmpty.optional(),
});

export const faqSchema = z.object({ q: nonEmpty, a: nonEmpty });

export type Site = z.infer<typeof siteSchema>;
export type Practice = z.infer<typeof practiceSchema>;
export type Taxonomy = z.infer<typeof taxonomySchema>;
export type Experience = z.infer<typeof experienceSchema>;
export type Project = z.infer<typeof projectSchema>;
export type Service = z.infer<typeof serviceSchema>;
export type SkillCategory = z.infer<typeof skillCategorySchema>;
export type Credential = z.infer<typeof credentialSchema>;
export type Faq = z.infer<typeof faqSchema>;
