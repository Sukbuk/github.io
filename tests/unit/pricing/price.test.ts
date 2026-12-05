import { content } from '../../../source/src/content';
import {
  defaultSelection, normalizeSelection, priceItem, tryNormalize,
  type ItemPrice, type PriceLine, type Selection,
} from '../../../source/src/engine/pricing';

const { pricing } = content;

const sum = (lines: PriceLine[]) => lines.reduce((total, line) => total + line.amount, 0);
const price = (packageId: string, overrides: Partial<Selection> = {}) =>
  priceItem(pricing, defaultSelection(pricing, packageId, overrides));

function numbersIn(value: unknown): number[] {
  if (typeof value === 'number') return [value];
  if (Array.isArray(value)) return value.flatMap(numbersIn);
  if (value && typeof value === 'object') return Object.values(value).flatMap(numbersIn);
  return [];
}

describe('default selection', () => {
  it('starts every driver at its included quantity or first option and picks the neutral choices', () => {
    expect(defaultSelection(pricing, 'launchpad')).toEqual({
      packageId: 'launchpad',
      drivers: { integrations: 1, roles: 2, surfaces: 1, data: 'none', compliance: 'standard' },
      clarity: 'defined',
      urgency: 'standard',
      payment: 'milestones',
      term: 3,
      addOns: [],
    });
  });

  it('merges partial driver overrides over the defaults and repairs them', () => {
    const sel = defaultSelection(pricing, 'launchpad', { drivers: { integrations: 4 }, term: 12 });
    expect(sel.drivers).toEqual({ integrations: 4, roles: 2, surfaces: 1, data: 'none', compliance: 'standard' });
    expect(sel.term).toBe(3);
  });
});

describe('normalizeSelection', () => {
  const launchpad = (patch: Record<string, unknown>) =>
    normalizeSelection(pricing, { packageId: 'launchpad', ...patch } as never);

  it('clamps counts to whole numbers within [0, max]', () => {
    expect(launchpad({ drivers: { integrations: 99 } }).drivers.integrations).toBe(8);
    expect(launchpad({ drivers: { integrations: -3 } }).drivers.integrations).toBe(0);
    expect(launchpad({ drivers: { integrations: 2.6 } }).drivers.integrations).toBe(3);
    expect(launchpad({ drivers: { integrations: '4' } }).drivers.integrations).toBe(4);
    expect(launchpad({ drivers: { integrations: Infinity } }).drivers.integrations).toBe(8);
  });

  it('treats unusable values as missing', () => {
    const sel = launchpad({
      drivers: { integrations: NaN, roles: 'many', surfaces: {}, data: 'enormous', compliance: 7, bogus: 1, constructor: 5 },
      clarity: 'vague', urgency: 3, payment: null, term: 'soon', addOns: 'ci-cd',
    });
    expect(sel).toEqual(defaultSelection(pricing, 'launchpad'));
  });

  it('keeps valid select options and drops unknown, repeated and not-allowed add-ons', () => {
    const sel = launchpad({ drivers: { data: 'heavy' }, addOns: ['ci-cd', 'nope', 'ci-cd', 'docs-pack', 7] });
    expect(sel.drivers.data).toBe('heavy');
    expect(sel.addOns).toEqual(['ci-cd', 'docs-pack']);
    expect(normalizeSelection(pricing, { packageId: 'discovery-sprint', addOns: ['ci-cd', 'docs-pack'] }).addOns).toEqual(['docs-pack']);
    expect(normalizeSelection(pricing, { packageId: 'care-growth', addOns: ['docs-pack'] }).addOns).toEqual([]);
  });

  it('accepts a term only for subscriptions, and only a listed one', () => {
    expect(normalizeSelection(pricing, { packageId: 'care-growth', term: 12 }).term).toBe(12);
    expect(normalizeSelection(pricing, { packageId: 'care-growth', term: 5 }).term).toBe(3);
    expect(normalizeSelection(pricing, { packageId: 'launchpad', term: 12 }).term).toBe(3);
  });

  it('is idempotent and does not throw for an unknown package', () => {
    const once = launchpad({ drivers: { integrations: 99 }, addOns: ['ci-cd'] });
    expect(normalizeSelection(pricing, once)).toEqual(once);
    expect(normalizeSelection(pricing, { packageId: 'nope', addOns: ['ci-cd'] })).toMatchObject({ packageId: 'nope', drivers: {}, addOns: [] });
    expect(tryNormalize(pricing, { packageId: 'nope' })).toBeNull();
    expect(tryNormalize(pricing, { packageId: 'launchpad' })).not.toBeNull();
  });
});

describe('fixed packages', () => {
  it('price exactly, with the package weeks', () => {
    const item = price('discovery-sprint');
    expect(item).toMatchObject({
      kind: 'fixed', label: 'Discovery sprint', contact: false, rounded: false, addOnTotal: 0, monthly: null,
      oneTime: { low: 5000, expected: 5000, high: 5000 },
      weeks: { min: 1, max: 2 },
      hours: { low: 29, high: 29 },
    });
    expect(item.lines).toEqual([{ id: 'base', label: 'Discovery sprint', amount: 5000, kind: 'base' }]);
  });

  it('ignore clarity and urgency', () => {
    const item = price('discovery-sprint', { clarity: 'exploratory', urgency: 'accelerated' });
    expect(item.oneTime).toEqual({ low: 5000, expected: 5000, high: 5000 });
    expect(item.weeks).toEqual({ min: 1, max: 2 });
  });

  it('add allowed add-ons exactly, with their weeks', () => {
    const item = price('discovery-sprint', { addOns: ['docs-pack', 'security-review'] });
    expect(item.addOnTotal).toBe(6000);
    expect(item.oneTime?.expected).toBe(11000);
    expect(item.weeks).toEqual({ min: 2.5, max: 3.5 });
    expect(sum(item.lines)).toBe(11000);
  });

  it('take the prepay discount, which is exact because the price is a multiple of $50', () => {
    const item = price('adoption-sprint', { payment: 'prepay' });
    expect(item.oneTime).toEqual({ low: 7125, expected: 7125, high: 7125 });
    expect(item.lines.map((l) => [l.kind, l.amount])).toEqual([['base', 7500], ['discount', -375]]);
  });
});

describe('scoped packages', () => {
  it('price the base at default selections with the defined band', () => {
    const item = price('launchpad');
    expect(item.oneTime).toEqual({ low: 13800, expected: 15000, high: 16200 });
    expect(item.weeks).toEqual({ min: 6, max: 6.5 });
    expect(item.hours).toEqual({ low: 79, high: 93 });
    expect(item.rounded).toBe(true);
    expect(item.lines).toHaveLength(1);
  });

  it('add only the units beyond those included', () => {
    const item = price('architecture-review', { drivers: { systems: 5 } });
    expect(item.lines.map((l) => [l.id, l.amount])).toEqual([['base', 7500], ['driver:systems', 4500]]);
    expect(item.oneTime).toEqual({ low: 11040, expected: 12000, high: 12960 });
    expect(item.weeks).toEqual({ min: 3.5, max: 4 });
    expect(price('architecture-review', { drivers: { systems: 1 } }).oneTime?.expected).toBe(7500);
  });

  it('compose drivers, options, multipliers, prepay, rounding and add-ons into lines that sum to the total', () => {
    const item = price('launchpad', {
      drivers: { integrations: 4, roles: 5, surfaces: 2, data: 'heavy', compliance: 'hardened' },
      clarity: 'unknowns', urgency: 'accelerated', payment: 'prepay', addOns: ['ci-cd', 'security-review'],
    });
    expect(item.lines.map((l) => [l.id, l.kind, l.amount])).toEqual([
      ['base', 'base', 15000],
      ['driver:integrations', 'driver', 10500],
      ['driver:roles', 'driver', 3600],
      ['driver:surfaces', 'driver', 4500],
      ['driver:data', 'driver', 12000],
      ['driver:compliance', 'driver', 5500],
      ['clarity', 'multiplier', 10220],
      ['urgency', 'adjustment', 12264],
      ['payment', 'discount', -3679],
      ['rounding', 'adjustment', -5],
      ['addon:ci-cd', 'addon', 3500],
      ['addon:security-review', 'addon', 4200],
    ]);
    expect(item.oneTime).toEqual({ low: 67115, expected: 77600, high: 88085 });
    expect(sum(item.lines)).toBe(77600);
    expect(item.addOnTotal).toBe(7700);
    expect(item.weeks).toEqual({ min: 13, max: 16 });
    expect(item.hours).toEqual({ low: 384, high: 503 });
  });

  it('widen the band and raise the price as clarity drops', () => {
    expect(price('launchpad', { clarity: 'defined' }).oneTime).toEqual({ low: 13800, expected: 15000, high: 16200 });
    expect(price('launchpad', { clarity: 'unknowns' }).oneTime).toEqual({ low: 15300, expected: 18000, high: 20700 });
    expect(price('launchpad', { clarity: 'exploratory' }).oneTime).toEqual({ low: 16313, expected: 21750, high: 27188 });
    const lines = price('launchpad', { clarity: 'unknowns' }).lines;
    expect(lines[1]).toMatchObject({ id: 'clarity', kind: 'multiplier', amount: 3000 });
  });

  it('scale price and duration with urgency', () => {
    const flexible = price('launchpad', { urgency: 'flexible' });
    expect(flexible.oneTime?.expected).toBe(14250);
    expect(flexible.lines[1]).toMatchObject({ id: 'urgency', amount: -750 });
    expect(flexible.weeks).toEqual({ min: 7, max: 8 });

    const accelerated = price('launchpad', { urgency: 'accelerated' });
    expect(accelerated.oneTime?.expected).toBe(18000);
    expect(accelerated.weeks).toEqual({ min: 4.5, max: 5 });
  });

  it('apply prepay to the package only, never to add-ons', () => {
    const milestones = price('launchpad', { addOns: ['ci-cd'] });
    const prepay = price('launchpad', { addOns: ['ci-cd'], payment: 'prepay' });
    expect(milestones.oneTime?.expected).toBe(18500);
    expect(prepay.oneTime).toEqual({ low: 16610, expected: 17750, high: 18890 });
    expect(prepay.addOnTotal).toBe(3500);
    expect(prepay.lines.find((l) => l.kind === 'discount')?.amount).toBe(-750);
    expect(sum(prepay.lines)).toBe(17750);
  });

  it('add add-on weeks after the urgency factor and band add-ons into the range exactly', () => {
    const item = price('launchpad', { urgency: 'accelerated', addOns: ['security-review'] });
    // 6 * 0.75 + 1 = 5.5 weeks; min 5.5 * 0.96 = 5.28 -> 5.5, max 5.5 * 1.08 = 5.94 -> 6
    expect(item.weeks).toEqual({ min: 5.5, max: 6 });
    expect(item.oneTime).toEqual({ low: 16560 + 4200, expected: 22200, high: 19440 + 4200 });
  });

  it('keep the minimum duration at one week', () => {
    const tiny = {
      ...pricing,
      packages: pricing.packages.map((p) => (p.id === 'launchpad' && p.kind === 'scoped' ? { ...p, baseWeeks: 0.5 } : p)),
    };
    expect(priceItem(tiny, defaultSelection(tiny, 'launchpad')).weeks).toEqual({ min: 1, max: 1 });
  });

  it('keep every line summing to the expected price across all scoped packages and choices', () => {
    for (const pkg of pricing.packages.filter((p) => p.kind === 'scoped')) {
      for (const clarity of pricing.clarity) {
        for (const urgency of pricing.urgency) {
          for (const payment of pricing.payment) {
            const item = price(pkg.id, { clarity: clarity.id, urgency: urgency.id, payment: payment.id, addOns: pkg.addOns });
            const { low, expected, high } = item.oneTime as NonNullable<ItemPrice['oneTime']>;
            expect(sum(item.lines)).toBe(expected);
            expect(low).toBeLessThanOrEqual(expected);
            expect(high).toBeGreaterThanOrEqual(expected);
            expect((expected - item.addOnTotal) % 50).toBe(0);
          }
        }
      }
    }
  });
});

describe('subscriptions', () => {
  it('apply the term discount and report included hours and overage', () => {
    expect(price('care-growth').monthly).toEqual({
      amount: 3200, hours: 24, overageRate: 175, term: 3, termDiscount: 0, termTotal: 9600, monthlyAfterDiscount: 3200,
    });
    expect(price('care-growth', { term: 6 }).monthly).toMatchObject({ termDiscount: 0.05, monthlyAfterDiscount: 3040, termTotal: 18240 });
    const t12 = price('care-growth', { term: 12 });
    expect(t12.monthly).toMatchObject({ termDiscount: 0.1, monthlyAfterDiscount: 2880, termTotal: 34560 });
    expect(t12).toMatchObject({ kind: 'subscription', oneTime: null, weeks: null, hours: { low: 24, high: 24 }, contact: false });
    expect(sum(t12.lines)).toBe(2880);
    expect(t12.lines.map((l) => l.kind)).toEqual(['base', 'term']);
  });

  it('skip the discount when the package opts out', () => {
    const noDiscount = {
      ...pricing,
      packages: pricing.packages.map((p) => (p.id === 'care-growth' && p.kind === 'subscription' ? { ...p, termDiscounts: false } : p)),
    };
    const item = priceItem(noDiscount, defaultSelection(noDiscount, 'care-growth', { term: 12 }));
    expect(item.monthly).toMatchObject({ termDiscount: 0, monthlyAfterDiscount: 3200, termTotal: 38400 });
  });

  it('ignore add-ons the plan does not list', () => {
    const item = price('care-essential', { addOns: ['docs-pack'] });
    expect(item.addOnTotal).toBe(0);
    expect(item.oneTime).toBeNull();
  });

  it('round the discounted monthly price to whole dollars', () => {
    expect(price('enablement-retainer', { term: 6 }).monthly?.monthlyAfterDiscount).toBe(2660);
    const odd = {
      ...pricing,
      packages: pricing.packages.map((p) => (p.id === 'care-essential' && p.kind === 'subscription' ? { ...p, monthly: 1001 } : p)),
    };
    expect(priceItem(odd, defaultSelection(odd, 'care-essential', { term: 12 })).monthly?.monthlyAfterDiscount).toBe(901);
  });
});

describe('custom packages', () => {
  it('ask the visitor to get in touch and carry no numbers', () => {
    expect(price('strategic-advisory')).toEqual({
      packageId: 'strategic-advisory', kind: 'custom', label: 'Strategic advisory', lines: [],
      oneTime: null, monthly: null, weeks: null, hours: null, contact: true, addOnTotal: 0, rounded: false,
    });
  });
});

describe('every package', () => {
  it('prices at its default selection without NaN or Infinity', () => {
    for (const pkg of pricing.packages) {
      const item = price(pkg.id);
      expect(item.packageId).toBe(pkg.id);
      expect(numbersIn(item).every(Number.isFinite)).toBe(true);
    }
  });

  it('throws only for an unknown package', () => {
    expect(() => priceItem(pricing, { packageId: 'nope' })).toThrow(/nope/);
    expect(() =>
      priceItem(pricing, { packageId: 'launchpad', drivers: { integrations: NaN }, addOns: 'x' as never }),
    ).not.toThrow();
  });
});
