import { content } from '../../../source/src/content';
import { defaultSelection, priceQuote, proposalText, type Quote } from '../../../source/src/engine/pricing';

const { pricing } = content;
const ctx = { now: new Date('2026-11-30T12:00:00Z'), nextStart: '2027-01-11', process: content.process };
const sel = (id: string, overrides = {}) => defaultSelection(pricing, id, overrides);

const quote: Quote = {
  items: [
    sel('discovery-sprint'),
    sel('launchpad', { clarity: 'unknowns', addOns: ['ci-cd'] }),
    sel('care-growth', { term: 6 }),
    sel('strategic-advisory'),
  ],
};
const text = (q: Quote, p = pricing, who?: string) =>
  proposalText(p, q, priceQuote(p, q, ctx), { brand: 'Suko Studio', who });

describe('proposalText', () => {
  const out = text(quote, pricing, 'Acme Corp');

  it('names the brand and the client', () => {
    expect(out.split('\n')[0]).toBe('# Suko Studio proposal for Acme Corp');
    expect(text(quote).split('\n')[0]).toBe('# Suko Studio proposal');
  });

  it('itemises every package with its priced lines and choices', () => {
    expect(out).toContain('## 1. Discovery sprint');
    expect(out).toContain('## 2. Launchpad');
    expect(out).toContain('Scope: Some unknowns. Schedule: Standard. Payment: Milestones 30 / 40 / 30.');
    expect(out).toContain('- Launchpad base: $15,000');
    expect(out).toContain('- Scope clarity: Some unknowns (\u00d71.2): +$3,000');
    expect(out).toContain('- CI/CD and infrastructure as code (Adds 1 week): +$3,500');
    expect(out).toContain('- Term discount: 6 months (-5%): -$160');
    expect(out).toContain('Monthly: $3,040 on a 6-month term ($18,240 over the term).');
    expect(out).toContain('Includes 24 hours a month; extra work at $175 an hour.');
    expect(out).toContain('Scoped with you on a call. Not included in the totals below.');
  });

  it('shows the credit and totals, with the first-year assumption', () => {
    expect(out).toContain('- Discovery credit: -$5,000');
    expect(out).toContain('- One-time: $21,500 (estimate range $18,800 \u2013 $24,200)');
    expect(out).toContain('- Monthly: $3,040');
    expect(out).toContain('- First year: $57,980 (one-time plus 12 months of monthly fees)');
    expect(out).toContain('- Duration: 7.5\u201310 weeks');
    expect(out).toContain('- Plus custom scope, quoted separately.');
  });

  it('gives the timeline and how long the quote is valid', () => {
    expect(out).toContain('Start: Jan 11, 2027. Estimated finish:');
    expect(out).toContain('- Discover: Jan 11, 2027 to ');
    expect(out).toContain('Valid until Dec 30, 2026.');
  });

  it('carries the proposed-pricing disclaimer only while pricing is not approved', () => {
    expect(out).toContain('proposed pricing, confirmed in a written proposal');
    expect(text(quote, { ...pricing, status: 'approved' })).not.toContain('proposed pricing');
  });

  it('includes the credit warning when the sprint is quoted alone', () => {
    expect(text({ items: [sel('discovery-sprint')] })).toContain('- Discovery credit applies only when Discovery sprint');
  });
});
