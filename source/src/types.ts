export interface Project {
  id: string;
  title: string;
  subtitle: string;
  company: string;
  date: string;
  challenge: string;
  solution: string;
  outcome: string;
  impact: string;
  technologies: string[];
  highlights: string[];
  /** Facet fields: what the configurator filters on. */
  industry: string;
  platform: string[];
  engagement: string;
  /** Headline readout. Must be a real, sourced figure or a plain status word. */
  metric: { value: string; label: string };
}
