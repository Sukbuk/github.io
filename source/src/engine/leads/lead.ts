import type { CrmConfig } from '../../content/schema';
import type { Lead, LeadInput } from './types';
import { scoreLead } from './score';

export interface LeadContext {
  now: Date;
  newId: () => string;
  /** A CRM source id. Defaults to the quote or contact form source depending on the input. */
  source?: string;
}

/** Scores the input and stamps it with an id, a timestamp and a source. The honeypot field is never copied. */
export function createLead(crm: CrmConfig, input: LeadInput, ctx: LeadContext): Lead {
  const { score, band, reasons } = scoreLead(crm, input);
  const lead: Lead = {
    id: ctx.newId(),
    createdAt: ctx.now.toISOString(),
    source: ctx.source ?? (input.quote ? 'website-quote' : 'website-contact'),
    name: input.name,
    email: input.email,
    message: input.message,
    interest: [...input.interest],
    fields: { ...input.fields },
    signals: [...input.signals],
    page: input.page,
    score,
    band,
    reasons,
  };
  if (input.phone) lead.phone = input.phone;
  if (input.company) lead.company = input.company;
  if (input.quote) lead.quote = input.quote;
  if (input.estimate) lead.estimate = { ...input.estimate };
  return lead;
}

let counter = 0;

/** Browser-side id source: a UUID where crypto provides one, otherwise a timestamp plus a per-page counter. */
export function defaultNewId(): string {
  try {
    const uuid = globalThis.crypto?.randomUUID?.();
    if (uuid) return uuid;
  } catch {
    // randomUUID can throw outside secure contexts; fall through to the fallback.
  }
  counter += 1;
  return `lead-${Date.now().toString(36)}-${counter.toString(36)}`;
}
