/**
 * Behaviours the visitor's browser can record. They feed lead scoring (crm.json scoring rules
 * refer to them by key) and the activity timeline. Kept in a Zod-free module so the browser
 * bundle can import it while validate.ts can check manifests against it.
 */
export const SIGNALS = [
  'pricing-viewed',
  'quote-built',
  'quote-shared',
  'finder-used',
  'readiness-completed',
  'roi-calculated',
  'article-read',
  'book-viewed',
  'return-visit',
] as const;

export type Signal = (typeof SIGNALS)[number];

export const isSignal = (value: string): value is Signal => (SIGNALS as readonly string[]).includes(value);
