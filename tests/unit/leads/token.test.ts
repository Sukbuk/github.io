import { decodeLeadToken, encodeLeadToken, extractTokens } from '../../../source/src/engine/leads/token';
import { makeLead } from './fixtures';

const rawToken = (payload: unknown): string => `L1.${Buffer.from(JSON.stringify(payload)).toString('base64url')}`;

// A hand-built compact payload that decodes cleanly, for tampering one field at a time.
const compact = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
  i: 'id-1',
  t: '2026-03-04T15:30:00.000Z',
  s: 'website-contact',
  n: 'Ada',
  e: 'ada@analytical.io',
  m: 'Hello there, this is a message.',
  u: '/contact',
  r: 50,
  b: 'warm',
  ...over,
});

describe('lead token round trip', () => {
  it('restores the whole lead', () => {
    const lead = makeLead();
    const token = encodeLeadToken(lead);
    expect(token.startsWith('L1.')).toBe(true);
    expect(token).toMatch(/^L1\.[A-Za-z0-9_-]+$/);
    expect(decodeLeadToken(token)).toEqual(lead);
  });

  it('restores a lead with no optional parts', () => {
    const lead = makeLead({ phone: undefined, company: undefined, quote: undefined, estimate: undefined, interest: [], fields: {}, signals: [] });
    expect(decodeLeadToken(encodeLeadToken(lead))).toEqual(lead);
  });

  it('keeps accents, CJK, newlines, quotes and backslashes intact', () => {
    const lead = makeLead({
      name: 'Zoë Müller-Åström 李小龍',
      company: 'Société "Générale" & Fils',
      message: 'Première ligne\nSecond line with tabs\t and quotes "like this" and \\ backslashes. \u00e9\u4e2d\u6587',
    });
    expect(decodeLeadToken(encodeLeadToken(lead))).toEqual(lead);
  });

  it('is plain base64url of UTF-8 JSON, matching Node for every padding length', () => {
    for (const name of ['Ab', 'Abc', 'Abcd', 'Abcde', 'Zoë']) {
      const lead = makeLead({ name });
      const body = encodeLeadToken(lead).slice(3);
      expect(JSON.parse(Buffer.from(body, 'base64url').toString('utf8')).n).toBe(name);
      expect(body).not.toMatch(/[=+/]/);
    }
  });

  it('reads a token wrapped in whitespace, newlines or surrounding prose', () => {
    const lead = makeLead();
    const token = encodeLeadToken(lead);
    expect(decodeLeadToken(`  \n${token}\r\n `)).toEqual(lead);
    expect(decodeLeadToken(`Hi!\n\nLead token (do not edit): ${token}\n\nThanks, Ada`)).toEqual(lead);
    expect(decodeLeadToken(`\`\`\`\n${token}\n\`\`\``)).toEqual(lead);
  });
});

describe('decodeLeadToken rejects anything off without throwing', () => {
  const good = encodeLeadToken(makeLead());

  it('returns null for non-tokens', () => {
    for (const value of ['', '   ', 'hello', 'L1.', 'L2.abcd', 'l1.abcd', 'L1', 'L1.***', 'L1.a']) {
      expect(decodeLeadToken(value), value).toBeNull();
    }
    for (const value of [undefined, null, 42, {}, []]) {
      expect(decodeLeadToken(value as unknown as string)).toBeNull();
    }
  });

  it('returns null for truncated and corrupted tokens', () => {
    expect(decodeLeadToken(good.slice(0, good.length - 7))).toBeNull();
    expect(decodeLeadToken(good.slice(0, 20))).toBeNull();
    expect(decodeLeadToken(`${good.slice(0, 30)}!!${good.slice(32)}`)).toBeNull();
    expect(decodeLeadToken('L1.' + '_'.repeat(40))).toBeNull();
  });

  it('returns null for valid base64 that is not a lead', () => {
    for (const payload of [null, 7, 'text', [], [1, 2], {}, { id: 'x' }]) {
      expect(decodeLeadToken(rawToken(payload))).toBeNull();
    }
    expect(decodeLeadToken(`L1.${Buffer.from('not json at all').toString('base64url')}`)).toBeNull();
    expect(decodeLeadToken(`L1.${Buffer.from([0xff, 0xfe, 0xfd]).toString('base64url')}`)).toBeNull();
  });

  it('accepts the hand-built baseline, so the tampering cases below are meaningful', () => {
    expect(decodeLeadToken(rawToken(compact()))).toMatchObject({ id: 'id-1', band: 'warm', interest: [], fields: {}, signals: [], reasons: [] });
  });

  it('checks the type of every field', () => {
    const tampered: Record<string, unknown>[] = [
      { i: 5 },
      { i: '' },
      { t: 'yesterday' },
      { t: '2026-02-30T00:00:00Z' },
      { t: '2026-03-04' },
      { s: null },
      { n: '' },
      { e: 3 },
      { m: ['x'] },
      { u: 1 },
      { r: '50' },
      { r: 101 },
      { r: -1 },
      { r: null },
      { b: 'lukewarm' },
      { b: 'HOT' },
      { p: 5 },
      { c: {} },
      { q: 1 },
      { f: 'a' },
      { f: ['a', 1] },
      { g: [null] },
      { a: ['x'] },
      { a: { k: 1 } },
      { x: [1, 2, 3] },
      { x: [1, 2, 3, 'a'] },
      { x: { expected: 1 } },
      { w: 'none' },
      { w: [['id', 'label']] },
      { w: [['id', 'label', '5']] },
      { w: [{ id: 'x', label: 'y', points: 1 }] },
    ];
    for (const over of tampered) expect(decodeLeadToken(rawToken(compact(over))), JSON.stringify(over)).toBeNull();
    for (const key of ['i', 't', 's', 'n', 'e', 'm', 'u', 'r', 'b']) {
      const missing = compact();
      delete missing[key];
      expect(decodeLeadToken(rawToken(missing)), `missing ${key}`).toBeNull();
    }
  });

  it('refuses a prototype-polluting answers map', () => {
    const token = `L1.${Buffer.from('{"i":"a","t":"2026-03-04T15:30:00Z","s":"x","n":"n","e":"e","m":"m","u":"/","r":1,"b":"cold","a":{"__proto__":"x"}}').toString('base64url')}`;
    expect(decodeLeadToken(token)).toBeNull();
  });

  it('refuses absurdly long tokens', () => {
    expect(decodeLeadToken(`L1.${'A'.repeat(70_000)}`)).toBeNull();
  });
});

describe('extractTokens', () => {
  it('finds several tokens in noisy text, in order, without duplicates', () => {
    const a = encodeLeadToken(makeLead({ name: 'Ada Lovelace' }));
    const b = encodeLeadToken(makeLead({ name: 'Grace Hopper' }));
    const text = `From: ada\nLead token (do not edit): ${a}\n\n--\nforwarded:\n> ${b}.\nagain ${a}`;
    expect(extractTokens(text)).toEqual([a, b]);
  });

  it('returns nothing when there is no token', () => {
    expect(extractTokens('')).toEqual([]);
    expect(extractTokens('no token here, L1 or L1.')).toEqual([]);
    expect(extractTokens(undefined as unknown as string)).toEqual([]);
  });
});
