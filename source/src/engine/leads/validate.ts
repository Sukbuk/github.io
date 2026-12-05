import type { LeadInput } from './types';

export type LeadField = 'name' | 'email' | 'message' | 'phone' | 'website';
export type LeadErrors = Partial<Record<LeadField, string>>;
export type LeadValidation = { ok: true; value: LeadInput } | { ok: false; errors: LeadErrors };

const NAME_MIN = 2;
const NAME_MAX = 120;
const EMAIL_MAX = 254;
const MESSAGE_MIN = 10;
const MESSAGE_MAX = 4000;
const PHONE_DIGITS_MIN = 7;
const PHONE_DIGITS_MAX = 15;
const PHONE_CHARS_MAX = 40;

// Pragmatic rather than RFC-complete: dotted atoms before the @, dotted labels and an alphabetic TLD after it.
const ATOM = "[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+";
const LABEL = '[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?';
const EMAIL = new RegExp(`^${ATOM}(?:\\.${ATOM})*@(?:${LABEL}\\.)+[A-Za-z]{2,63}$`);

const FREE_DOMAINS: ReadonlySet<string> = new Set([
  'gmail.com', 'googlemail.com',
  'outlook.com', 'hotmail.com', 'live.com', 'msn.com', 'passport.com',
  'yahoo.com', 'ymail.com', 'rocketmail.com',
  'icloud.com', 'me.com', 'mac.com',
  'proton.me', 'protonmail.com', 'protonmail.ch', 'pm.me',
  'aol.com', 'aim.com',
  'gmx.com', 'gmx.net', 'gmx.de', 'gmx.at', 'gmx.ch', 'web.de',
  'mail.com', 'email.com', 'inbox.com',
  'zoho.com', 'zohomail.com',
  'yandex.com', 'yandex.ru', 'mail.ru',
  'fastmail.com', 'fastmail.fm', 'hey.com', 'tutanota.com', 'tuta.io',
  'qq.com', '163.com', '126.com', 'sina.com',
  'comcast.net', 'verizon.net', 'att.net', 'sbcglobal.net', 'bellsouth.net', 'cox.net', 'charter.net',
  'btinternet.com', 'sky.com', 'virginmedia.com', 'talktalk.net',
  'orange.fr', 'free.fr', 'laposte.net', 'rediffmail.com',
]);

// Regional editions of the big consumer brands: hotmail.co.uk, outlook.de, yahoo.com.au, live.nl ...
const FREE_BRAND_REGIONAL = /^(?:hotmail|outlook|live|yahoo|msn|gmx|icloud)\.(?:[a-z]{2,3}|(?:co|com)\.[a-z]{2})$/;

const text = (value: unknown): string => (typeof value === 'string' ? value : '');
const oneLine = (value: unknown): string => text(value).replace(/\s+/g, ' ').trim();

const isEmailShape = (email: string): boolean =>
  email.length <= EMAIL_MAX && email.indexOf('@') <= 64 && EMAIL.test(email);

export function isBusinessEmail(email: string): boolean {
  const value = text(email).trim().toLowerCase();
  if (!isEmailShape(value)) return false;
  const domain = value.slice(value.lastIndexOf('@') + 1);
  return !FREE_DOMAINS.has(domain) && !FREE_BRAND_REGIONAL.test(domain);
}

const digitCount = (value: string): number => value.replace(/\D/g, '').length;

const cleanStrings = (value: unknown, maxItems: number, maxLength: number): string[] => {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    const entry = oneLine(item).slice(0, maxLength);
    if (entry && !out.includes(entry)) out.push(entry);
    if (out.length >= maxItems) break;
  }
  return out;
};

const cleanFields = (value: unknown): Record<string, string> => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  const entries: [string, string][] = [];
  for (const [key, raw] of Object.entries(value)) {
    const answer = oneLine(raw).slice(0, 200);
    if (answer && key !== '__proto__' && /^[\w-]{1,40}$/.test(key)) entries.push([key, answer]);
    if (entries.length >= 40) break;
  }
  return Object.fromEntries(entries);
};

const cleanEstimate = (value: unknown): LeadInput['estimate'] => {
  if (typeof value !== 'object' || value === null) return undefined;
  const { expected, low, high, mrr } = value as Record<string, unknown>;
  const nums = [expected, low, high, mrr];
  if (!nums.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0)) return undefined;
  return { expected: expected as number, low: low as number, high: high as number, mrr: mrr as number };
};

/** Trims and checks what a visitor typed. A filled honeypot is reported as `{ website: 'spam' }` so the UI can pretend success. */
export function validateLeadInput(input: Partial<LeadInput>): LeadValidation {
  if (oneLine(input.website)) return { ok: false, errors: { website: 'spam' } };

  const name = oneLine(input.name);
  const email = text(input.email).trim();
  const message = text(input.message).replace(/\r\n?/g, '\n').trim();
  const phone = text(input.phone).trim();
  const errors: LeadErrors = {};

  if (!name) errors.name = 'Please enter your name.';
  else if (name.length < NAME_MIN) errors.name = 'Please enter your full name.';
  else if (name.length > NAME_MAX) errors.name = `Please keep your name under ${NAME_MAX} characters.`;

  if (!email) errors.email = 'Please enter your email address.';
  else if (!isEmailShape(email)) errors.email = 'That email address does not look right.';

  if (!message) errors.message = 'Please tell us a little about your project.';
  else if (message.length < MESSAGE_MIN) errors.message = `Please add a few more details (at least ${MESSAGE_MIN} characters).`;
  else if (message.length > MESSAGE_MAX) errors.message = 'Please keep your message under 4,000 characters.';

  if (phone) {
    const digits = digitCount(phone);
    if (digits < PHONE_DIGITS_MIN || digits > PHONE_DIGITS_MAX || phone.length > PHONE_CHARS_MAX) {
      errors.phone = `Phone numbers need ${PHONE_DIGITS_MIN} to ${PHONE_DIGITS_MAX} digits.`;
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const company = oneLine(input.company).slice(0, NAME_MAX);
  const quote = text(input.quote).trim();
  const estimate = cleanEstimate(input.estimate);

  const value: LeadInput = {
    name,
    email,
    message,
    interest: cleanStrings(input.interest, 20, 80),
    fields: cleanFields(input.fields),
    signals: cleanStrings(input.signals, 50, 40),
    page: oneLine(input.page).slice(0, 200) || '/',
  };
  if (phone) value.phone = phone;
  if (company) value.company = company;
  if (quote && quote.length <= 2000) value.quote = quote;
  if (estimate) value.estimate = estimate;
  return { ok: true, value };
}
