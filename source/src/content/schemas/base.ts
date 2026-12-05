import { z } from 'zod';

/** Shared building blocks for schemas in this directory. */
export const nonEmpty = z.string().trim().min(1);
/** Calendar month, e.g. "2022-05". */
export const yearMonth = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'use YYYY-MM');
/** Calendar day, e.g. "2027-01-11". */
export const isoDate = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, 'use YYYY-MM-DD');
export const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'use kebab-case');
export const money = z.number().int().nonnegative();
export const ratio = z.number().min(0).max(1);

export const practiceIdSchema = z.enum(['consulting', 'coaching']);
export type PracticeId = z.infer<typeof practiceIdSchema>;

/** Icon names are checked against the icon set by validate.ts, so a typo fails the build. */
export const iconName = nonEmpty;
