import { content } from '../../../source/src/content';
import { createLead, defaultNewId } from '../../../source/src/engine/leads/lead';
import type { LeadInput } from '../../../source/src/engine/leads/types';
import { NOW, baseInput } from './fixtures';

const ctx = { now: NOW, newId: () => 'lead-42' };

describe('createLead', () => {
  it('scores, stamps and sources a quote lead', () => {
    const lead = createLead(content.crm, baseInput(), ctx);
    expect(lead).toMatchObject({
      id: 'lead-42',
      createdAt: '2026-03-04T15:30:00.000Z',
      source: 'website-quote',
      name: 'Ada Lovelace',
      score: 88,
      band: 'hot',
      page: '/quote',
    });
    expect(lead.reasons).toHaveLength(7);
  });

  it('defaults to the contact source when there is no quote, and honours an explicit source', () => {
    expect(createLead(content.crm, baseInput({ quote: undefined }), ctx).source).toBe('website-contact');
    expect(createLead(content.crm, baseInput(), { ...ctx, source: 'referral' }).source).toBe('referral');
  });

  it('never copies the honeypot field and does not alias the input', () => {
    const input: LeadInput = baseInput({ website: 'http://spam.example' });
    const lead = createLead(content.crm, input, ctx);
    expect('website' in lead).toBe(false);
    lead.interest.push('x');
    lead.fields.extra = 'x';
    expect(input.interest).toEqual(['automation-sprint']);
    expect(input.fields).not.toHaveProperty('extra');
  });

  it('leaves absent optional fields out', () => {
    const lead = createLead(content.crm, baseInput({ phone: undefined, company: undefined, quote: undefined, estimate: undefined }), ctx);
    for (const key of ['phone', 'company', 'quote', 'estimate']) expect(lead).not.toHaveProperty(key);
  });
});

describe('defaultNewId', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('uses a UUID when crypto provides one', () => {
    expect(defaultNewId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  });

  it('falls back to unique timestamp-and-counter ids without crypto', () => {
    vi.stubGlobal('crypto', undefined);
    const ids = new Set([defaultNewId(), defaultNewId(), defaultNewId()]);
    expect(ids.size).toBe(3);
    for (const id of ids) expect(id).toMatch(/^lead-[0-9a-z]+-[0-9a-z]+$/);
  });
});
