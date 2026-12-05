import type { Pricing } from '../../content/schema';
import { tryNormalize } from './price';
import type { Quote, Selection, SelectionInput } from './types';

/**
 * Shareable quote links. A token is "q1." plus base64url of compact JSON, one array per item:
 * [packageId, drivers, clarity, urgency, payment, term, addOns]. Plain JS base64 keeps it identical in Node
 * and browsers (no Buffer, no btoa). The prefix is a format version, so the layout can change later.
 */

const PREFIX = 'q1.';
const MAX_TOKEN_LENGTH = 8192;
const MAX_ITEMS = 24;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function toBase64Url(bytes: Uint8Array): string {
  let out = '';
  let acc = 0;
  let bits = 0;
  for (const byte of bytes) {
    acc = (acc << 8) | byte;
    bits += 8;
    while (bits >= 6) {
      bits -= 6;
      out += ALPHABET[(acc >> bits) & 63];
    }
    acc &= (1 << bits) - 1;
  }
  if (bits > 0) out += ALPHABET[(acc << (6 - bits)) & 63];
  return out;
}

function fromBase64Url(text: string): Uint8Array | null {
  // A single leftover character cannot encode a byte.
  if (!/^[A-Za-z0-9_-]*$/.test(text) || text.length % 4 === 1) return null;
  const out = new Uint8Array(Math.floor((text.length * 3) / 4));
  let acc = 0;
  let bits = 0;
  let n = 0;
  for (const ch of text) {
    acc = (acc << 6) | ALPHABET.indexOf(ch);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[n++] = (acc >> bits) & 0xff;
    }
    acc &= (1 << bits) - 1;
  }
  return out;
}

export function encodeQuote(quote: Quote): string {
  const compact = quote.items.map((i) => [i.packageId, i.drivers, i.clarity, i.urgency, i.payment, i.term, i.addOns]);
  return PREFIX + toBase64Url(new TextEncoder().encode(JSON.stringify(compact)));
}

// Fields are unchecked here on purpose: normalizeSelection treats anything unusable as missing.
function toSelectionInput(entry: unknown): SelectionInput | null {
  if (!Array.isArray(entry) || typeof entry[0] !== 'string') return null;
  const [packageId, drivers, clarity, urgency, payment, term, addOns] = entry as unknown[];
  return {
    packageId: packageId as string,
    drivers: drivers as Selection['drivers'],
    clarity: clarity as string,
    urgency: urgency as string,
    payment: payment as string,
    term: term as number,
    addOns: addOns as string[],
  };
}

/** Never throws. Garbage, tampering and unknown versions give null; unknown packages are dropped. */
export function decodeQuote(pricing: Pricing, token: string): Quote | null {
  try {
    if (typeof token !== 'string' || token.length > MAX_TOKEN_LENGTH || !token.startsWith(PREFIX)) return null;
    const bytes = fromBase64Url(token.slice(PREFIX.length));
    if (!bytes) return null;
    const parsed: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (!Array.isArray(parsed) || parsed.length > MAX_ITEMS) return null;

    const items: Selection[] = [];
    for (const entry of parsed) {
      const input = toSelectionInput(entry);
      const sel = input && tryNormalize(pricing, input);
      if (sel) items.push(sel);
    }
    return items.length > 0 ? { items } : null;
  } catch {
    return null;
  }
}
