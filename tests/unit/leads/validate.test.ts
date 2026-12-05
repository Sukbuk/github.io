import { isBusinessEmail, validateLeadInput } from '../../../source/src/engine/leads/validate';
import type { LeadInput } from '../../../source/src/engine/leads/types';

const valid = (over: Partial<LeadInput> = {}): Partial<LeadInput> => ({
  name: 'Grace Hopper',
  email: 'grace@navy.mil',
  message: 'Please help us modernise our build pipeline.',
  ...over,
});

const errorsFor = (over: Partial<LeadInput>) => {
  const result = validateLeadInput(valid(over));
  if (result.ok) throw new Error('expected validation to fail');
  return result.errors;
};

describe('validateLeadInput', () => {
  it('accepts a minimal valid input and fills defaults', () => {
    const result = validateLeadInput(valid());
    expect(result).toEqual({
      ok: true,
      value: {
        name: 'Grace Hopper',
        email: 'grace@navy.mil',
        message: 'Please help us modernise our build pipeline.',
        interest: [],
        fields: {},
        signals: [],
        page: '/',
      },
    });
  });

  it('trims text and collapses whitespace inside names', () => {
    const result = validateLeadInput(
      valid({ name: '  Grace \n  Hopper ', email: '  grace@navy.mil ', message: '  A long enough message.  ', company: ' Navy  ' }),
    );
    expect(result.ok && result.value).toMatchObject({
      name: 'Grace Hopper',
      email: 'grace@navy.mil',
      message: 'A long enough message.',
      company: 'Navy',
    });
  });

  it('keeps optional context and drops malformed context', () => {
    const result = validateLeadInput(
      valid({
        phone: ' 555 123 4567 ',
        interest: ['a', ' a ', '', 'b'],
        fields: { timeline: ' this-quarter ', empty: ' ', 'bad key!': 'x' },
        signals: ['quote-built'],
        page: '/quote',
        quote: 'q1.abc',
        estimate: { expected: 10, low: 5, high: 20, mrr: 0 },
      }),
    );
    expect(result.ok && result.value).toMatchObject({
      phone: '555 123 4567',
      interest: ['a', 'b'],
      fields: { timeline: 'this-quarter' },
      signals: ['quote-built'],
      page: '/quote',
      quote: 'q1.abc',
      estimate: { expected: 10, low: 5, high: 20, mrr: 0 },
    });
    const bad = validateLeadInput(valid({ estimate: { expected: Number.NaN, low: 1, high: 2, mrr: 0 } }));
    expect(bad.ok && bad.value.estimate).toBeUndefined();
  });

  it('does not copy the honeypot field into a valid result', () => {
    const result = validateLeadInput(valid({ website: '   ' }));
    expect(result.ok && 'website' in result.value).toBe(false);
  });

  it('checks the name length', () => {
    expect(errorsFor({ name: '' }).name).toMatch(/name/i);
    expect(errorsFor({ name: '   ' }).name).toBeTruthy();
    expect(errorsFor({ name: 'A' }).name).toBeTruthy();
    expect(validateLeadInput(valid({ name: 'Al' })).ok).toBe(true);
    expect(validateLeadInput(valid({ name: 'x'.repeat(120) })).ok).toBe(true);
    expect(errorsFor({ name: 'x'.repeat(121) }).name).toBeTruthy();
  });

  it('checks the email address', () => {
    for (const email of ['', 'plain', 'a@b', 'a@b.c', '@x.com', 'a b@x.com', 'a@@x.com', 'a..b@x.com', '.a@x.com', 'a@x..com', 'a@-x.com']) {
      expect(errorsFor({ email }).email, email).toBeTruthy();
    }
    for (const email of ['a@x.io', 'first.last+tag@sub.example.co.uk', "o'brien@example.com"]) {
      expect(validateLeadInput(valid({ email })).ok, email).toBe(true);
    }
    expect(errorsFor({ email: `${'a'.repeat(250)}@x.com` }).email).toBeTruthy();
  });

  it('checks the message length', () => {
    expect(errorsFor({ message: '' }).message).toBeTruthy();
    expect(errorsFor({ message: 'too short' }).message).toMatch(/10/);
    expect(validateLeadInput(valid({ message: '1234567890' })).ok).toBe(true);
    expect(validateLeadInput(valid({ message: 'x'.repeat(4000) })).ok).toBe(true);
    expect(errorsFor({ message: 'x'.repeat(4001) }).message).toBeTruthy();
  });

  it('counts digits in phone numbers and treats a blank phone as absent', () => {
    expect(validateLeadInput(valid({ phone: '' })).ok).toBe(true);
    expect(validateLeadInput(valid({ phone: '   ' })).ok).toBe(true);
    expect(validateLeadInput(valid({ phone: '555-1234' })).ok).toBe(true);
    expect(validateLeadInput(valid({ phone: '+44 20 7946 0958 ext 12' })).ok).toBe(true);
    expect(errorsFor({ phone: '555-123' }).phone).toMatch(/7 to 15/);
    expect(errorsFor({ phone: '1234567890123456' }).phone).toBeTruthy();
    expect(errorsFor({ phone: 'call me maybe' }).phone).toBeTruthy();
  });

  it('reports every problem at once', () => {
    const result = validateLeadInput({});
    expect(result.ok).toBe(false);
    expect(!result.ok && Object.keys(result.errors).sort()).toEqual(['email', 'message', 'name']);
  });

  it('flags a filled honeypot as spam and reports nothing else', () => {
    expect(validateLeadInput(valid({ website: 'http://spam.example', name: '' }))).toEqual({
      ok: false,
      errors: { website: 'spam' },
    });
  });
});

describe('isBusinessEmail', () => {
  it('rejects free-mail providers, including regional editions and any casing', () => {
    for (const email of [
      'a@gmail.com',
      'a@GMAIL.com',
      'a@outlook.com',
      'a@hotmail.co.uk',
      'a@outlook.de',
      'a@yahoo.com.au',
      'a@icloud.com',
      'a@me.com',
      'a@proton.me',
      'a@protonmail.com',
      'a@aol.com',
      'a@live.com',
      'a@msn.com',
      'a@gmx.net',
    ]) {
      expect(isBusinessEmail(email), email).toBe(false);
    }
  });

  it('accepts work domains, including ones that merely contain a free-mail word', () => {
    for (const email of ['ada@analytical.io', 'a@acme.co.uk', 'a@live.acme.com', 'a@gmail.acme.com', 'a@mygmail.com', 'a@yahoo-consulting.com']) {
      expect(isBusinessEmail(email), email).toBe(true);
    }
  });

  it('rejects malformed input', () => {
    for (const email of ['', 'nope', 'a@', '@acme.com', 'a@acme', 'a b@acme.com']) {
      expect(isBusinessEmail(email), email).toBe(false);
    }
    expect(isBusinessEmail(undefined as unknown as string)).toBe(false);
  });
});
