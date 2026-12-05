import { content } from '../../content';
import {
  createLead, defaultNewId, deliverLead, validateLeadInput,
  type DeliveryResult, type DeliveryStatus, type Lead, type LeadErrors, type LeadInput, primaryOutcome,
} from '../leads';
import { activeSignals } from '../runtime/behavior';
import { behaviorStore } from './instances';

export type SubmitResult =
  | { ok: false; errors: LeadErrors }
  | { ok: true; lead: Lead; results: DeliveryResult[]; outcome: DeliveryStatus; handoff?: DeliveryResult };

/**
 * The single path every form takes: validate, score, stamp with what this browser has done, then hand
 * to each transport the manifest lists. Failures come back as results, never exceptions, so a form can
 * always tell the visitor what happened and what to do next.
 *
 * `handoff` is set when a transport only prepared something (a mail draft or an issue page): the UI
 * must offer it as a link, because nothing has been sent until the visitor opens it.
 */
export async function submitLead(input: Partial<LeadInput>, opts: { source?: string } = {}): Promise<SubmitResult> {
  const checked = validateLeadInput({ ...input, page: input.page ?? location.pathname });
  if (!checked.ok) return { ok: false, errors: checked.errors };

  const value: LeadInput = { ...checked.value, signals: input.signals ?? activeSignals(behaviorStore.get()) };
  const lead = createLead(content.crm, value, { now: new Date(), newId: defaultNewId, source: opts.source });

  // Bots fill the hidden field. Behave as if it worked, and keep nothing.
  if (input.website) {
    return { ok: true, lead, results: [{ transport: 'local', status: 'saved' }], outcome: 'saved' };
  }

  // Loaded here, not at the top, so the CRM engine stays out of the chunk of every page that has a form.
  const { ingestLocalLead } = await import('./crmStore');
  const results = await deliverLead(content.engine.leads.transports, lead, {
    saveLocal: ingestLocalLead,
    brand: content.site.name,
    responseTime: content.engine.leads.responseTime,
  });
  return {
    ok: true,
    lead,
    results,
    outcome: primaryOutcome(results),
    handoff: results.find((r) => r.status === 'prepared' && r.url),
  };
}
