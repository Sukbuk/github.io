import { content } from '../../../source/src/content';
import { createLead } from '../../../source/src/engine/leads/lead';
import type { Lead, LeadInput } from '../../../source/src/engine/leads/types';

export const NOW = new Date('2026-03-04T15:30:00.000Z');

export const baseInput = (over: Partial<LeadInput> = {}): LeadInput => ({
  name: 'Ada Lovelace',
  email: 'ada@analytical.io',
  phone: '+1 (555) 123-4567',
  company: 'Analytical Engines Ltd',
  message: 'We want to automate our model review workflow across three offices.',
  interest: ['automation-sprint'],
  fields: { timeline: 'this-quarter', budget: '15k-50k' },
  signals: ['quote-built', 'pricing-viewed'],
  page: '/quote',
  estimate: { expected: 45000, low: 38000, high: 52000, mrr: 0 },
  quote: 'q1.abc',
  ...over,
});

export const makeLead = (over: Partial<LeadInput> = {}): Lead =>
  createLead(content.crm, baseInput(over), { now: NOW, newId: () => 'lead-1' });
