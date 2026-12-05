import type { Lead, LeadBand } from './types';

const PREFIX = 'L1.';
const TOKEN_SOURCE = 'L1\\.[A-Za-z0-9_-]+';
const MAX_TOKEN_LENGTH = 60_000;

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const LOOKUP: Record<string, number> = Object.fromEntries([...ALPHABET].map((ch, index) => [ch, index]));

// Pure-JS base64url so the same code runs in Node and browsers without Buffer, and without relying on btoa/atob.
function toBase64Url(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const hasB1 = i + 1 < bytes.length;
    const hasB2 = i + 2 < bytes.length;
    const n = (bytes[i] << 16) | ((hasB1 ? bytes[i + 1] : 0) << 8) | (hasB2 ? bytes[i + 2] : 0);
    out += ALPHABET[(n >> 18) & 63] + ALPHABET[(n >> 12) & 63];
    if (hasB1) out += ALPHABET[(n >> 6) & 63];
    if (hasB2) out += ALPHABET[n & 63];
  }
  return out;
}

function fromBase64Url(text: string): Uint8Array | null {
  if (text.length % 4 === 1) return null;
  const out = new Uint8Array(Math.floor((text.length * 3) / 4));
  let acc = 0;
  let bits = 0;
  let at = 0;
  for (const ch of text) {
    const value = LOOKUP[ch];
    if (value === undefined) return null;
    acc = (acc << 6) | value;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[at++] = (acc >> bits) & 255;
      acc &= (1 << bits) - 1;
    }
  }
  return out;
}

/**
 * Short single-letter keys keep the token (and so the mailto URL) small. Optional parts are left out
 * when empty and restored as empty on decode.
 */
export function encodeLeadToken(lead: Lead): string {
  const compact: Record<string, unknown> = {
    i: lead.id,
    t: lead.createdAt,
    s: lead.source,
    n: lead.name,
    e: lead.email,
    m: lead.message,
    u: lead.page,
    r: lead.score,
    b: lead.band,
  };
  if (lead.phone) compact.p = lead.phone;
  if (lead.company) compact.c = lead.company;
  if (lead.quote) compact.q = lead.quote;
  if (lead.interest.length > 0) compact.f = lead.interest;
  if (Object.keys(lead.fields).length > 0) compact.a = lead.fields;
  if (lead.signals.length > 0) compact.g = lead.signals;
  if (lead.estimate) compact.x = [lead.estimate.expected, lead.estimate.low, lead.estimate.high, lead.estimate.mrr];
  if (lead.reasons.length > 0) compact.w = lead.reasons.map((r) => [r.id, r.label, r.points]);
  return PREFIX + toBase64Url(new TextEncoder().encode(JSON.stringify(compact)));
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === 'string';
const isFilled = (v: unknown): v is string => typeof v === 'string' && v !== '';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isTextList = (v: unknown): v is string[] => Array.isArray(v) && v.every(isText);
const isBand = (v: unknown): v is LeadBand => v === 'hot' || v === 'warm' || v === 'cold';
const isTextMap = (v: unknown): v is Record<string, string> =>
  isRecord(v) && Object.entries(v).every(([key, value]) => key !== '__proto__' && isText(value));

const ISO = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

function isIsoDate(v: unknown): v is string {
  if (typeof v !== 'string') return false;
  const m = ISO.exec(v);
  if (!m || Number.isNaN(Date.parse(v))) return false;
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const probe = new Date(Date.UTC(year, month - 1, day));
  return probe.getUTCMonth() === month - 1 && probe.getUTCDate() === day;
}

function toLead(raw: unknown): Lead | null {
  if (!isRecord(raw)) return null;
  const { i, t, s, n, e, p, c, m, f, a, q, x, g, u, r, b, w } = raw;

  if (!isFilled(i) || !isIsoDate(t) || !isFilled(s) || !isFilled(n) || !isFilled(e) || !isText(m) || !isText(u)) return null;
  if (!isNum(r) || r < 0 || r > 100 || !isBand(b)) return null;
  if ((p !== undefined && !isText(p)) || (c !== undefined && !isText(c)) || (q !== undefined && !isText(q))) return null;
  if ((f !== undefined && !isTextList(f)) || (g !== undefined && !isTextList(g))) return null;
  if (a !== undefined && !isTextMap(a)) return null;

  let estimate: Lead['estimate'];
  if (x !== undefined) {
    if (!Array.isArray(x) || x.length !== 4 || !x.every(isNum)) return null;
    estimate = { expected: x[0], low: x[1], high: x[2], mrr: x[3] };
  }

  const reasons: Lead['reasons'] = [];
  if (w !== undefined) {
    if (!Array.isArray(w)) return null;
    for (const entry of w) {
      if (!Array.isArray(entry) || entry.length !== 3 || !isText(entry[0]) || !isText(entry[1]) || !isNum(entry[2])) return null;
      reasons.push({ id: entry[0], label: entry[1], points: entry[2] });
    }
  }

  const lead: Lead = {
    id: i,
    createdAt: t,
    source: s,
    name: n,
    email: e,
    message: m,
    interest: f ? [...f] : [],
    fields: a ? { ...a } : {},
    signals: g ? [...g] : [],
    page: u,
    score: r,
    band: b,
    reasons,
  };
  if (p) lead.phone = p;
  if (c) lead.company = c;
  if (q) lead.quote = q;
  if (estimate) lead.estimate = estimate;
  return lead;
}

/** Every token-shaped substring of `text`, in order, without duplicates. Does not check that they decode. */
export function extractTokens(text: string): string[] {
  if (typeof text !== 'string') return [];
  return [...new Set(text.match(new RegExp(TOKEN_SOURCE, 'g')) ?? [])];
}

/** Reads the first token found in `token` (which may be surrounded by other text). Returns null instead of throwing. */
export function decodeLeadToken(token: string): Lead | null {
  try {
    if (typeof token !== 'string') return null;
    const found = new RegExp(TOKEN_SOURCE).exec(token)?.[0];
    if (!found || found.length > MAX_TOKEN_LENGTH) return null;
    const bytes = fromBase64Url(found.slice(PREFIX.length));
    if (!bytes) return null;
    const json = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return toLead(JSON.parse(json));
  } catch {
    return null;
  }
}
