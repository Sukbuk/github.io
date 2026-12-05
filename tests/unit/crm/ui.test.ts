import { content } from '../../../source/src/content';
import { exportJson, forecastByMonth, importJson, type CrmState } from '../../../source/src/engine/crm';
import {
  CRM_PATHS, DRAG_MIME, NO_FILTERS, accountRows, attention, axisTicks, barPercents, boardColumns, checkImportFile,
  columnChart, csvForDownload, dayDelta, dealRows, describeTransport, dueLabel, exportFilename, extractQuoteToken, followUpDraft,
  forecastBuckets, formatAge, formatBytes, formatPercent, groupTasks, hasFilters, mailtoUrl, monthLabel, moveOptions,
  navCounts, nextSort, niceCeil, parseAccountEdit, parseContactEdit, parseDealEdit, parseMoney, parseNewDeal, parseTask,
  previewTokens, quoteLink, quoteView, relativeTime, resolveMove, scoreExplanation, searchTarget, slaClock, sortRows,
  stackSegments, stateCounts, storageSize, telUrl, localStorageAvailable,
  type NewDealInput,
} from '../../../source/src/engine/crm/ui';
import { encodeLeadToken } from '../../../source/src/engine/leads';
import { defaultSelection, encodeQuote } from '../../../source/src/engine/pricing';
import { DAY, HOUR, NOW, crm, counter, makeLead, seeded } from './helpers';

const state = seeded();
const open = (s: CrmState) => s.deals.filter((d) => !d.archived && crm.stages.find((st) => st.id === d.stage)?.kind === 'open');

describe('formatting', () => {
  it('relativeTime picks the coarsest honest unit and the right direction', () => {
    const at = (ms: number) => new Date(NOW.getTime() + ms).toISOString();
    expect(relativeTime(at(-20_000), NOW)).toBe('just now');
    expect(relativeTime(at(-5 * 60_000), NOW)).toBe('5 min ago');
    expect(relativeTime(at(-3 * HOUR), NOW)).toBe('3 h ago');
    expect(relativeTime(at(2 * HOUR), NOW)).toBe('in 2 h');
    expect(relativeTime(at(-12 * DAY), NOW)).toBe('12 d ago');
    expect(relativeTime(at(-90 * DAY), NOW)).toMatch(/2026/);
    expect(relativeTime('nonsense', NOW)).toBe('\u2014');
  });

  it('dueLabel is relative to the UTC day and tones overdue work', () => {
    expect(dueLabel('2027-01-14', NOW)).toEqual({ text: 'Overdue 1 d', tone: 'overdue' });
    expect(dueLabel('2027-01-15', NOW)).toEqual({ text: 'Today', tone: 'today' });
    expect(dueLabel('2027-01-16', NOW)).toEqual({ text: 'Tomorrow', tone: 'soon' });
    expect(dueLabel('2027-01-20', NOW)).toEqual({ text: 'In 5 d', tone: 'soon' });
    expect(dueLabel('2027-03-01', NOW).tone).toBe('later');
    expect(dayDelta('2027-01-25', NOW)).toBe(10);
  });

  it('parseMoney accepts plain amounts and k/m shorthand, and nothing else', () => {
    expect(parseMoney('12000')).toBe(12000);
    expect(parseMoney('$12,000')).toBe(12000);
    expect(parseMoney('12k')).toBe(12000);
    expect(parseMoney('1.5M')).toBe(1_500_000);
    expect(parseMoney('')).toBeNull();
    expect(parseMoney('-5')).toBeNull();
    expect(parseMoney('abc')).toBeNull();
    expect(parseMoney('1e6')).toBeNull();
  });

  it('formats percentages, sizes, ages and months', () => {
    expect(formatPercent(0.376)).toBe('38%');
    expect(formatPercent(null)).toBe('\u2014');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 kB');
    expect(formatBytes(3 * 1024 * 1024)).toBe('3.00 MB');
    expect(formatAge(5.9)).toBe('5 h');
    expect(formatAge(72)).toBe('3 d');
    expect(monthLabel('2027-03')).toBe('Mar');
    expect(monthLabel('2027-01', true)).toBe('Jan 27');
    expect(monthLabel('bad')).toBe('bad');
  });
});

describe('board, rows and sorting', () => {
  it('boardColumns has one column per stage in manifest order and every live deal appears once', () => {
    const cols = boardColumns(state, crm, NO_FILTERS, NOW);
    expect(cols.map((c) => c.stage.id)).toEqual(crm.stages.map((s) => s.id));
    const ids = cols.flatMap((c) => c.rows.map((r) => r.deal.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBe(state.deals.filter((d) => !d.archived).length);
  });

  it('column totals are the sum of their cards and weighted uses the stage probability', () => {
    for (const col of boardColumns(state, crm, NO_FILTERS, NOW)) {
      expect(col.value).toBe(col.rows.reduce((n, r) => n + r.deal.value, 0));
      expect(col.weighted).toBeCloseTo(col.value * col.stage.probability, 6);
    }
  });

  it('filters by text, source, track and staleness', () => {
    const all = dealRows(state, crm, NO_FILTERS, NOW);
    const sample = all[0].deal;
    const byText = dealRows(state, crm, { ...NO_FILTERS, query: sample.title.split(' ')[0] }, NOW);
    expect(byText.some((r) => r.deal.id === sample.id)).toBe(true);
    expect(byText.length).toBeLessThanOrEqual(all.length);

    const bySource = dealRows(state, crm, { ...NO_FILTERS, source: sample.source }, NOW);
    expect(bySource.every((r) => r.deal.source === sample.source)).toBe(true);

    const byTrack = dealRows(state, crm, { ...NO_FILTERS, track: sample.track }, NOW);
    expect(byTrack.every((r) => r.deal.track === sample.track)).toBe(true);

    const stale = dealRows(state, crm, { ...NO_FILTERS, onlyStale: true }, NOW);
    expect(stale.length).toBeGreaterThan(0);
    expect(stale.every((r) => r.stale)).toBe(true);
    expect(hasFilters(NO_FILTERS)).toBe(false);
    expect(hasFilters({ ...NO_FILTERS, onlyStale: true })).toBe(true);
    expect(hasFilters({ ...NO_FILTERS, query: '  ' })).toBe(false);
  });

  it('a row carries the earliest open task and flags it when overdue', () => {
    const withTask = dealRows(state, crm, NO_FILTERS, NOW).filter((r) => r.nextTask);
    expect(withTask.length).toBeGreaterThan(0);
    for (const r of withTask) {
      expect(r.nextTask!.done).toBe(false);
      expect(r.overdueTask).toBe(r.nextTask!.due < '2027-01-15');
    }
  });

  it('sortRows orders both ways, keeps deals without a close date last, and does not mutate', () => {
    const rows = dealRows(state, crm, NO_FILTERS, NOW);
    const before = rows.map((r) => r.deal.id);
    const asc = sortRows(rows, { key: 'value', dir: 'asc' }).map((r) => r.deal.value);
    const desc = sortRows(rows, { key: 'value', dir: 'desc' }).map((r) => r.deal.value);
    expect(asc).toEqual([...asc].sort((a, b) => a - b));
    expect(desc).toEqual([...asc].reverse());
    expect(rows.map((r) => r.deal.id)).toEqual(before);

    for (const dir of ['asc', 'desc'] as const) {
      const closes = sortRows(rows, { key: 'close', dir }).map((r) => r.deal.expectedClose);
      const firstMissing = closes.indexOf(undefined);
      if (firstMissing >= 0) expect(closes.slice(firstMissing).every((c) => c === undefined)).toBe(true);
    }
    const titles = sortRows(rows, { key: 'title', dir: 'asc' }).map((r) => r.deal.title.toLowerCase());
    expect(titles).toEqual([...titles].sort((a, b) => a.localeCompare(b)));
  });

  it('nextSort flips the active column and picks a sensible first direction', () => {
    expect(nextSort({ key: 'value', dir: 'desc' }, 'value')).toEqual({ key: 'value', dir: 'asc' });
    expect(nextSort({ key: 'value', dir: 'asc' }, 'title')).toEqual({ key: 'title', dir: 'asc' });
    expect(nextSort({ key: 'title', dir: 'asc' }, 'score')).toEqual({ key: 'score', dir: 'desc' });
  });
});

describe('resolveMove', () => {
  const deal = state.deals.find((d) => d.stage === 'discovery')!;
  const lostId = crm.stages.find((s) => s.kind === 'lost')!.id;
  const wonId = crm.stages.find((s) => s.kind === 'won')!.id;

  it('ignores a drop on the same or an unknown stage', () => {
    expect(resolveMove(crm, deal, deal.stage)).toEqual({ kind: 'none' });
    expect(resolveMove(crm, deal, 'no-such-stage')).toEqual({ kind: 'none' });
  });

  it('open stages move directly; lost needs a reason; won needs a confirmation', () => {
    expect(resolveMove(crm, deal, 'proposal')).toMatchObject({ kind: 'move', reopens: false });
    expect(resolveMove(crm, deal, lostId).kind).toBe('lost');
    expect(resolveMove(crm, deal, wonId).kind).toBe('won');
    expect(resolveMove(crm, { stage: wonId }, 'discovery')).toMatchObject({ kind: 'move', reopens: true });
  });

  it('moveOptions lists every stage once and marks the current one', () => {
    const options = moveOptions(crm, deal);
    expect(options.map((o) => o.stage.id)).toEqual(crm.stages.map((s) => s.id));
    expect(options.filter((o) => o.current).map((o) => o.stage.id)).toEqual([deal.stage]);
    expect(options.find((o) => o.current)!.outcome.kind).toBe('none');
  });

  it('exposes a stable drag type and route table', () => {
    expect(DRAG_MIME).toMatch(/^application\//);
    expect(Object.values(CRM_PATHS).every((p) => p.startsWith('/crm'))).toBe(true);
  });
});

describe('navigation counts and attention', () => {
  it('counts only new leads, overdue tasks and stale deals', () => {
    const s: CrmState = { ...state, inbox: [
      { lead: makeLead({ id: 'a' }), receivedAt: NOW.toISOString(), status: 'new' },
      { lead: makeLead({ id: 'b' }), receivedAt: NOW.toISOString(), status: 'dismissed' },
    ] };
    const counts = navCounts(s, crm, NOW);
    expect(counts.inbox).toBe(1);
    expect(counts.stale).toBe(dealRows(s, crm, { ...NO_FILTERS, onlyStale: true }, NOW).filter((r) => r.stage?.kind === 'open').length);
    expect(counts.overdue).toBeGreaterThanOrEqual(0);
  });

  it('attention covers breaches, stale deals and due tasks, and every deal item points at a real deal', () => {
    const waiting: CrmState = { ...state, inbox: [
      { lead: makeLead({ id: 'old', name: 'Old Lead' }), receivedAt: new Date(NOW.getTime() - 5 * DAY).toISOString(), status: 'new' },
    ] };
    const a = attention(waiting, crm, NOW);
    expect(a.total).toBe(a.sla.length + a.stale.length + a.tasks.length);
    expect(a.sla.some((i) => i.to === CRM_PATHS.inbox && i.title.includes('Old Lead'))).toBe(true);
    const ids = new Set(waiting.deals.map((d) => d.id));
    for (const item of [...a.sla, ...a.stale, ...a.tasks]) {
      expect(item.dealId !== undefined || item.to !== undefined).toBe(true);
      if (item.dealId) expect(ids.has(item.dealId)).toBe(true);
    }
    expect(new Set([...a.sla, ...a.stale, ...a.tasks].map((i) => i.key)).size).toBe(a.total);
  });
});

describe('groupTasks', () => {
  it('splits open tasks by day, puts completed ones last, and hides archived deals', () => {
    const base = state.tasks[0];
    const mk = (id: string, due: string, done = false, dealId?: string) => ({ ...base, id, due, done, ...(dealId ? { dealId } : { dealId: undefined }) });
    const archivedDeal = { ...state.deals[0], id: 'arch', archived: true };
    const s: CrmState = {
      ...state,
      deals: [...state.deals, archivedDeal],
      tasks: [mk('t-over', '2027-01-10'), mk('t-today', '2027-01-15'), mk('t-far', '2027-06-01'), mk('t-done', '2027-01-12', true), mk('t-hidden', '2027-01-10', false, 'arch')],
    };
    const g = groupTasks(s, NOW);
    expect(g.overdue.map((t) => t.id)).toEqual(['t-over']);
    expect(g.today.map((t) => t.id)).toEqual(['t-today']);
    expect(g.upcoming.map((t) => t.id)).toEqual(['t-far']);
    expect(g.done.map((t) => t.id)).toEqual(['t-done']);
  });
});

describe('accountRows', () => {
  it('lists accounts A to Z with totals taken from live deals', () => {
    const rows = accountRows(state, crm);
    expect(rows.map((r) => r.account.name)).toEqual([...rows.map((r) => r.account.name)].sort((a, b) => a.localeCompare(b)));
    for (const r of rows) {
      const kind = (id: string) => crm.stages.find((s) => s.id === id)!.kind;
      expect(r.wonValue).toBe(r.deals.filter((d) => kind(d.stage) === 'won').reduce((n, d) => n + d.value, 0));
      expect(r.openCount).toBe(r.deals.filter((d) => kind(d.stage) === 'open').length);
    }
  });

  it('every query token must match the account, a contact or a deal, ignoring case and accents', () => {
    const target = state.accounts[0];
    const hit = accountRows(state, crm, target.name.toUpperCase());
    expect(hit.some((r) => r.account.id === target.id)).toBe(true);
    expect(accountRows(state, crm, `${target.name} zzzzqqqq`)).toHaveLength(0);
    const contact = state.contacts[0];
    expect(accountRows(state, crm, contact.email).some((r) => r.account.id === contact.accountId)).toBe(true);
  });

  it('searchTarget sends contacts to their account', () => {
    const contact = state.contacts[0];
    const hit = (kind: 'deal' | 'account' | 'contact', id: string) => ({ kind, id, title: '', subtitle: '', score: 1 });
    expect(searchTarget(hit('contact', contact.id), state)).toEqual({ kind: 'account', id: contact.accountId });
    expect(searchTarget(hit('deal', 'x'), state)).toEqual({ kind: 'deal', id: 'x' });
    expect(searchTarget(hit('contact', 'gone'), state)).toBeNull();
  });
});

describe('lead tokens', () => {
  it('previews each token as ready, duplicate or invalid before anything is imported', () => {
    const fresh = makeLead({ id: 'fresh' });
    const dup = makeLead({ id: 'dup' });
    const s: CrmState = { ...state, inbox: [{ lead: dup, receivedAt: NOW.toISOString(), status: 'new' }] };
    const text = `Hello,\n${encodeLeadToken(fresh)}\nand again ${encodeLeadToken(dup)}\nand L1.not-a-token-at-all`;
    const preview = previewTokens(text, s);
    expect(preview.map((p) => p.status)).toEqual(['ready', 'duplicate', 'invalid']);
    expect(preview[0].lead?.id).toBe('fresh');
    expect(preview[2].problem).toBeTruthy();
    expect(previewTokens('no tokens here', s)).toEqual([]);
  });

  it('slaClock marks a lead breached only once it is older than the limit', () => {
    const at = (h: number) => new Date(NOW.getTime() - h * HOUR).toISOString();
    expect(slaClock(at(10), NOW, 48)).toMatchObject({ breached: false, label: 'Reply due in 38 h' });
    expect(slaClock(at(48), NOW, 48).breached).toBe(false);
    expect(slaClock(at(60), NOW, 48)).toMatchObject({ breached: true, label: 'Reply overdue by 12 h' });
    expect(slaClock(at(-5), NOW, 48).ageHours).toBe(0);
  });

  it('describes every configured transport', () => {
    for (const t of content.engine.leads.transports) expect(describeTransport(t.type).detail).not.toBe('');
  });

  it('explains a score from the recorded reasons, or from the thresholds when there are none', () => {
    const deal = state.deals[0];
    const plain = scoreExplanation(deal, state, crm);
    expect(plain.recorded).toBe(false);
    expect(plain.summary).toContain(String(deal.score));

    const lead = makeLead({ id: 'l1', score: 80 });
    const linked: CrmState = { ...state, inbox: [{ lead, receivedAt: NOW.toISOString(), status: 'imported', dealId: deal.id }] };
    const withReasons = scoreExplanation(deal, linked, crm);
    expect(withReasons.recorded).toBe(true);
    expect(withReasons.reasons).toEqual(lead.reasons);
    expect(withReasons.summary).toContain('scored 80');
  });
});

describe('quote on a deal', () => {
  const { pricing, process, engine } = content;
  const token = encodeQuote({ items: [defaultSelection(pricing, 'discovery-sprint'), defaultSelection(pricing, 'care-growth')] });

  it('decodes and prices a quote token with the quote page engine', () => {
    const view = quoteView(token, pricing, process, engine.capacity.nextStart, NOW);
    expect(view).not.toBeNull();
    expect(view!.items).toHaveLength(2);
    expect(view!.items[0].label).toBeTruthy();
    expect(view!.monthly).toMatch(/\/month$/);
    expect(view!.oneTime).not.toBeNull();
  });

  it('returns null for a token it cannot read and builds an encoded link', () => {
    expect(quoteView('q1.garbage', pricing, process, engine.capacity.nextStart, NOW)).toBeNull();
    expect(quoteLink(token)).toBe(`/quote?q=${encodeURIComponent(token)}`);
  });

  it('extractQuoteToken takes a bare token or a quote link, and rejects anything unreadable', () => {
    expect(extractQuoteToken(`  ${token}  `, pricing)).toBe(token);
    expect(extractQuoteToken(`https://example.test${quoteLink(token)}`, pricing)).toBe(token);
    expect(extractQuoteToken('https://example.test/quote?q=q1.garbage', pricing)).toBeNull();
    expect(extractQuoteToken('', pricing)).toBeNull();
  });
});

describe('follow-up email', () => {
  it('uses only what the record holds', () => {
    const draft = followUpDraft({
      contactName: 'Priya Nair', accountName: 'Northwind', dealTitle: 'BOM automation',
      lastTouch: { kind: 'call', at: '2027-01-10T09:00:00.000Z' }, quoteLabels: ['Launchpad'], sender: 'Suko',
    });
    expect(draft.subject).toBe('Re: BOM automation');
    expect(draft.body).toContain('Hi Priya,');
    expect(draft.body).toContain('Our last call was on');
    expect(draft.body).toContain('Launchpad');
    expect(draft.body.endsWith('Suko')).toBe(true);
  });

  it('omits the last-touch and quote lines when there is nothing to say', () => {
    const draft = followUpDraft({ contactName: '', accountName: 'Northwind', dealTitle: 'X', lastTouch: { kind: 'note', at: '2027-01-10T09:00:00.000Z' }, sender: 'Suko' });
    expect(draft.body).toContain('Hi there,');
    expect(draft.body).not.toContain('last');
    expect(draft.body).not.toContain('quote');
  });

  it('builds a safe mailto link', () => {
    const url = mailtoUrl('priya@northwind.example', { subject: 'Re: A & B', body: 'line1\nline2' });
    expect(url.startsWith('mailto:priya@northwind.example?subject=')).toBe(true);
    expect(url).toContain('Re%3A%20A%20%26%20B');
    expect(url).toContain('line1%0D%0Aline2');
    expect(mailtoUrl('not an address', { subject: 's', body: 'b' }).startsWith('mailto:?subject=')).toBe(true);
    expect(telUrl('+1 (555) 010-0100')).toBe('tel:+15550100100');
  });
});

describe('form parsing', () => {
  it('parseDealEdit validates and normalises', () => {
    const ok = parseDealEdit({ title: ' Plugin ', value: '12k', mrr: '', expectedClose: '2027-03-01', score: '72.6', summary: 'notes' });
    expect(ok).toEqual({ ok: true, value: { title: 'Plugin', value: 12000, mrr: 0, expectedClose: '2027-03-01', score: 73, summary: 'notes' } });
    const cleared = parseDealEdit({ title: 'A', value: '0', mrr: '0', expectedClose: '', score: '', summary: '' });
    expect(cleared.ok && cleared.value.expectedClose).toBeNull();
    const bad = parseDealEdit({ title: '', value: 'lots', mrr: '', expectedClose: '2027-02-30', score: '140', summary: '' });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(Object.keys(bad.errors).sort()).toEqual(['expectedClose', 'score', 'title', 'value']);
  });

  const valid: NewDealInput = {
    title: 'Revit add-in', accountId: '', accountName: 'Acme Design', industry: 'AEC', location: 'Leeds',
    contactId: '', contactName: 'Ada Reed', contactEmail: 'ada@acme.example', contactPhone: '',
    value: '20k', mrr: '', source: crm.sources[0].id, track: content.tracks[0].id, stage: crm.stages[0].id,
    expectedClose: '', summary: '',
  };
  const ctx = () => ({ crm, state, newId: counter('new-') });

  it('parseNewDeal builds a create action with a new account and contact', () => {
    const result = parseNewDeal(valid, ctx());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.dealId).toBe('new-1');
    const { action } = result.value;
    expect(action.account?.name).toBe('Acme Design');
    expect(action.contact?.email).toBe('ada@acme.example');
    expect(action.deal).toMatchObject({ id: 'new-1', value: 20000, stage: crm.stages[0].id });
    expect(action.accountId).toBeUndefined();
  });

  it('parseNewDeal reuses an existing account and contact, and rejects mismatches', () => {
    const contact = state.contacts[0];
    const reuse = parseNewDeal({ ...valid, accountId: contact.accountId, contactId: contact.id }, ctx());
    expect(reuse.ok && reuse.value.action.accountId).toBe(contact.accountId);
    expect(reuse.ok && reuse.value.action.contactId).toBe(contact.id);

    const other = state.contacts.find((c) => c.accountId !== contact.accountId)!;
    const mismatch = parseNewDeal({ ...valid, accountId: contact.accountId, contactId: other.id }, ctx());
    expect(mismatch.ok).toBe(false);
  });

  it('parseNewDeal reports every problem by field', () => {
    const wonId = crm.stages.find((s) => s.kind === 'won')!.id;
    const bad = parseNewDeal({ ...valid, title: '', accountName: '', contactEmail: 'nope', stage: wonId, source: 'x', track: '', value: '?' }, ctx());
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(Object.keys(bad.errors).sort()).toEqual(['accountName', 'contactEmail', 'source', 'stage', 'title', 'track', 'value']);
  });

  it('parseTask, parseAccountEdit and parseContactEdit', () => {
    expect(parseTask({ title: ' Call ', due: '2027-02-01', priority: 'high' }, 'd1')).toEqual({ ok: true, value: { title: 'Call', due: '2027-02-01', priority: 'high', dealId: 'd1' } });
    expect(parseTask({ title: '', due: 'soon', priority: 'low' }).ok).toBe(false);
    expect(parseAccountEdit({ name: ' ', industry: '', size: '', location: '' }).ok).toBe(false);
    const contact = parseContactEdit({ name: 'Ada', title: 'CTO', email: 'ada@acme.example', phone: '  ' });
    expect(contact.ok && contact.value.phone).toBeNull();
    expect(parseContactEdit({ name: 'Ada', title: '', email: 'ada@acme', phone: '' }).ok).toBe(false);
  });
});

describe('data and files', () => {
  it('counts and sizes the state', () => {
    const counts = stateCounts(state);
    expect(counts.deals).toBe(state.deals.length);
    expect(counts.inbox).toBe(state.inbox.length);
    expect(storageSize(state)).toBeGreaterThan(1000);
  });

  it('reports no localStorage outside a browser instead of throwing', () => {
    expect(localStorageAvailable()).toBe(false);
  });

  it('names exports by kind and day, and prefixes CSV with a byte order mark', () => {
    expect(exportFilename('backup', NOW)).toBe('crm-backup-2027-01-15.json');
    expect(exportFilename('deals', NOW)).toBe('crm-deals-2027-01-15.csv');
    expect(csvForDownload('a,b').charCodeAt(0)).toBe(0xfeff);
  });

  it('refuses empty and oversized import files before reading them', () => {
    expect(checkImportFile({ name: 'a.json', size: 0 })).toMatch(/empty/);
    expect(checkImportFile({ name: 'a.json', size: 6 * 1024 * 1024 })).toMatch(/limit/);
    expect(checkImportFile({ name: 'a.json', size: 100 })).toBeNull();
  });

  it('an exported backup is accepted by the importer the console uses', () => {
    const result = importJson(exportJson(state), crm);
    expect(result.ok).toBe(true);
  });
});

describe('chart geometry', () => {
  it('niceCeil rounds up to 1, 2, 2.5, 5 times a power of ten', () => {
    expect(niceCeil(0)).toBe(1);
    expect(niceCeil(-3)).toBe(1);
    expect(niceCeil(1)).toBe(1);
    expect(niceCeil(1.1)).toBe(2);
    expect(niceCeil(2.2)).toBe(2.5);
    expect(niceCeil(3)).toBe(5);
    expect(niceCeil(84000)).toBe(100000);
    expect(niceCeil(230000)).toBe(250000);
    expect(niceCeil(Number.NaN)).toBe(1);
  });

  it('axisTicks starts at zero and ends at the nice maximum', () => {
    const ticks = axisTicks(84000, 4);
    expect(ticks).toEqual([0, 25000, 50000, 75000, 100000]);
  });

  it('columnChart scales bars to the plot, keeps small values visible and nests the inner bar', () => {
    const box = { width: 400, height: 200, padLeft: 40, padRight: 10, padTop: 10, padBottom: 30, gap: 10, maxBarWidth: 48 };
    const g = columnChart([{ outer: 100, inner: 50 }, { outer: 1, inner: 0 }, { outer: 0, inner: 0 }], box);
    expect(g.max).toBe(100);
    expect(g.baseline).toBe(170);
    expect(g.bars[0].outerH).toBeCloseTo(160);
    expect(g.bars[0].innerH).toBeCloseTo(80);
    expect(g.bars[1].outerH).toBe(2);
    expect(g.bars[2].outerH).toBe(0);
    for (const b of g.bars) {
      expect(b.width).toBeLessThanOrEqual(48);
      expect(b.x).toBeGreaterThanOrEqual(40);
      expect(b.x + b.width).toBeLessThanOrEqual(390);
      expect(b.innerH).toBeLessThanOrEqual(b.outerH);
      expect(b.outerY + b.outerH).toBeCloseTo(g.baseline);
    }
    expect(g.ticks[0].y).toBeCloseTo(g.baseline);
    expect(columnChart([], box).bars).toEqual([]);
  });

  it('barPercents and stackSegments cope with zeros', () => {
    expect(barPercents([50, 100, 0, 1])).toEqual([50, 100, 0, 2]);
    expect(barPercents([0, 0])).toEqual([0, 0]);
    expect(barPercents([5], 10)).toEqual([50]);
    const segs = stackSegments([1, 1, 2], 100);
    expect(segs.map((s) => s.width)).toEqual([25, 25, 50]);
    expect(segs.map((s) => s.x)).toEqual([0, 25, 50]);
    expect(stackSegments([0, 0], 100).every((s) => s.width === 0)).toBe(true);
  });

  it('forecastBuckets accounts for every open deal exactly once', () => {
    const forecast = forecastByMonth(state, crm, NOW, 6);
    const buckets = forecastBuckets(forecast);
    expect(buckets.reduce((n, b) => n + b.count, 0)).toBe(open(state).length);
    expect(buckets.reduce((n, b) => n + b.value, 0)).toBe(open(state).reduce((n, d) => n + d.value, 0));
    expect(new Set(buckets.map((b) => b.key)).size).toBe(buckets.length);
    expect(buckets.filter((b) => ['overdue', 'later', 'unscheduled'].includes(b.key)).every((b) => b.count > 0)).toBe(true);
  });
});
