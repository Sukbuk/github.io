import { activitiesToCsv, dealsToCsv, exportJson, importJson, reduce, validateState } from '../../../source/src/engine/crm';
import type { CrmAction, CrmState } from '../../../source/src/engine/crm';
import { NOW, crm, makeCtx, makeLead, seeded } from './helpers';

const S = seeded();

/** A state that exercises every optional field: an imported lead, a waiting lead, a quote, an archived deal. */
function richState(): CrmState {
  const ctx = makeCtx();
  const actions: CrmAction[] = [
    { type: 'lead/ingest', lead: makeLead({ quote: 'q-token' }) },
    { type: 'lead/ingest', lead: makeLead({ id: 'lead-2', email: 'b@other.example', company: undefined, phone: undefined }) },
    { type: 'lead/import', leadId: 'lead-1' },
    { type: 'deal/archive', id: 'd-seabrook-review' },
    { type: 'deal/update', id: 'd-kestrel-sync', patch: { quote: 'tok', expectedClose: '2027-03-01' } },
    { type: 'deal/move', id: 'd-redwood-workshop', stage: 'lost', lostReason: 'No response' },
    { type: 'contact/update', id: 'c-redwood', patch: { phone: '+1 555 0000' } },
  ];
  return actions.reduce((state, action) => reduce(state, action, ctx), S);
}

/** Wraps a mutated copy of the state in a valid envelope and imports it. */
function importMutated(mutate: (draft: Record<string, any>) => void, withConfig = false) {
  const draft = structuredClone(S) as unknown as Record<string, any>;
  mutate(draft);
  return importJson(JSON.stringify({ kind: 'crm-export', version: 1, state: draft }), withConfig ? crm : undefined);
}
const errorOf = (r: ReturnType<typeof importJson>) => (r.ok ? 'no error' : r.error);

describe('exportJson and importJson', () => {
  it('exports a pretty envelope with kind and version', () => {
    const text = exportJson(S);
    expect(text).toContain('\n  "kind": "crm-export"');
    const envelope = JSON.parse(text);
    expect(Object.keys(envelope)).toEqual(['kind', 'version', 'state']);
    expect(envelope).toMatchObject({ kind: 'crm-export', version: 1 });
    expect(envelope.state).toEqual(S);
  });

  it('round-trips the demo seed exactly', () => {
    const result = importJson(exportJson(S), crm);
    expect(result).toEqual({ ok: true, state: S });
  });

  it('round-trips a state with every optional field, an inbox and archived deals', () => {
    const rich = richState();
    expect(rich.inbox).toHaveLength(2);
    expect(rich.deals.some((d) => d.archived)).toBe(true);
    const result = importJson(exportJson(rich), crm);
    expect(result.ok && result.state).toEqual(rich);
    expect(exportJson(result.ok ? result.state : rich)).toBe(exportJson(rich));
  });

  it('round-trips an empty state', () => {
    const empty = { ...S, demo: false, accounts: [], contacts: [], deals: [], activities: [], tasks: [], inbox: [] };
    expect(importJson(exportJson(empty))).toEqual({ ok: true, state: empty });
  });

  it('reports text that is not JSON', () => {
    const r = importJson('{"kind": ');
    expect(r.ok).toBe(false);
    expect(errorOf(r)).toMatch(/^Not valid JSON: /);
    expect(errorOf(importJson(''))).toMatch(/^Not valid JSON: /);
  });

  it('reports a file that is not a CRM export', () => {
    const notExport = 'Not a CRM export: expected a JSON object';
    for (const text of ['[]', 'null', '42', '"text"']) expect(errorOf(importJson(text))).toBe(notExport);
    expect(errorOf(importJson('{}'))).toBe('Not a CRM export: expected kind "crm-export"');
    expect(errorOf(importJson('{"kind":"other","version":1,"state":{}}'))).toBe('Not a CRM export: expected kind "crm-export"');
    // The bare persisted state is not an export envelope.
    expect(errorOf(importJson(JSON.stringify(S)))).toBe('Not a CRM export: expected kind "crm-export"');
  });

  it('reports an unsupported envelope or state version', () => {
    expect(errorOf(importJson('{"kind":"crm-export","version":2,"state":{}}'))).toBe('Unsupported export version 2; this app reads version 1');
    expect(errorOf(importJson('{"kind":"crm-export","state":{}}'))).toBe('Unsupported export version nothing; this app reads version 1');
    expect(errorOf(importJson('{"kind":"crm-export","version":1}'))).toBe('The export has no "state"');
    expect(errorOf(importMutated((s) => { s.version = 2; }))).toBe('Unsupported state version 2; this app reads version 1');
    expect(errorOf(importJson('{"kind":"crm-export","version":1,"state":[]}'))).toBe('The state must be an object (got [])');
  });

  it('names the exact field for a wrong type or missing value', () => {
    expect(errorOf(importMutated((s) => { s.deals[3].value = 'abc'; }))).toBe('deals[3].value must be a finite number >= 0 (got "abc")');
    expect(errorOf(importMutated((s) => { s.deals[0].value = -1; }))).toBe('deals[0].value must be a finite number >= 0 (got -1)');
    expect(errorOf(importMutated((s) => { delete s.deals[1].title; }))).toBe('deals[1].title must be a non-empty string (got nothing)');
    expect(errorOf(importMutated((s) => { s.deals[0].score = 101; }))).toBe('deals[0].score must be a number from 0 to 100 (got 101)');
    expect(errorOf(importMutated((s) => { s.deals[0].packageIds = [1]; }))).toBe('deals[0].packageIds must be an array of strings (got [1])');
    expect(errorOf(importMutated((s) => { s.deals[0].archived = 'yes'; }))).toBe('deals[0].archived must be true or false (got "yes")');
    expect(errorOf(importMutated((s) => { s.accounts[2].createdAt = 'yesterday'; }))).toBe(
      'accounts[2].createdAt must be an ISO date-time such as 2027-01-15T12:00:00Z (got "yesterday")',
    );
    expect(errorOf(importMutated((s) => { s.deals[0].expectedClose = '2027-02-30'; }))).toBe(
      'deals[0].expectedClose must be a date in YYYY-MM-DD form (got "2027-02-30")',
    );
    expect(errorOf(importMutated((s) => { s.tasks[0].priority = 'urgent'; }))).toBe('tasks[0].priority must be one of low, normal, high (got "urgent")');
    expect(errorOf(importMutated((s) => { s.activities[0].type = 'fax'; }))).toMatch(/^activities\[0\]\.type must be one of note, email/);
    expect(errorOf(importMutated((s) => { s.demo = 'true'; }))).toBe('state.demo must be true or false (got "true")');
    expect(errorOf(importMutated((s) => { s.deals[2] = null; }))).toBe('deals[2] must be an object (got null)');
  });

  it('requires every collection to be an array', () => {
    for (const key of ['accounts', 'contacts', 'deals', 'activities', 'tasks', 'inbox']) {
      expect(errorOf(importMutated((s) => { delete s[key]; }))).toBe(`${key} must be an array (got nothing)`);
      expect(errorOf(importMutated((s) => { s[key] = {}; }))).toBe(`${key} must be an array (got {})`);
    }
  });

  it('refuses dangling references instead of dropping the record', () => {
    expect(errorOf(importMutated((s) => { s.deals[0].accountId = 'ghost'; }))).toBe('deals[0].accountId "ghost" does not match any account');
    expect(errorOf(importMutated((s) => { s.deals[4].contactId = 'ghost'; }))).toBe('deals[4].contactId "ghost" does not match any contact');
    expect(errorOf(importMutated((s) => { s.contacts[1].accountId = 'ghost'; }))).toBe('contacts[1].accountId "ghost" does not match any account');
    expect(errorOf(importMutated((s) => { s.activities[5].dealId = 'ghost'; }))).toBe('activities[5].dealId "ghost" does not match any deal');
    expect(errorOf(importMutated((s) => { s.tasks[1].dealId = 'ghost'; }))).toBe('tasks[1].dealId "ghost" does not match any deal');
    expect(errorOf(importMutated((s) => { s.deals[0].contactId = 'c-kestrel'; }))).toBe(
      'deals[0].contactId "c-kestrel" belongs to a different account than deals[0].accountId',
    );
  });

  it('refuses duplicate ids', () => {
    expect(errorOf(importMutated((s) => { s.deals[2].id = s.deals[0].id; }))).toBe('deals[2].id "d-meridian-phase-2" duplicates deals[0].id');
    expect(errorOf(importMutated((s) => { s.accounts[1].id = s.accounts[0].id; }))).toMatch(/^accounts\[1\]\.id .* duplicates accounts\[0\]\.id$/);
    expect(errorOf(importMutated((s) => { s.tasks[1].id = s.tasks[0].id; }))).toBe('tasks[1].id "t-1" duplicates tasks[0].id');
  });

  it('checks stage ids against the pipeline only when it is given', () => {
    const mutate = (s: Record<string, any>) => { s.deals[0].stage = 'ghost-stage'; };
    expect(importMutated(mutate).ok).toBe(true);
    expect(errorOf(importMutated(mutate, true))).toBe('deals[0].stage "ghost-stage" is not a stage in the pipeline configuration');
  });

  it('validates the lead inside inbox entries', () => {
    const lead = makeLead();
    const withInbox = (patch: Record<string, unknown>, entry: Record<string, unknown> = {}) => (s: Record<string, any>) => {
      s.inbox = [{ lead: { ...lead, ...patch }, receivedAt: NOW.toISOString(), status: 'new', ...entry }];
    };
    expect(importMutated(withInbox({})).ok).toBe(true);
    expect(errorOf(importMutated(withInbox({ email: '' })))).toBe('inbox[0].lead.email must be a non-empty string (got "")');
    expect(errorOf(importMutated(withInbox({ band: 'lukewarm' })))).toBe('inbox[0].lead.band must be one of hot, warm, cold (got "lukewarm")');
    expect(errorOf(importMutated(withInbox({ estimate: { expected: 'x', low: 1, high: 2, mrr: 0 } })))).toBe(
      'inbox[0].lead.estimate.expected must be a finite number (got "x")',
    );
    expect(errorOf(importMutated(withInbox({}, { status: 'pending' })))).toBe('inbox[0].status must be one of new, imported, dismissed (got "pending")');
    expect(errorOf(importMutated(withInbox({}, { dealId: 'ghost' })))).toBe('inbox[0].dealId "ghost" does not match any deal');
    expect(errorOf(importMutated((s) => {
      const entry = { lead, receivedAt: NOW.toISOString(), status: 'new' };
      s.inbox = [entry, entry];
    }))).toBe('inbox[1].lead.id "lead-1" duplicates inbox[0].lead.id');
  });

  it('truncates long offending values in a message', () => {
    const r = importMutated((s) => { s.deals[0].title = 5; s.deals[0].stage = 'x'.repeat(100); });
    expect(errorOf(r)).toBe('deals[0].title must be a non-empty string (got 5)');
    const long = importMutated((s) => { s.deals[0].value = 'y'.repeat(100); });
    expect(errorOf(long)).toMatch(/\(got "y{36}\.\.\.\)$/);
  });

  it('validateState returns the very object it was given when it is valid', () => {
    const result = validateState(S, crm);
    expect(result.ok && result.state).toBe(S);
  });
});

/** Minimal RFC 4180 reader, used to prove the writer's output parses back to the original cells. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\r' && text[i + 1] === '\n') { row.push(field); rows.push(row); row = []; field = ''; i++; }
    else field += c;
  }
  row.push(field);
  rows.push(row);
  return rows;
}

describe('dealsToCsv', () => {
  const header = 'id,title,account,contact,email,stage,value,mrr,score,source,track,created,touched,expected_close,closed,lost_reason';
  const title = (t: string, id = 'd-kestrel-sync'): CrmState => ({
    ...S,
    deals: S.deals.map((d) => (d.id === id ? { ...d, title: t } : d)),
  });
  const titleCell = (state: CrmState, id = 'd-kestrel-sync') => {
    const rows = parseCsv(dealsToCsv(state, crm));
    return rows.find((r) => r[0] === id)![1];
  };

  it('writes the agreed columns and one CRLF-terminated-between row per deal', () => {
    const csv = dealsToCsv(S, crm);
    expect(csv.split('\r\n')[0]).toBe(header);
    expect(csv.endsWith('\r\n')).toBe(false);
    const rows = parseCsv(csv);
    expect(rows).toHaveLength(S.deals.length + 1);
    expect(rows.every((r) => r.length === 16)).toBe(true);
  });

  it('shows names, labels and dates for a deal', () => {
    const row = parseCsv(dealsToCsv(S, crm)).find((r) => r[0] === 'd-brightfield-care')!;
    const d = S.deals.find((x) => x.id === 'd-brightfield-care')!;
    expect(row).toEqual([
      'd-brightfield-care', 'Care Growth for the leasing portal', 'Brightfield Developers', 'Sam Adeyemi', 'sam.adeyemi@brightfield.example',
      'Won', '38400', '3200', '80', 'Referral', 'run', d.createdAt, d.touchedAt, '', d.closedAt, '',
    ]);
    const lost = parseCsv(dealsToCsv(S, crm)).find((r) => r[0] === 'd-anvil-portal')!;
    expect(lost.slice(5, 6).concat(lost[9], lost[15])).toEqual(['Lost', 'Instant quote', 'Chose to build in-house']);
  });

  it('quotes commas, quotes and line breaks and parses back to the same text', () => {
    const awkward = 'Phase 2, "big" rollout\nline two';
    const csv = dealsToCsv(title(awkward), crm);
    expect(csv).toContain('"Phase 2, ""big"" rollout\nline two"');
    expect(titleCell(title(awkward))).toBe(awkward);
    expect(parseCsv(csv)).toHaveLength(S.deals.length + 1);
    expect(titleCell(title('plain title'))).toBe('plain title');
    expect(dealsToCsv(title('plain title'), crm)).not.toContain('"plain title"');
  });

  it('prefixes cells that start with a formula character, so spreadsheets read them as text', () => {
    for (const trigger of ['=', '+', '-', '@']) {
      const risky = `${trigger}SUM(A1:A9)`;
      expect(titleCell(title(risky))).toBe(`'${risky}`);
    }
    expect(titleCell(title('\t=cmd'))).toBe("'\t=cmd");
    expect(titleCell(title('=HYPERLINK("http://x.example","y")'))).toBe(`'=HYPERLINK("http://x.example","y")`);
    expect(dealsToCsv(title('=1+1'), crm)).toContain(",'=1+1,");
    // A trigger anywhere but the start is left alone, and so are numbers.
    expect(titleCell(title('a=b'))).toBe('a=b');
    const row = parseCsv(dealsToCsv(S, crm)).find((r) => r[0] === 'd-kestrel-sync')!;
    expect(row[6]).toBe('22000');
  });

  it('guards every text column, not only the title', () => {
    const state: CrmState = {
      ...S,
      accounts: S.accounts.map((a) => (a.id === 'kestrel-controls' ? { ...a, name: '=evil()' } : a)),
      contacts: S.contacts.map((c) => (c.id === 'c-kestrel' ? { ...c, name: '+cmd', email: '@x.example' } : c)),
      deals: S.deals.map((d) => (d.id === 'd-kestrel-sync' ? { ...d, track: '-track' } : d)),
    };
    const row = parseCsv(dealsToCsv(state, crm)).find((r) => r[0] === 'd-kestrel-sync')!;
    expect([row[2], row[3], row[4], row[10]]).toEqual(["'=evil()", "'+cmd", "'@x.example", "'-track"]);
  });

  it('leaves archived deals out unless asked', () => {
    const archived = { ...S, deals: S.deals.map((d) => (d.id === 'd-kestrel-sync' ? { ...d, archived: true } : d)) };
    expect(parseCsv(dealsToCsv(archived, crm))).toHaveLength(S.deals.length);
    expect(parseCsv(dealsToCsv(archived, crm, { includeArchived: true }))).toHaveLength(S.deals.length + 1);
    expect(dealsToCsv(archived, crm)).not.toContain('d-kestrel-sync');
  });

  it('falls back to raw ids for unknown stages and sources, and blanks missing links', () => {
    const odd: CrmState = {
      ...S,
      deals: S.deals.map((d) => (d.id === 'd-kestrel-sync' ? { ...d, stage: 'ghost', source: 'podcast' } : d)),
      contacts: S.contacts.filter((c) => c.id !== 'c-kestrel'),
    };
    const row = parseCsv(dealsToCsv(odd, crm)).find((r) => r[0] === 'd-kestrel-sync')!;
    expect([row[3], row[4], row[5], row[9]]).toEqual(['', '', 'ghost', 'podcast']);
  });

  it('is just the header for an empty pipeline', () => {
    expect(dealsToCsv({ ...S, deals: [] }, crm)).toBe(header);
  });
});

describe('activitiesToCsv', () => {
  it('writes one row per activity with the deal title', () => {
    const rows = parseCsv(activitiesToCsv(S));
    expect(rows[0]).toEqual(['id', 'deal_id', 'deal', 'type', 'at', 'text']);
    expect(rows).toHaveLength(S.activities.length + 1);
    const first = S.activities[0];
    expect(rows[1]).toEqual([first.id, first.dealId, 'Charger placement automation, phase 2', first.type, first.at, first.text]);
  });

  it('quotes awkward text and guards formulas', () => {
    const state: CrmState = {
      ...S,
      activities: [
        { id: 'a1', dealId: 'd-kestrel-sync', type: 'note', at: NOW.toISOString(), text: 'Said "yes", then\r\nwent quiet' },
        { id: 'a2', dealId: 'd-kestrel-sync', type: 'note', at: NOW.toISOString(), text: '=2+5' },
        { id: 'a3', dealId: 'ghost', type: 'system', at: NOW.toISOString(), text: '' },
      ],
    };
    const rows = parseCsv(activitiesToCsv(state));
    expect(rows[1][5]).toBe('Said "yes", then\r\nwent quiet');
    expect(rows[2][5]).toBe("'=2+5");
    expect(rows[3].slice(2, 3)).toEqual(['']);
    expect(rows).toHaveLength(4);
  });

  it('is just the header when there is no activity', () => {
    expect(activitiesToCsv({ ...S, activities: [] })).toBe('id,deal_id,deal,type,at,text');
  });
});
