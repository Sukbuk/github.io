import { content } from '../../../source/src/content';
import { SIGNALS } from '../../../source/src/engine/runtime/signals';
import { scoreLead } from '../../../source/src/engine/leads/score';
import type { CrmConfig } from '../../../source/src/content/schema';

const { crm } = content;

const input = (over: Partial<Parameters<typeof scoreLead>[1]> = {}): Parameters<typeof scoreLead>[1] => ({
  email: 'someone@gmail.com',
  fields: {},
  signals: [],
  ...over,
});

const withScoring = (scoring: Partial<CrmConfig['scoring']>): CrmConfig => ({ ...crm, scoring: { ...crm.scoring, ...scoring } });

describe('scoreLead against the real CRM rules', () => {
  it('adds up a hot lead: 20 base + 15 + 6 + 12 + 10 + 10 + 10 + 5 = 88', () => {
    const result = scoreLead(crm, {
      email: 'ada@analytical.io',
      phone: '+1 555 123 4567',
      fields: { timeline: 'this-quarter', budget: '15k-50k' },
      signals: ['quote-built', 'pricing-viewed'],
      estimate: { expected: 45000, low: 38000, high: 52000, mrr: 0 },
    });
    expect(result.score).toBe(88);
    expect(result.band).toBe('hot');
    expect(result.reasons).toEqual([
      { id: 'built-quote', label: 'Built a quote', points: 15 },
      { id: 'viewed-pricing', label: 'Viewed pricing', points: 6 },
      { id: 'this-quarter', label: 'Wants to start this quarter', points: 12 },
      { id: 'mid-budget', label: 'Budget $15,000 to $50,000', points: 10 },
      { id: 'large-estimate', label: 'Estimate above $40,000', points: 10 },
      { id: 'work-email', label: 'Work email address', points: 10 },
      { id: 'gave-phone', label: 'Shared a phone number', points: 5 },
    ]);
  });

  it('scores a warm lead: 20 + 6 + 12 + 10 + 5 = 53', () => {
    const result = scoreLead(crm, input({ email: 'a@acme.com', phone: '5551234567', fields: { timeline: 'this-quarter' }, signals: ['pricing-viewed'] }));
    expect(result.score).toBe(53);
    expect(result.band).toBe('warm');
  });

  it('leaves a lead with nothing going for it at the base score', () => {
    const result = scoreLead(crm, input());
    expect(result).toEqual({ score: crm.scoring.base, band: 'cold', reasons: [] });
  });

  it('subtracts for negative signals: 20 - 8 - 10 = 2', () => {
    const result = scoreLead(crm, input({ fields: { timeline: 'exploring', budget: 'under-5k' } }));
    expect(result.score).toBe(2);
    expect(result.band).toBe('cold');
    expect(result.reasons.map((r) => r.points)).toEqual([-8, -10]);
  });

  it('counts recurring revenue as a year toward the value rule', () => {
    const score = (expected: number, mrr: number) =>
      scoreLead(crm, input({ estimate: { expected, low: expected, high: expected, mrr } })).reasons.some((r) => r.id === 'large-estimate');
    expect(score(30000, 1000)).toBe(true);
    expect(score(30000, 833)).toBe(false);
    expect(score(40000, 0)).toBe(true);
    expect(score(39999, 0)).toBe(false);
    expect(scoreLead(crm, input()).reasons.some((r) => r.id === 'large-estimate')).toBe(false);
  });

  it('matches answers exactly and ignores inherited object keys', () => {
    expect(scoreLead(crm, input({ fields: { timeline: 'This-Quarter' } })).reasons).toEqual([]);
    expect(scoreLead(crm, input({ fields: { budget: 'this-quarter' } })).reasons).toEqual([]);
    expect(scoreLead(crm, input({ fields: { toString: 'x', constructor: 'y' } })).reasons).toEqual([]);
  });

  it('treats a blank phone as no phone', () => {
    expect(scoreLead(crm, input({ phone: '  ' })).reasons).toEqual([]);
  });

  it('only rewards behaviours the rules know about', () => {
    expect(scoreLead(crm, input({ signals: ['return-visit', 'not-a-signal'] })).score).toBe(crm.scoring.base);
  });

  it('refers to real signals in every signal rule (content check)', () => {
    const known: readonly string[] = SIGNALS;
    for (const rule of crm.scoring.rules) {
      if (rule.when.on === 'signal') expect(known, rule.id).toContain(rule.when.signal);
    }
  });
});

describe('scoreLead bands and clamping', () => {
  const rules = [{ id: 'plus', label: 'Plus', when: { on: 'phone' as const }, points: 50 }, { id: 'minus', label: 'Minus', when: { on: 'businessEmail' as const }, points: -50 }];

  it('uses hot and warm as inclusive lower bounds', () => {
    const at = (base: number) => scoreLead(withScoring({ base, hot: 70, warm: 45, rules: [] }), input()).band;
    expect(at(70)).toBe('hot');
    expect(at(69)).toBe('warm');
    expect(at(45)).toBe('warm');
    expect(at(44)).toBe('cold');
  });

  it('clamps at 100', () => {
    const result = scoreLead(withScoring({ base: 90, rules }), input({ phone: '5551234567' }));
    expect(result.score).toBe(100);
    expect(result.band).toBe('hot');
    expect(result.reasons).toEqual([{ id: 'plus', label: 'Plus', points: 50 }]);
  });

  it('clamps at 0', () => {
    const result = scoreLead(withScoring({ base: 10, rules }), input({ email: 'a@acme.com' }));
    expect(result.score).toBe(0);
    expect(result.band).toBe('cold');
  });
});
