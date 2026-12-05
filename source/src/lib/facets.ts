import type { Project } from '../content';

/** Facets are derived from project data, so adding a project adds its options automatically. */
export const FACETS = [
  { key: 'industry', label: 'Industry', values: (p: Project) => [p.industry] },
  { key: 'platform', label: 'Platform', values: (p: Project) => p.platform },
  { key: 'engagement', label: 'Engagement', values: (p: Project) => [p.engagement] },
] as const;

export type FacetKey = (typeof FACETS)[number]['key'];
export type Selection = Record<FacetKey, string[]>;
