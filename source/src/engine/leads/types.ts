/** What the contact form and the quote page hand to the lead pipeline. */
export interface LeadInput {
  name: string;
  email: string;
  phone?: string;
  company?: string;
  message: string;
  /** Package or track ids the visitor showed interest in. */
  interest: string[];
  /** Answers to optional qualifying questions, e.g. `{ timeline: 'this-quarter', budget: '15k-50k' }`. */
  fields: Record<string, string>;
  /** Encoded quote selection (see engine/pricing codec), when the lead came from the quote builder. */
  quote?: string;
  /** Price estimate in USD at the time of submission. `mrr` is the monthly recurring part. */
  estimate?: { expected: number; low: number; high: number; mrr: number };
  /** Behaviours recorded in this browser (see engine/runtime/signals). */
  signals: string[];
  /** Path the visitor submitted from. */
  page: string;
  /** Honeypot: real visitors never fill this in. */
  website?: string;
}

export type LeadBand = 'hot' | 'warm' | 'cold';

export interface ScoreReason {
  id: string;
  label: string;
  points: number;
}

/** A lead after it has been scored and stamped. Safe to store, encode as a token, and import into the CRM. */
export interface Lead extends Omit<LeadInput, 'website'> {
  id: string;
  /** ISO timestamp. */
  createdAt: string;
  /** A CRM source id, e.g. "website" or "quote-builder". */
  source: string;
  score: number;
  band: LeadBand;
  reasons: ScoreReason[];
}
