import { content } from '../../../source/src/content';
import {
  decodeQuote, defaultSelection, encodeQuote, normalizeSelection, priceQuote,
  type Quote, type Selection,
} from '../../../source/src/engine/pricing';

const { pricing } = content;
const sel = (id: string, overrides: Partial<Selection> = {}) => defaultSelection(pricing, id, overrides);
const normalized = (quote: Quote): Quote => ({ items: quote.items.map((i) => normalizeSelection(pricing, i)) });
const token = (json: unknown) => `q1.${Buffer.from(JSON.stringify(json)).toString('base64url')}`;

const rich: Quote = {
  items: [
    sel('discovery-sprint', { addOns: ['docs-pack'], payment: 'prepay' }),
    sel('launchpad', {
      drivers: { integrations: 4, roles: 5, surfaces: 2, data: 'heavy', compliance: 'hardened' },
      clarity: 'exploratory', urgency: 'accelerated', addOns: ['ci-cd', 'security-review'],
    }),
    sel('care-growth', { term: 12 }),
    sel('strategic-advisory'),
  ],
};

describe('encodeQuote and decodeQuote', () => {
  it('round-trips to the normalised quote', () => {
    for (const quote of [rich, { items: [sel('launchpad')] }, { items: [sel('care-essential', { term: 6 })] }]) {
      expect(decodeQuote(pricing, encodeQuote(quote))).toEqual(normalized(quote));
    }
  });

  it('round-trips a quote that needed repair, and prices identically afterwards', () => {
    const messy = { items: [{ packageId: 'launchpad', drivers: { integrations: 99, roles: -2 }, addOns: ['ci-cd', 'ci-cd', 'bogus'] }] } as unknown as Quote;
    const decoded = decodeQuote(pricing, encodeQuote(messy));
    expect(decoded).toEqual(normalized(messy));
    const ctx = { now: new Date('2026-11-30T12:00:00Z'), nextStart: '2027-01-11', process: content.process };
    expect(priceQuote(pricing, decoded as Quote, ctx)).toEqual(priceQuote(pricing, messy, ctx));
  });

  it('is a short, URL-safe, versioned token', () => {
    const t = encodeQuote({ items: [sel('launchpad')] });
    expect(t).toMatch(/^q1\.[A-Za-z0-9_-]+$/);
    expect(t.length).toBeLessThan(200);
    expect(encodeQuote(rich)).toMatch(/^q1\.[A-Za-z0-9_-]+$/);
  });

  it('decodes the documented compact layout', () => {
    const decoded = decodeQuote(pricing, token([['launchpad', { integrations: 4 }, 'defined', 'standard', 'milestones', 6, ['ci-cd']]]));
    expect(decoded).toEqual({
      items: [{
        packageId: 'launchpad',
        drivers: { integrations: 4, roles: 2, surfaces: 1, data: 'none', compliance: 'standard' },
        clarity: 'defined', urgency: 'standard', payment: 'milestones', term: 3, addOns: ['ci-cd'],
      }],
    });
  });

  it('clamps counts and repairs fields rather than trusting them', () => {
    const decoded = decodeQuote(pricing, token([
      ['launchpad', { integrations: 9999, roles: -3, surfaces: 'x', data: 'huge' }, 'nope', 7, null, 'six', ['ci-cd', 'ci-cd', 'x', 5]],
    ]));
    expect(decoded?.items[0]).toEqual({
      ...sel('launchpad'),
      drivers: { integrations: 8, roles: 0, surfaces: 1, data: 'none', compliance: 'standard' },
      addOns: ['ci-cd'],
    });
  });

  it('drops unknown packages and returns null when none remain', () => {
    const mixed = decodeQuote(pricing, token([['nope', {}], ['launchpad', {}], [42], null, 'x']));
    expect(mixed?.items.map((i) => i.packageId)).toEqual(['launchpad']);
    expect(decodeQuote(pricing, token([['nope', {}]]))).toBeNull();
    expect(decodeQuote(pricing, token([]))).toBeNull();
    expect(decodeQuote(pricing, encodeQuote({ items: [{ ...sel('launchpad'), packageId: 'caf\u00e9' }] }))).toBeNull();
  });

  it('returns null for garbage, wrong versions and bad encodings', () => {
    const valid = encodeQuote(rich);
    const bad: unknown[] = [
      '', 'q1.', 'q1', 'hello', 'q2.' + valid.slice(3), valid.slice(3), valid.slice(0, -1) + '!', 'q1.%%%%', 'q1.a',
      token({ not: 'an array' }), token('x'), token(7), token(null), 'q1.' + Buffer.from('not json').toString('base64url'),
      'q1.' + Buffer.from([0xff, 0xfe, 0xfd]).toString('base64url'), 'q1.' + 'A'.repeat(9000),
      token(Array.from({ length: 25 }, () => ['launchpad', {}])),
      null, undefined, 42, {}, [],
    ];
    for (const input of bad) expect(decodeQuote(pricing, input as string)).toBeNull();
  });

  it('never throws on truncated, tampered or random tokens, and anything it returns is normalised', () => {
    const valid = encodeQuote(rich);
    const attempts: string[] = [];
    for (let i = 0; i <= valid.length; i++) attempts.push(valid.slice(0, i));
    for (let i = 3; i < valid.length; i++) attempts.push(valid.slice(0, i) + (valid[i] === 'A' ? 'B' : 'A') + valid.slice(i + 1));

    let seed = 12345;
    const next = () => (seed = (seed * 1103515245 + 12345) % 2147483648);
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_=.+/ ';
    for (let n = 0; n < 200; n++) {
      attempts.push('q1.' + Array.from({ length: next() % 120 }, () => alphabet[next() % alphabet.length]).join(''));
    }

    for (const attempt of attempts) {
      const decoded = decodeQuote(pricing, attempt);
      if (decoded === null) continue;
      expect(decoded.items.length).toBeGreaterThan(0);
      for (const item of decoded.items) expect(normalizeSelection(pricing, item)).toEqual(item);
    }
  });

  it('needs neither Buffer, btoa nor atob', () => {
    vi.stubGlobal('Buffer', undefined);
    vi.stubGlobal('btoa', undefined);
    vi.stubGlobal('atob', undefined);
    try {
      expect(decodeQuote(pricing, encodeQuote(rich))).toEqual(normalized(rich));
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
