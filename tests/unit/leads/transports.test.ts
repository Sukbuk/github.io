import type { Transport } from '../../../source/src/content/schema';
import { decodeLeadToken, encodeLeadToken } from '../../../source/src/engine/leads/token';
import { deliverLead, leadSummary, primaryOutcome } from '../../../source/src/engine/leads/transports';
import type { DeliveryResult } from '../../../source/src/engine/leads/transports';
import { makeLead } from './fixtures';

const BRAND = 'Suko Sulaimon';
const RESPONSE = 'Replies usually arrive within two business days.';

const local: Transport = { type: 'local' };
const mailto: Transport = { type: 'mailto', to: 'SukoSulaimon@gmail.com' };
const webhook: Transport = { type: 'webhook', url: 'https://hooks.example.com/lead' };
const issue = (labels: string[] = []): Transport => ({ type: 'github-issue', repo: 'acme/leads', labels });

const asFetch = (fn: unknown): typeof fetch => fn as typeof fetch;
const reply = (status: number) => vi.fn(async () => ({ ok: status >= 200 && status < 300, status }));

const setup = (fetchFn?: unknown) => {
  const saveLocal = vi.fn();
  return { saveLocal, deps: { saveLocal, fetch: fetchFn ? asFetch(fetchFn) : undefined, brand: BRAND, responseTime: RESPONSE } };
};

const mailBody = (url: string): string => new URL(url).searchParams.get('body') ?? '';

describe('leadSummary', () => {
  it('lists the contact, context, estimate, score, message and page', () => {
    expect(leadSummary(makeLead())).toBe(
      [
        'Name: Ada Lovelace',
        'Email: ada@analytical.io',
        'Phone: +1 (555) 123-4567',
        'Company: Analytical Engines Ltd',
        'Interest: automation-sprint',
        'Answers: timeline = this-quarter; budget = 15k-50k',
        'Estimate: $45,000 (range $38,000 to $52,000)',
        'Score: 88/100 (hot)',
        '',
        'Message:',
        'We want to automate our model review workflow across three offices.',
        '',
        'Page: /quote',
      ].join('\n'),
    );
  });

  it('omits what is absent and mentions recurring revenue', () => {
    const bare = leadSummary(makeLead({ phone: undefined, company: undefined, interest: [], fields: {}, estimate: undefined }));
    expect(bare).not.toMatch(/Phone|Company|Interest|Answers|Estimate/);
    expect(leadSummary(makeLead({ estimate: { expected: 20000, low: 18000, high: 24000, mrr: 500 } }))).toContain('plus $500 per month');
  });
});

describe('deliverLead: local', () => {
  it('saves exactly once', async () => {
    const { saveLocal, deps } = setup();
    const lead = makeLead();
    expect(await deliverLead([local], lead, deps)).toEqual([{ transport: 'local', status: 'saved' }]);
    expect(saveLocal).toHaveBeenCalledTimes(1);
    expect(saveLocal).toHaveBeenCalledWith(lead);
  });

  it('reports a failed save instead of throwing', async () => {
    const { deps } = setup();
    deps.saveLocal.mockImplementation(() => {
      throw new Error('Storage is full');
    });
    expect(await deliverLead([local], makeLead(), deps)).toEqual([{ transport: 'local', status: 'failed', detail: 'Storage is full' }]);
  });
});

describe('deliverLead: mailto', () => {
  it('prepares a mailto URL with a readable body and the token on its own line', async () => {
    const { deps } = setup();
    const lead = makeLead();
    const [result] = await deliverLead([mailto], lead, deps);
    expect(result).toMatchObject({ transport: 'mailto', status: 'prepared', detail: RESPONSE });
    const url = result.url as string;
    expect(url.startsWith('mailto:SukoSulaimon@gmail.com?subject=')).toBe(true);
    expect(url).not.toMatch(/[\s+]/);
    expect(new URL(url).searchParams.get('subject')).toBe('Suko Sulaimon: enquiry from Ada Lovelace');
    const body = mailBody(url);
    expect(body).toContain(`${leadSummary(lead).split('\n').join('\r\n')}\r\n\r\nLead token (do not edit): L1.`);
    expect(body.endsWith(`\r\n\r\nLead token (do not edit): ${encodeLeadToken(lead)}`)).toBe(true);
    expect(decodeLeadToken(body)).toEqual(lead);
    expect(url.length).toBeLessThanOrEqual(1800);
  });

  it('encodes reserved characters, including ones encodeURIComponent leaves alone', async () => {
    const { deps } = setup();
    const lead = makeLead({ name: "Jo O'Neil", message: 'Questions? (Yes!) Price * scope & a=b; 100% sure #1' });
    const [result] = await deliverLead([mailto], lead, deps);
    const query = (result.url as string).split('?')[1];
    expect(query).not.toMatch(/['()*!]/);
    expect(query.match(/[&=]/g)?.length).toBe(3);
    expect(mailBody(result.url as string)).toContain('Price * scope & a=b; 100% sure #1');
  });

  it('shortens a long message to fit but never touches the token', async () => {
    const { deps } = setup();
    const message = 'word '.repeat(100).trim();
    const lead = makeLead({ message, interest: [], fields: {}, signals: [], estimate: undefined, company: undefined, phone: undefined });
    const [result] = await deliverLead([mailto], lead, deps);
    const url = result.url as string;
    const body = mailBody(url);
    const shown = body.split('Message:\r\n')[1].split('\r\n')[0];
    expect(url.length).toBeLessThanOrEqual(1800);
    expect(shown.endsWith('\u2026')).toBe(true);
    expect(shown.length).toBeLessThan(message.length);
    expect(message.startsWith(shown.slice(0, -1))).toBe(true);
    expect(decodeLeadToken(body)).toEqual(lead);
  });

  it('keeps the full token even when it alone exceeds the limit', async () => {
    const { deps } = setup();
    const lead = makeLead({ message: 'long '.repeat(800).trim() });
    const [result] = await deliverLead([mailto], lead, deps);
    const body = mailBody(result.url as string);
    expect(body).toContain('Message:\r\n\u2026');
    expect(decodeLeadToken(body)?.message).toBe(lead.message);
  });

  it('cuts at whole characters so multi-byte text stays valid', async () => {
    const { deps } = setup();
    const lead = makeLead({ message: '\u{1F600}\u4e2d'.repeat(250), interest: [], fields: {}, signals: [] });
    const [result] = await deliverLead([mailto], lead, deps);
    const body = mailBody(result.url as string);
    expect(body).not.toContain('\uFFFD');
    expect(decodeLeadToken(body)).toEqual(lead);
  });

  it('survives a lone surrogate in user text', async () => {
    const { deps } = setup();
    const results = await deliverLead([mailto, issue()], makeLead({ name: 'Bad \uD800 Name' }), deps);
    expect(results.map((r) => r.status)).toEqual(['prepared', 'prepared']);
  });

  it('fails cleanly on a bad address', async () => {
    const { deps } = setup();
    const [result] = await deliverLead([{ type: 'mailto', to: 'not-an-address' }], makeLead(), deps);
    expect(result).toMatchObject({ transport: 'mailto', status: 'failed' });
    expect(result.url).toBeUndefined();
  });
});

describe('deliverLead: github-issue', () => {
  it('prepares a new-issue URL with title, labels and a fenced token', async () => {
    const { deps } = setup();
    const lead = makeLead();
    const [result] = await deliverLead([issue(['lead', 'needs review'])], lead, deps);
    expect(result).toMatchObject({ transport: 'github-issue', status: 'prepared', detail: RESPONSE });
    const url = new URL(result.url as string);
    expect(`${url.origin}${url.pathname}`).toBe('https://github.com/acme/leads/issues/new');
    expect(url.searchParams.get('title')).toBe('New hot lead: Ada Lovelace');
    expect(url.searchParams.get('labels')).toBe('lead,needs review');
    const body = url.searchParams.get('body') as string;
    expect(body.startsWith(leadSummary(lead))).toBe(true);
    expect(body).toMatch(/```\nL1\.[A-Za-z0-9_-]+\n```/);
    expect(decodeLeadToken(body)).toEqual(lead);
  });

  it('leaves out the labels parameter when there are none', async () => {
    const { deps } = setup();
    const [result] = await deliverLead([issue()], makeLead(), deps);
    expect(new URL(result.url as string).searchParams.has('labels')).toBe(false);
  });

  it('shortens only the message when the URL grows too long', async () => {
    const { deps } = setup();
    const lead = makeLead({ message: 'x'.repeat(4000) });
    const [result] = await deliverLead([issue()], lead, deps);
    const url = result.url as string;
    const body = new URL(url).searchParams.get('body') as string;
    const shown = (body.split('Message:\n')[1] as string).split('\n')[0] as string;
    expect(url.length).toBeLessThanOrEqual(7000);
    expect(shown.endsWith('\u2026')).toBe(true);
    expect(shown.length).toBeLessThan(lead.message.length);
    expect(decodeLeadToken(body)?.message).toBe(lead.message);
  });

  it('fails cleanly on a malformed repository', async () => {
    const { deps } = setup();
    const [result] = await deliverLead([{ type: 'github-issue', repo: 'no-slash', labels: [] }], makeLead(), deps);
    expect(result).toMatchObject({ transport: 'github-issue', status: 'failed' });
  });
});

describe('deliverLead: webhook', () => {
  afterEach(() => vi.useRealTimers());

  it('POSTs the lead and its token as JSON and reports sent on 2xx', async () => {
    vi.useFakeTimers();
    const fetchFn = reply(200);
    const { deps } = setup(fetchFn);
    const lead = makeLead();
    const [result] = await deliverLead([webhook], lead, deps);
    expect(result).toEqual({ transport: 'webhook', status: 'sent', detail: RESPONSE });
    expect(fetchFn).toHaveBeenCalledTimes(1);
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://hooks.example.com/lead');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json');
    const payload = JSON.parse(init.body as string);
    expect(payload).toMatchObject({ id: 'lead-1', name: 'Ada Lovelace', score: 88, band: 'hot' });
    expect(payload).not.toHaveProperty('website');
    expect(decodeLeadToken(payload.token)).toEqual(lead);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('reports failed with the status for a non-2xx answer', async () => {
    for (const status of [301, 400, 500]) {
      const { deps } = setup(reply(status));
      const [result] = await deliverLead([webhook], makeLead(), deps);
      expect(result).toMatchObject({ transport: 'webhook', status: 'failed' });
      expect(result.detail).toContain(String(status));
    }
  });

  it('reports failed when the request rejects or throws', async () => {
    const rejecting = setup(vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))));
    expect(await deliverLead([webhook], makeLead(), rejecting.deps)).toEqual([{ transport: 'webhook', status: 'failed', detail: 'Failed to fetch' }]);
    const throwing = setup(
      vi.fn(() => {
        throw new Error('boom');
      }),
    );
    expect(await deliverLead([webhook], makeLead(), throwing.deps)).toEqual([{ transport: 'webhook', status: 'failed', detail: 'boom' }]);
    const odd = setup(vi.fn(() => Promise.reject('plain string')));
    expect((await deliverLead([webhook], makeLead(), odd.deps))[0].status).toBe('failed');
  });

  it('gives up after 8 seconds and aborts the request', async () => {
    vi.useFakeTimers();
    let signal: AbortSignal | undefined;
    const hanging = vi.fn((_url: string, init: RequestInit) => {
      signal = init.signal as AbortSignal;
      return new Promise<never>(() => {});
    });
    const { deps } = setup(hanging);
    const pending = deliverLead([webhook], makeLead(), deps);
    await vi.advanceTimersByTimeAsync(7999);
    expect(signal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    const [result] = await pending;
    expect(result).toMatchObject({ transport: 'webhook', status: 'failed' });
    expect(result.detail).toMatch(/timed out/i);
    expect(signal?.aborted).toBe(true);
  });

  it('copes with a fetch that rejects on abort', async () => {
    vi.useFakeTimers();
    const abortable = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<never>((_, reject) => {
          init.signal?.addEventListener('abort', () => reject(new DOMException('The operation was aborted.', 'AbortError')));
        }),
    );
    const { deps } = setup(abortable);
    const pending = deliverLead([webhook], makeLead(), deps);
    await vi.advanceTimersByTimeAsync(8000);
    expect((await pending)[0]).toMatchObject({ status: 'failed' });
  });

  it('refuses a non-http URL without calling fetch', async () => {
    const fetchFn = reply(200);
    const { deps } = setup(fetchFn);
    const [result] = await deliverLead([{ type: 'webhook', url: 'javascript:alert(1)' }], makeLead(), deps);
    expect(result.status).toBe('failed');
    expect(fetchFn).not.toHaveBeenCalled();
  });
});

describe('deliverLead: several transports', () => {
  it('runs all of them, in order, even when one fails', async () => {
    const { saveLocal, deps } = setup(vi.fn(() => Promise.reject(new Error('offline'))));
    const results = await deliverLead([local, mailto, webhook, issue(['lead'])], makeLead(), deps);
    expect(results.map((r) => [r.transport, r.status])).toEqual([
      ['local', 'saved'],
      ['mailto', 'prepared'],
      ['webhook', 'failed'],
      ['github-issue', 'prepared'],
    ]);
    expect(saveLocal).toHaveBeenCalledTimes(1);
  });

  it('keeps going when the local save throws', async () => {
    const { deps } = setup(reply(204));
    deps.saveLocal.mockImplementation(() => {
      throw new Error('denied');
    });
    const results = await deliverLead([local, webhook], makeLead(), deps);
    expect(results.map((r) => r.status)).toEqual(['failed', 'sent']);
  });

  it('reports an unknown transport as failed', async () => {
    const { deps } = setup();
    const results = await deliverLead([{ type: 'carrier-pigeon' } as unknown as Transport], makeLead(), deps);
    expect(results[0].status).toBe('failed');
  });

  it('returns an empty list for no transports', async () => {
    expect(await deliverLead([], makeLead(), setup().deps)).toEqual([]);
  });
});

describe('primaryOutcome', () => {
  const r = (status: DeliveryResult['status']): DeliveryResult => ({ transport: 'local', status });

  it('puts user action first, then a remote send, then a local save', () => {
    expect(primaryOutcome([r('saved'), r('sent'), r('prepared'), r('failed')])).toBe('prepared');
    expect(primaryOutcome([r('failed'), r('sent'), r('saved')])).toBe('sent');
    expect(primaryOutcome([r('failed'), r('saved')])).toBe('saved');
    expect(primaryOutcome([r('failed'), r('failed')])).toBe('failed');
  });

  it('treats no results as failed', () => {
    expect(primaryOutcome([])).toBe('failed');
  });
});
