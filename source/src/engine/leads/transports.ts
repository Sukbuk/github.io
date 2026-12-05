import type { Transport } from '../../content/schema';
import { formatMoney } from '../pricing/format';
import { encodeLeadToken } from './token';
import type { Lead } from './types';

export type DeliveryStatus = 'saved' | 'prepared' | 'sent' | 'failed';

export interface DeliveryResult {
  transport: Transport['type'];
  status: DeliveryStatus;
  /** For "prepared": the mailto: or https issue URL the UI should open. */
  url?: string;
  /** For "failed": why. For "sent" and "prepared": the response-time promise to show the visitor. */
  detail?: string;
}

export interface DeliveryDeps {
  saveLocal: (lead: Lead) => void;
  fetch?: typeof fetch;
  brand: string;
  responseTime: string;
}

const MAILTO_MAX_URL = 1800;
const ISSUE_MAX_URL = 7000;
const WEBHOOK_TIMEOUT_MS = 8000;
const TOKEN_LABEL = 'Lead token (do not edit):';

const oneLine = (value: string): string => value.replace(/\s+/g, ' ').trim();
const reason = (err: unknown): string => (err instanceof Error && err.message ? err.message : 'Unknown error');

/** Plain-text summary a person can read in an email or an issue. The token carries the full, exact data. */
export function leadSummary(lead: Lead): string {
  const lines = [`Name: ${lead.name}`, `Email: ${lead.email}`];
  if (lead.phone) lines.push(`Phone: ${lead.phone}`);
  if (lead.company) lines.push(`Company: ${lead.company}`);
  if (lead.interest.length > 0) lines.push(`Interest: ${lead.interest.join(', ')}`);
  const answers = Object.entries(lead.fields);
  if (answers.length > 0) lines.push(`Answers: ${answers.map(([key, value]) => `${key} = ${value}`).join('; ')}`);
  if (lead.estimate) {
    const { expected, low, high, mrr } = lead.estimate;
    const recurring = mrr > 0 ? `, plus ${formatMoney(mrr)} per month` : '';
    lines.push(`Estimate: ${formatMoney(expected)} (range ${formatMoney(low)} to ${formatMoney(high)})${recurring}`);
  }
  lines.push(`Score: ${lead.score}/100 (${lead.band})`, '', 'Message:', lead.message, '', `Page: ${lead.page}`);
  return lines.join('\n');
}

// encodeURIComponent throws on a lone surrogate, which a pasted message could contain.
const wellFormed = (s: string): string =>
  s.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '\uFFFD');

// Also escapes !'()* which encodeURIComponent leaves alone but some mail clients and linkifiers mishandle.
const encode = (s: string): string =>
  encodeURIComponent(wellFormed(s)).replace(/[!'()*]/g, (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`);

const crlf = (s: string): string => s.replace(/\r\n?|\n/g, '\r\n');

const shorten = (points: string[], keep: number): string =>
  keep >= points.length ? points.join('') : `${points.slice(0, keep).join('').trimEnd()}\u2026`;

/**
 * Builds a URL around the lead summary and, when it is too long, shortens only the visitor's message
 * (by whole characters) until it fits. The token is never touched, so it may push the URL over the limit alone.
 */
function fitUrl(lead: Lead, maxLength: number, build: (summary: string) => string): string {
  const full = build(leadSummary(lead));
  if (full.length <= maxLength) return full;

  const points = Array.from(lead.message);
  const attempt = (keep: number): string => build(leadSummary({ ...lead, message: shorten(points, keep) }));
  let best = 0;
  let lo = 0;
  let hi = points.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (attempt(mid).length <= maxLength) {
      best = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return attempt(best);
}

function prepareMailto(to: string, lead: Lead, deps: DeliveryDeps): DeliveryResult {
  if (!/^[^\s@]+@[^\s@]+$/.test(to)) return { transport: 'mailto', status: 'failed', detail: 'Invalid email address' };
  const token = encodeLeadToken(lead);
  const subject = oneLine(`${deps.brand}: enquiry from ${lead.name}`);
  const address = encodeURIComponent(to).replace(/%40/g, '@');
  const url = fitUrl(lead, MAILTO_MAX_URL, (summary) => {
    const body = crlf(`${summary}\n\n${TOKEN_LABEL} ${token}`);
    return `mailto:${address}?subject=${encode(subject)}&body=${encode(body)}`;
  });
  return { transport: 'mailto', status: 'prepared', url, detail: deps.responseTime };
}

function prepareIssue(repo: string, labels: readonly string[], lead: Lead, deps: DeliveryDeps): DeliveryResult {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return { transport: 'github-issue', status: 'failed', detail: 'Invalid repository' };
  const token = encodeLeadToken(lead);
  const title = oneLine(`New ${lead.band} lead: ${lead.name}`);
  const path = repo.split('/').map(encodeURIComponent).join('/');
  const labelParam = labels.length > 0 ? `&labels=${labels.map(encode).join(',')}` : '';
  const url = fitUrl(lead, ISSUE_MAX_URL, (summary) => {
    const body = `${summary}\n\n${TOKEN_LABEL}\n\n\`\`\`\n${token}\n\`\`\`\n`;
    return `https://github.com/${path}/issues/new?title=${encode(title)}&body=${encode(body)}${labelParam}`;
  });
  return { transport: 'github-issue', status: 'prepared', url, detail: deps.responseTime };
}

async function postWebhook(url: string, lead: Lead, deps: DeliveryDeps): Promise<DeliveryResult> {
  const failed = (detail: string): DeliveryResult => ({ transport: 'webhook', status: 'failed', detail });
  if (!/^https?:\/\//i.test(url)) return failed('Invalid webhook URL');
  const send = deps.fetch ?? (typeof fetch === 'function' ? (...args: Parameters<typeof fetch>) => fetch(...args) : undefined);
  if (!send) return failed('Network requests are not available');

  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  // Raced against the request so a fetch that ignores the abort signal still cannot hang the form.
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error('Timed out after 8 seconds'));
    }, WEBHOOK_TIMEOUT_MS);
  });
  try {
    const response = await Promise.race([
      send(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ ...lead, token: encodeLeadToken(lead) }),
        signal: controller.signal,
      }),
      timeout,
    ]);
    if (response.ok) return { transport: 'webhook', status: 'sent', detail: deps.responseTime };
    return failed(`The server answered with status ${response.status}`);
  } catch (err) {
    return failed(reason(err));
  } finally {
    clearTimeout(timer);
  }
}

async function deliverOne(transport: Transport, lead: Lead, deps: DeliveryDeps): Promise<DeliveryResult> {
  switch (transport.type) {
    case 'local':
      deps.saveLocal(lead);
      return { transport: 'local', status: 'saved' };
    case 'mailto':
      return prepareMailto(transport.to, lead, deps);
    case 'webhook':
      return postWebhook(transport.url, lead, deps);
    case 'github-issue':
      return prepareIssue(transport.repo, transport.labels ?? [], lead, deps);
    default:
      return { transport: (transport as { type: Transport['type'] }).type, status: 'failed', detail: 'Unknown delivery method' };
  }
}

/** Runs every transport, even when one fails. Never throws; results are in transport order. */
export function deliverLead(transports: readonly Transport[], lead: Lead, deps: DeliveryDeps): Promise<DeliveryResult[]> {
  return Promise.all(
    transports.map(async (transport): Promise<DeliveryResult> => {
      try {
        return await deliverOne(transport, lead, deps);
      } catch (err) {
        return { transport: transport.type, status: 'failed', detail: reason(err) };
      }
    }),
  );
}

/** The one status the UI should react to: a step the visitor must finish beats a background send. */
export function primaryOutcome(results: readonly DeliveryResult[]): DeliveryStatus {
  if (results.some((r) => r.status === 'prepared')) return 'prepared';
  if (results.some((r) => r.status === 'sent')) return 'sent';
  if (results.some((r) => r.status === 'saved')) return 'saved';
  return 'failed';
}
