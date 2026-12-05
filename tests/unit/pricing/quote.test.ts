import { content } from '../../../source/src/content';
import { defaultSelection, priceQuote, type Quote, type QuoteContext } from '../../../source/src/engine/pricing';

const { pricing } = content;
const ctx: QuoteContext = {
  now: new Date('2026-11-30T12:00:00Z'),
  nextStart: content.engine.capacity.nextStart,
  process: content.process,
};

const sel = (id: string, overrides = {}) => defaultSelection(pricing, id, overrides);
const quoteOf = (...items: ReturnType<typeof sel>[]): Quote => ({ items });
const price = (quote: Quote) => priceQuote(pricing, quote, ctx);

describe('priceQuote totals', () => {
  it('prices a discovery sprint with a launchpad, crediting the sprint once', () => {
    const q = price(quoteOf(sel('discovery-sprint'), sel('launchpad')));
    expect(q.items.map((i) => i.packageId)).toEqual(['discovery-sprint', 'launchpad']);
    expect(q.credits).toEqual([
      { bundleId: 'discover-then-build', label: 'Discovery credit', amount: -5000, appliesTo: 'discovery-sprint' },
    ]);
    expect(q.oneTime).toEqual({ low: 13800, expected: 15000, high: 16200 });
    expect(q.monthly).toBe(0);
    expect(q.firstYear).toBe(15000);
    expect(q.weeks).toEqual({ min: 7, max: 8.5 });
    expect(q.hours).toEqual({ low: 108, high: 122 });
    expect(q.hasCustom).toBe(false);
    expect(q.warnings).toEqual([]);
  });

  it('adds up items that run back to back', () => {
    const q = price(quoteOf(sel('launchpad'), sel('architecture-review')));
    expect(q.weeks).toEqual({ min: 8, max: 8.5 });
    expect(q.oneTime.expected).toBe(22500);
  });

  it('sums subscriptions into monthly and first-year figures, leaving their hours out of project hours', () => {
    const q = price(quoteOf(sel('launchpad'), sel('care-growth', { term: 12 }), sel('care-essential')));
    expect(q.monthly).toBe(2880 + 1200);
    expect(q.oneTime.expected).toBe(15000);
    expect(q.firstYear).toBe(15000 + (2880 + 1200) * 12);
    expect(q.weeks).toEqual({ min: 6, max: 6.5 });
    expect(q.hours).toEqual({ low: 79, high: 93 });
  });

  it('prices a subscription-only quote with no duration', () => {
    const q = price(quoteOf(sel('care-scale', { term: 6 })));
    expect(q).toMatchObject({ monthly: 7125, firstYear: 85500, weeks: null, timeline: [], hours: { low: 0, high: 0 } });
    expect(q.oneTime).toEqual({ low: 0, expected: 0, high: 0 });
    expect(q.launch).toBe(q.start);
  });

  it('returns zeros for an empty quote', () => {
    const q = price({ items: [] });
    expect(q).toMatchObject({ items: [], credits: [], monthly: 0, firstYear: 0, weeks: null, hasCustom: false });
    expect(q.oneTime).toEqual({ low: 0, expected: 0, high: 0 });
  });

  it('does not change the quote it is given', () => {
    const quote = quoteOf(sel('discovery-sprint', { addOns: ['docs-pack'] }), sel('launchpad'));
    const before = JSON.stringify(quote);
    price(quote);
    expect(JSON.stringify(quote)).toBe(before);
  });
});

describe('bundle credit', () => {
  it('applies only when the credit package is paired with one of its partners', () => {
    const alone = price(quoteOf(sel('discovery-sprint')));
    expect(alone.credits).toEqual([]);
    expect(alone.oneTime.expected).toBe(5000);
    expect(alone.warnings[0]).toMatch(/^Discovery credit applies only when Discovery sprint is quoted together with Launchpad/);

    const unrelated = price(quoteOf(sel('discovery-sprint'), sel('care-growth')));
    expect(unrelated.credits).toEqual([]);
    expect(unrelated.warnings).toHaveLength(1);

    const partnerOnly = price(quoteOf(sel('launchpad')));
    expect(partnerOnly.credits).toEqual([]);
    expect(partnerOnly.warnings).toEqual([]);
  });

  it('applies each bundle at most once', () => {
    const many = price(quoteOf(
      sel('discovery-sprint'), sel('discovery-sprint'), sel('launchpad'), sel('automation-integration'), sel('custom-platform'),
    ));
    expect(many.credits).toHaveLength(1);
    expect(many.credits[0].amount).toBe(-5000);
  });

  it('credits the package fee only, never its add-ons', () => {
    const q = price(quoteOf(sel('discovery-sprint', { addOns: ['docs-pack'] }), sel('launchpad')));
    expect(q.credits[0].amount).toBe(-5000);
    expect(q.oneTime.expected).toBe(6800 + 15000 - 5000);
  });

  it('credits what the client actually pays after the prepay discount', () => {
    const q = price(quoteOf(sel('discovery-sprint', { payment: 'prepay' }), sel('launchpad')));
    expect(q.credits[0].amount).toBe(-4750);
    expect(q.oneTime.expected).toBe(15000);
  });

  it('shifts low, expected and high equally and leaves weeks alone', () => {
    const paired = price(quoteOf(sel('discovery-sprint'), sel('launchpad')));
    const solo = price(quoteOf(sel('launchpad')));
    expect(paired.oneTime.expected - solo.oneTime.expected).toBe(0);
    expect(paired.oneTime.low - solo.oneTime.low).toBe(0);
    expect(paired.oneTime.high - solo.oneTime.high).toBe(0);
    expect(paired.weeks).toEqual({ min: 7, max: 8.5 });
  });
});

describe('custom and unknown items', () => {
  it('flags custom scope and keeps it out of every total', () => {
    const q = price(quoteOf(sel('launchpad'), sel('strategic-advisory')));
    expect(q.hasCustom).toBe(true);
    expect(q.items[1].contact).toBe(true);
    expect(q.oneTime.expected).toBe(15000);
    expect(q.warnings).toEqual(['Strategic advisory is scoped with you on a call and is not included in these totals.']);
  });

  it('reports a custom-only quote as having no duration', () => {
    const q = price(quoteOf(sel('strategic-advisory')));
    expect(q).toMatchObject({ weeks: null, timeline: [], hasCustom: true, launch: q.start });
    expect(q.oneTime.expected).toBe(0);
  });

  it('drops items for unknown packages with a warning', () => {
    const q = price({ items: [{ ...sel('launchpad'), packageId: 'nope' }, sel('launchpad')] });
    expect(q.items).toHaveLength(1);
    expect(q.warnings).toEqual(['Package "nope" is not available and was left out.']);
  });

  it('repairs a malformed selection instead of failing', () => {
    const q = price({ items: [{ packageId: 'launchpad', drivers: { integrations: 999 }, addOns: ['x'] } as never] });
    expect(q.items[0].lines.find((l) => l.id === 'driver:integrations')?.amount).toBe(7 * 3500);
  });
});

describe('quote dates', () => {
  it('starts on the next available Monday and goes live when the launch phase ends, before the support phase', () => {
    const q = price(quoteOf(sel('discovery-sprint'), sel('launchpad')));
    expect(q.start).toBe('2027-01-11');
    expect(q.timeline).toHaveLength(content.process.phases.length);
    expect(q.timeline[0].startDate).toBe(q.start);
    // midpoint of 7-8.5 weeks is 7.75 weeks; the support phase is the last 8% of it
    expect(q.timeline.at(-1)?.endWeek).toBe(7.75);
    expect(q.timeline.at(-1)?.endDate).toBe('2027-03-06');
    const launchPhase = q.timeline.find((p) => p.id === 'launch');
    expect(q.launch).toBe(launchPhase?.endDate);
    expect(q.launch < '2027-03-06').toBe(true);
  });

  it('is valid for pricing.validDays from today', () => {
    expect(price(quoteOf(sel('launchpad'))).validUntil).toBe('2026-12-30');
  });
});
