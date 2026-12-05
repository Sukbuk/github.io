import { reduce } from '../../../source/src/engine/crm';
import type { CrmAction, CrmState } from '../../../source/src/engine/crm';
import { emptyState, materializeSeed, validateState } from '../../../source/src/engine/crm';
import { NOW, crm, deepFreeze, iso, makeCtx, makeLead, seeded, HOUR, DAY } from './helpers';

const S = seeded();
const run = (action: CrmAction, state: CrmState = S, ctx = makeCtx()) => reduce(state, action, ctx);
const deal = (s: CrmState, id: string) => s.deals.find((d) => d.id === id)!;
const nowIso = NOW.toISOString();

/** An id source that records how many ids were drawn. */
function countingIds() {
  const draws: string[] = [];
  return { draws, newId: () => { const id = `n${draws.length + 1}`; draws.push(id); return id; } };
}

function expectIntact(s: CrmState) {
  expect(validateState(s, crm)).toEqual({ ok: true, state: s });
}

describe('deal/create', () => {
  it('creates a deal for an existing account and contact in the first open stage', () => {
    const next = run({
      type: 'deal/create',
      accountId: 'kestrel-controls',
      contactId: 'c-kestrel',
      deal: { title: '  Second sync  ', value: 12000, source: 'referral', track: 'build', score: 60.4, expectedClose: '2027-03-01', packageIds: ['p1'] },
    });
    expect(next).not.toBe(S);
    expect(next.deals).toHaveLength(S.deals.length + 1);
    expect(next.deals.slice(0, -1)).toEqual(S.deals);
    expect(next.deals.at(-1)).toEqual({
      id: 'id-1',
      accountId: 'kestrel-controls',
      contactId: 'c-kestrel',
      title: 'Second sync',
      stage: 'lead',
      value: 12000,
      mrr: 0,
      track: 'build',
      source: 'referral',
      score: 60,
      createdAt: nowIso,
      touchedAt: nowIso,
      expectedClose: '2027-03-01',
      summary: '',
      packageIds: ['p1'],
    });
    expect(next.accounts).toBe(S.accounts);
    expect(next.contacts).toBe(S.contacts);
    expect(next.updatedAt).toBe(nowIso);
    expectIntact(next);
  });

  it('creates a new account and contact when none are named', () => {
    const next = run({
      type: 'deal/create',
      account: { name: 'Orchard Rail', industry: 'Transit', location: 'Albany, NY' },
      contact: { name: 'Sam Reyes', email: 'sam@orchard.example', phone: '+1 555 0111' },
      deal: { title: 'Depot scheduling tool', value: 50000, stage: 'qualified' },
    });
    expect(next.accounts.at(-1)).toEqual({ id: 'id-1', name: 'Orchard Rail', industry: 'Transit', size: '', location: 'Albany, NY', createdAt: nowIso });
    expect(next.contacts.at(-1)).toEqual({ id: 'id-2', accountId: 'id-1', name: 'Sam Reyes', title: '', email: 'sam@orchard.example', phone: '+1 555 0111', createdAt: nowIso });
    const created = next.deals.at(-1)!;
    expect(created).toMatchObject({ id: 'id-3', accountId: 'id-1', contactId: 'id-2', stage: 'qualified', source: crm.sources[0].id, track: 'build' });
    expectIntact(next);
  });

  it('adds a new contact to an existing account', () => {
    const next = run({
      type: 'deal/create',
      accountId: 'kestrel-controls',
      contact: { name: 'Ines Park', email: 'ines@kestrel.example' },
      deal: { title: 'Controls audit' },
    });
    expect(next.accounts).toBe(S.accounts);
    expect(next.contacts.at(-1)).toMatchObject({ id: 'id-1', accountId: 'kestrel-controls' });
    expectIntact(next);
  });

  it('honours a caller-chosen deal id and refuses one that is taken', () => {
    const create = (id: string) =>
      run({ type: 'deal/create', accountId: 'kestrel-controls', contactId: 'c-kestrel', deal: { id, title: 'X' } });
    expect(create('my-deal').deals.at(-1)!.id).toBe('my-deal');
    expect(create('d-kestrel-sync')).toBe(S);
  });

  it('closes a deal created straight into a won or lost stage', () => {
    const won = run({ type: 'deal/create', accountId: 'kestrel-controls', contactId: 'c-kestrel', deal: { title: 'Done', stage: 'won' } });
    expect(won.deals.at(-1)).toMatchObject({ stage: 'won', closedAt: nowIso });
    const lost = run({
      type: 'deal/create', accountId: 'kestrel-controls', contactId: 'c-kestrel',
      deal: { title: 'Gone', stage: 'lost', lostReason: crm.lostReasons[0] },
    });
    expect(lost.deals.at(-1)).toMatchObject({ stage: 'lost', closedAt: nowIso, lostReason: crm.lostReasons[0] });
  });

  it('makes a generated id unique when the id source repeats itself', () => {
    const next = run(
      { type: 'deal/create', accountId: 'kestrel-controls', contactId: 'c-kestrel', deal: { title: 'Clash' } },
      S,
      makeCtx({ newId: () => 'd-kestrel-sync' }),
    );
    expect(next.deals.at(-1)!.id).toBe('d-kestrel-sync-2');
    expectIntact(next);
  });

  it('is a no-op for invalid input and draws no ids', () => {
    const ok = { accountId: 'kestrel-controls', contactId: 'c-kestrel' };
    const cases: CrmAction[] = [
      { type: 'deal/create', ...ok, deal: { title: '   ' } },
      { type: 'deal/create', ...ok, deal: { title: 'T', value: -1 } },
      { type: 'deal/create', ...ok, deal: { title: 'T', mrr: Number.NaN } },
      { type: 'deal/create', ...ok, deal: { title: 'T', stage: 'nope' } },
      { type: 'deal/create', ...ok, deal: { title: 'T', stage: 'lost' } },
      { type: 'deal/create', ...ok, deal: { title: 'T', stage: 'lost', lostReason: 'Bored' } },
      { type: 'deal/create', ...ok, deal: { title: 'T', expectedClose: '2027-02-30' } },
      { type: 'deal/create', ...ok, deal: { title: 'T', track: ' ' } },
      { type: 'deal/create', accountId: 'ghost', contactId: 'c-kestrel', deal: { title: 'T' } },
      { type: 'deal/create', accountId: 'kestrel-controls', contactId: 'ghost', deal: { title: 'T' } },
      { type: 'deal/create', accountId: 'kestrel-controls', contactId: 'c-harborline', deal: { title: 'T' } },
      { type: 'deal/create', deal: { title: 'T' } },
      { type: 'deal/create', accountId: 'kestrel-controls', deal: { title: 'T' } },
      { type: 'deal/create', account: { name: ' ' }, contact: { name: 'A', email: 'a@b.example' }, deal: { title: 'T' } },
      { type: 'deal/create', account: { name: 'A' }, contact: { name: 'A', email: 'not-an-email' }, deal: { title: 'T' } },
    ];
    for (const action of cases) {
      const ids = countingIds();
      expect(run(action, S, makeCtx({ newId: ids.newId }))).toBe(S);
      expect(ids.draws).toEqual([]);
    }
  });
});

describe('deal/update', () => {
  const id = 'd-harborline-add-in';

  it('patches fields without touching the deal', () => {
    const next = run({
      type: 'deal/update',
      id,
      patch: { title: ' Renamed ', value: 40000, mrr: 500, score: 140, track: 'embed', source: 'referral', summary: ' New ', packageIds: ['a', 'b'], expectedClose: '2027-04-01', quote: 'tok' },
    });
    expect(deal(next, id)).toMatchObject({
      title: 'Renamed', value: 40000, mrr: 500, score: 100, track: 'embed', summary: 'New', packageIds: ['a', 'b'], expectedClose: '2027-04-01', quote: 'tok',
      touchedAt: deal(S, id).touchedAt, stage: 'proposal',
    });
    expect(next.updatedAt).toBe(nowIso);
    expect(next.deals.filter((d) => d.id !== id)).toEqual(S.deals.filter((d) => d.id !== id));
    expectIntact(next);
  });

  it('clears optional fields with null', () => {
    const withQuote = run({ type: 'deal/update', id, patch: { quote: 'tok' } });
    const cleared = run({ type: 'deal/update', id, patch: { quote: null, expectedClose: null } }, withQuote);
    expect('quote' in deal(cleared, id)).toBe(false);
    expect('expectedClose' in deal(cleared, id)).toBe(false);
  });

  it('switches to another contact of the same account only', () => {
    const second = run({ type: 'contact/update', id: 'c-harborline', patch: { name: 'Dana O.' } });
    expect(deal(run({ type: 'deal/update', id, patch: { contactId: 'c-harborline' } }, second), id).contactId).toBe('c-harborline');
    expect(run({ type: 'deal/update', id, patch: { contactId: 'c-meridian' } })).toBe(S);
  });

  it('allows a lost reason change only on a lost deal, from the listed reasons', () => {
    const reason = 'Budget not approved';
    expect(deal(run({ type: 'deal/update', id: 'd-anvil-portal', patch: { lostReason: reason } }), 'd-anvil-portal').lostReason).toBe(reason);
    expect(run({ type: 'deal/update', id: 'd-anvil-portal', patch: { lostReason: 'Bored' } })).toBe(S);
    expect(run({ type: 'deal/update', id, patch: { lostReason: reason } })).toBe(S);
  });

  it('returns the same state for unchanged, unknown or invalid patches', () => {
    const d = deal(S, id);
    expect(run({ type: 'deal/update', id, patch: {} })).toBe(S);
    expect(run({ type: 'deal/update', id, patch: { title: d.title, value: d.value, packageIds: [...d.packageIds] } })).toBe(S);
    expect(run({ type: 'deal/update', id: 'ghost', patch: { title: 'X' } })).toBe(S);
    for (const patch of [{ title: ' ' }, { value: -5 }, { value: Number.POSITIVE_INFINITY }, { score: Number.NaN }, { expectedClose: 'soon' }, { track: '' }, { quote: ' ' }]) {
      expect(run({ type: 'deal/update', id, patch })).toBe(S);
    }
    // A valid field next to an invalid one rejects the whole patch.
    expect(run({ type: 'deal/update', id, patch: { title: 'Fine', value: -1 } })).toBe(S);
  });
});

describe('deal/move', () => {
  it('moves between open stages, touches the deal and logs a system activity', () => {
    const id = 'd-harborline-add-in';
    const next = run({ type: 'deal/move', id, stage: 'negotiation' });
    expect(deal(next, id)).toMatchObject({ stage: 'negotiation', touchedAt: nowIso });
    expect('closedAt' in deal(next, id)).toBe(false);
    const logged = next.activities.at(-1)!;
    expect(logged).toEqual({ id: 'id-1', dealId: id, type: 'system', at: nowIso, text: 'Moved from Proposal to Negotiation' });
    expect(next.activities).toHaveLength(S.activities.length + 1);
    expect(next.updatedAt).toBe(nowIso);
    expectIntact(next);
  });

  it('closes a deal as won and drops any lost reason', () => {
    const next = run({ type: 'deal/move', id: 'd-meridian-phase-2', stage: 'won', lostReason: crm.lostReasons[0] });
    const d = deal(next, 'd-meridian-phase-2');
    expect(d).toMatchObject({ stage: 'won', closedAt: nowIso, touchedAt: nowIso });
    expect('lostReason' in d).toBe(false);
    expect(next.activities.at(-1)!.text).toBe('Moved from Negotiation to Won');
  });

  it('requires a listed reason to mark a deal lost', () => {
    const id = 'd-meridian-phase-2';
    expect(run({ type: 'deal/move', id, stage: 'lost' })).toBe(S);
    expect(run({ type: 'deal/move', id, stage: 'lost', lostReason: '' })).toBe(S);
    expect(run({ type: 'deal/move', id, stage: 'lost', lostReason: 'Felt like it' })).toBe(S);

    const next = run({ type: 'deal/move', id, stage: 'lost', lostReason: 'No response' });
    expect(deal(next, id)).toMatchObject({ stage: 'lost', lostReason: 'No response', closedAt: nowIso });
    expectIntact(next);
  });

  it('clears closedAt and lostReason when a closed deal is reopened', () => {
    const lost = deal(S, 'd-anvil-portal');
    expect(lost.closedAt).toBeDefined();
    const reopened = deal(run({ type: 'deal/move', id: 'd-anvil-portal', stage: 'qualified' }), 'd-anvil-portal');
    expect(reopened.stage).toBe('qualified');
    expect('closedAt' in reopened).toBe(false);
    expect('lostReason' in reopened).toBe(false);

    const wonBack = deal(run({ type: 'deal/move', id: 'd-alder-forma', stage: 'proposal' }), 'd-alder-forma');
    expect('closedAt' in wonBack).toBe(false);
  });

  it('restamps closedAt when a deal moves between closed stages', () => {
    const next = run({ type: 'deal/move', id: 'd-alder-forma', stage: 'lost', lostReason: 'Timing: pushed to a later date' });
    expect(deal(next, 'd-alder-forma')).toMatchObject({ stage: 'lost', closedAt: nowIso });
  });

  it('is a no-op for the same stage and for unknown deals or stages', () => {
    expect(run({ type: 'deal/move', id: 'd-harborline-add-in', stage: 'proposal' })).toBe(S);
    expect(run({ type: 'deal/move', id: 'ghost', stage: 'won' })).toBe(S);
    expect(run({ type: 'deal/move', id: 'd-harborline-add-in', stage: 'ghost' })).toBe(S);
  });
});

describe('deal/archive and deal/delete', () => {
  it('archives and restores, and is a no-op when nothing changes', () => {
    const id = 'd-kestrel-sync';
    const archived = run({ type: 'deal/archive', id });
    expect(deal(archived, id).archived).toBe(true);
    expect(run({ type: 'deal/archive', id }, archived)).toBe(archived);
    expect(run({ type: 'deal/archive', id, archived: false })).toBe(S);

    const restored = run({ type: 'deal/archive', id, archived: false }, archived);
    expect('archived' in deal(restored, id)).toBe(false);
    expect(restored.deals).toEqual(S.deals);
    expect(run({ type: 'deal/archive', id: 'ghost' })).toBe(S);
  });

  it('deletes a deal with its activities and tasks, and keeps everything else', () => {
    const id = 'd-meridian-phase-2';
    const next = run({ type: 'deal/delete', id });
    expect(next.deals.some((d) => d.id === id)).toBe(false);
    expect(next.activities.some((a) => a.dealId === id)).toBe(false);
    expect(next.tasks.some((t) => t.dealId === id)).toBe(false);
    expect(next.activities).toHaveLength(S.activities.filter((a) => a.dealId !== id).length);
    expect(next.tasks).toHaveLength(S.tasks.filter((t) => t.dealId !== id).length);
    expect(next.deals).toHaveLength(S.deals.length - 1);
    expect(next.accounts).toBe(S.accounts);
    expect(next.contacts).toBe(S.contacts);
    expectIntact(next);
    expect(run({ type: 'deal/delete', id: 'ghost' })).toBe(S);
  });

  it('keeps an imported lead marked imported but drops its dead deal link', () => {
    const ctx = makeCtx();
    const ingested = reduce(S, { type: 'lead/ingest', lead: makeLead() }, ctx);
    const imported = reduce(ingested, { type: 'lead/import', leadId: 'lead-1' }, ctx);
    const dealId = imported.inbox[0].dealId!;
    const deleted = reduce(imported, { type: 'deal/delete', id: dealId }, ctx);
    expect(deleted.inbox[0].status).toBe('imported');
    expect('dealId' in deleted.inbox[0]).toBe(false);
    expectIntact(deleted);
  });
});

describe('activity/add', () => {
  const dealId = 'd-harborline-add-in';

  it('appends an activity and counts real contact as a touch', () => {
    const next = run({ type: 'activity/add', dealId, kind: 'call', text: '  Spoke with Dana  ' });
    expect(next.activities.at(-1)).toEqual({ id: 'id-1', dealId, type: 'call', at: nowIso, text: 'Spoke with Dana' });
    expect(deal(next, dealId).touchedAt).toBe(nowIso);
    expectIntact(next);
  });

  it('does not touch the deal for system entries or backdated ones', () => {
    const system = run({ type: 'activity/add', dealId, kind: 'system', text: 'Imported' });
    expect(deal(system, dealId)).toBe(deal(S, dealId));

    const backdated = run({ type: 'activity/add', dealId, kind: 'note', text: 'Earlier note', at: iso(NOW.getTime() - 10 * DAY) });
    expect(deal(backdated, dealId).touchedAt).toBe(deal(S, dealId).touchedAt);
    expect(backdated.activities.at(-1)!.at).toBe(iso(NOW.getTime() - 10 * DAY));
  });

  it('is a no-op for an unknown deal, blank text, unknown type or bad timestamp', () => {
    expect(run({ type: 'activity/add', dealId: 'ghost', kind: 'note', text: 'x' })).toBe(S);
    expect(run({ type: 'activity/add', dealId, kind: 'note', text: '  ' })).toBe(S);
    expect(run({ type: 'activity/add', dealId, kind: 'fax' as never, text: 'x' })).toBe(S);
    expect(run({ type: 'activity/add', dealId, kind: 'note', text: 'x', at: 'yesterday' })).toBe(S);
  });
});

describe('tasks', () => {
  it('adds a task, optionally tied to a deal', () => {
    const next = run({ type: 'task/add', task: { title: ' Call back ', due: '2027-01-20', dealId: 'd-kestrel-sync', priority: 'high' } });
    expect(next.tasks.at(-1)).toEqual({ id: 'id-1', dealId: 'd-kestrel-sync', title: 'Call back', due: '2027-01-20', done: false, priority: 'high' });

    const loose = run({ type: 'task/add', task: { title: 'Tidy CRM', due: '2027-02-01' } });
    expect(loose.tasks.at(-1)).toEqual({ id: 'id-1', title: 'Tidy CRM', due: '2027-02-01', done: false, priority: 'normal' });
    expectIntact(loose);
  });

  it('rejects a blank title, bad date, bad priority or unknown deal', () => {
    for (const task of [
      { title: ' ', due: '2027-01-20' },
      { title: 'x', due: '20/01/2027' },
      { title: 'x', due: '2027-02-30' },
      { title: 'x', due: '2027-01-20', priority: 'urgent' as never },
      { title: 'x', due: '2027-01-20', dealId: 'ghost' },
    ]) {
      expect(run({ type: 'task/add', task })).toBe(S);
    }
  });

  it('toggles done both ways', () => {
    const id = 't-1';
    const done = run({ type: 'task/toggle', id });
    expect(done.tasks.find((t) => t.id === id)!.done).toBe(true);
    expect(run({ type: 'task/toggle', id }, done).tasks.find((t) => t.id === id)!.done).toBe(false);
    expect(run({ type: 'task/toggle', id: 'ghost' })).toBe(S);
  });

  it('updates and detaches a task', () => {
    const next = run({ type: 'task/update', id: 't-1', patch: { title: 'New title', due: '2027-01-30', priority: 'low', done: true, dealId: null } });
    const t = next.tasks.find((x) => x.id === 't-1')!;
    expect(t).toEqual({ id: 't-1', title: 'New title', due: '2027-01-30', done: true, priority: 'low' });
    expect('dealId' in t).toBe(false);
    expectIntact(next);

    expect(run({ type: 'task/update', id: 't-1', patch: { dealId: 'd-kestrel-sync' } }).tasks[0].dealId).toBe('d-kestrel-sync');
  });

  it('treats unchanged, unknown or invalid task updates as no-ops', () => {
    const t = S.tasks[0];
    expect(run({ type: 'task/update', id: t.id, patch: { title: t.title, priority: t.priority } })).toBe(S);
    expect(run({ type: 'task/update', id: 'ghost', patch: { title: 'x' } })).toBe(S);
    for (const patch of [{ title: '' }, { due: 'tomorrow' }, { priority: 'urgent' as never }, { dealId: 'ghost' }, { done: 'yes' as never }]) {
      expect(run({ type: 'task/update', id: t.id, patch })).toBe(S);
    }
  });

  it('deletes a task', () => {
    const next = run({ type: 'task/delete', id: 't-1' });
    expect(next.tasks).toHaveLength(S.tasks.length - 1);
    expect(next.tasks.some((t) => t.id === 't-1')).toBe(false);
    expect(run({ type: 'task/delete', id: 'ghost' })).toBe(S);
  });
});

describe('account and contact updates', () => {
  it('patches an account and ignores no-op or invalid patches', () => {
    const next = run({ type: 'account/update', id: 'kestrel-controls', patch: { name: ' Kestrel Controls Ltd ', size: '250 to 500' } });
    expect(next.accounts.find((a) => a.id === 'kestrel-controls')).toMatchObject({ name: 'Kestrel Controls Ltd', size: '250 to 500', industry: 'Industrial automation' });
    expect(run({ type: 'account/update', id: 'kestrel-controls', patch: { name: 'Kestrel Controls' } })).toBe(S);
    expect(run({ type: 'account/update', id: 'kestrel-controls', patch: { name: ' ' } })).toBe(S);
    expect(run({ type: 'account/update', id: 'ghost', patch: { name: 'x' } })).toBe(S);
  });

  it('patches a contact, and clears the phone with null or an empty string', () => {
    const renamed = run({ type: 'contact/update', id: 'c-harborline', patch: { name: 'Dana O.', title: 'VP Engineering', email: 'dana@harborline.example' } });
    expect(renamed.contacts.find((c) => c.id === 'c-harborline')).toMatchObject({ name: 'Dana O.', title: 'VP Engineering', email: 'dana@harborline.example', phone: '+1 401 555 0142' });

    const cleared = run({ type: 'contact/update', id: 'c-harborline', patch: { phone: null } });
    expect('phone' in cleared.contacts.find((c) => c.id === 'c-harborline')!).toBe(false);
    expect(run({ type: 'contact/update', id: 'c-harborline', patch: { phone: ' ' } }).contacts).toEqual(cleared.contacts);
    expect(run({ type: 'contact/update', id: 'c-harborline', patch: { phone: null } }, cleared)).toBe(cleared);
  });

  it('rejects a malformed email and unknown contacts', () => {
    expect(run({ type: 'contact/update', id: 'c-harborline', patch: { email: 'dana' } })).toBe(S);
    expect(run({ type: 'contact/update', id: 'c-harborline', patch: { name: '' } })).toBe(S);
    expect(run({ type: 'contact/update', id: 'ghost', patch: { name: 'x' } })).toBe(S);
  });
});

describe('lead inbox', () => {
  it('ingests a lead once, by lead id', () => {
    const lead = makeLead();
    const once = run({ type: 'lead/ingest', lead });
    expect(once.inbox).toEqual([{ lead, receivedAt: nowIso, status: 'new' }]);
    expect(once.updatedAt).toBe(nowIso);
    expect(run({ type: 'lead/ingest', lead }, once)).toBe(once);
    expect(run({ type: 'lead/ingest', lead: { ...lead, message: 'different text, same id' } }, once)).toBe(once);
    expect(run({ type: 'lead/ingest', lead: makeLead({ id: 'lead-2' }) }, once).inbox).toHaveLength(2);
    expectIntact(once);
  });

  it('ignores something that is not a lead', () => {
    expect(run({ type: 'lead/ingest', lead: { id: 'x' } as never })).toBe(S);
    expect(run({ type: 'lead/ingest', lead: makeLead({ email: '' }) })).toBe(S);
  });

  it('imports a lead as account, contact, deal, system activity and a reply task', () => {
    const ctx = makeCtx({ trackOfPackage: (id) => (id === 'automation-integration' ? 'build' : undefined) });
    const ingested = reduce(S, { type: 'lead/ingest', lead: makeLead({ quote: 'q-token' }) }, ctx);
    const next = reduce(ingested, { type: 'lead/import', leadId: 'lead-1' }, ctx);

    const account = next.accounts.at(-1)!;
    const contact = next.contacts.at(-1)!;
    const created = next.deals.at(-1)!;
    expect(account).toMatchObject({ name: 'Northwind Fabrication', createdAt: nowIso });
    expect(contact).toMatchObject({ accountId: account.id, name: 'Priya Nair', email: 'priya@northwind.example', phone: '+1 555 0100' });
    expect(created).toEqual({
      id: created.id,
      accountId: account.id,
      contactId: contact.id,
      title: 'Northwind Fabrication enquiry',
      stage: 'lead',
      value: 24000,
      mrr: 400,
      track: 'build',
      source: 'website-contact',
      score: 74,
      createdAt: makeLead().createdAt,
      touchedAt: nowIso,
      summary: 'We re-key BOMs by hand and want it automated.',
      packageIds: ['automation-integration'],
      quote: 'q-token',
    });
    expect(next.activities.at(-1)).toMatchObject({
      dealId: created.id,
      type: 'system',
      at: nowIso,
      text: 'Imported from the inbox (Contact form, score 74). We re-key BOMs by hand and want it automated.',
    });
    expect(next.tasks.at(-1)).toEqual({ id: expect.any(String), dealId: created.id, title: 'Reply to Priya Nair', due: '2027-01-16', done: false, priority: 'high' });
    expect(next.inbox[0]).toMatchObject({ status: 'imported', dealId: created.id });
    expectIntact(next);
  });

  it('classifies the track through trackOfPackage and falls back to build', () => {
    const lead = makeLead({ interest: ['care-growth', 'x'] });
    const importWith = (trackOfPackage?: (id: string) => string | undefined) => {
      const ctx = makeCtx({ trackOfPackage });
      return reduce(reduce(S, { type: 'lead/ingest', lead }, ctx), { type: 'lead/import', leadId: 'lead-1' }, ctx).deals.at(-1)!.track;
    };
    expect(importWith((id) => (id === 'care-growth' ? 'run' : undefined))).toBe('run');
    expect(importWith(() => undefined)).toBe('build');
    expect(importWith()).toBe('build');
  });

  it('imports a lead with no estimate, company or phone', () => {
    const lead = makeLead({ estimate: undefined, company: undefined, phone: undefined, message: '  ', band: 'warm' });
    const ctx = makeCtx();
    const next = reduce(reduce(S, { type: 'lead/ingest', lead }, ctx), { type: 'lead/import', leadId: 'lead-1' }, ctx);
    expect(next.accounts.at(-1)!.name).toBe('Priya Nair');
    expect('phone' in next.contacts.at(-1)!).toBe(false);
    expect(next.deals.at(-1)).toMatchObject({ value: 0, mrr: 0, summary: 'Enquiry from Priya Nair' });
    expect(next.tasks.at(-1)!.priority).toBe('normal');
    expect(next.activities.at(-1)!.text).toBe('Imported from the inbox (Contact form, score 74).');
  });

  it('stamps the deal with now when the lead claims a time in the future', () => {
    const lead = makeLead({ createdAt: iso(NOW.getTime() + 2 * HOUR) });
    const ctx = makeCtx();
    const next = reduce(reduce(S, { type: 'lead/ingest', lead }, ctx), { type: 'lead/import', leadId: 'lead-1' }, ctx);
    expect(next.deals.at(-1)!.createdAt).toBe(nowIso);
  });

  it('attaches to an existing account by company name or contact by email instead of duplicating', () => {
    const ctx = makeCtx();
    const byName = reduce(reduce(S, { type: 'lead/ingest', lead: makeLead({ company: '  harborline STRUCTURES ' }) }, ctx), { type: 'lead/import', leadId: 'lead-1' }, ctx);
    expect(byName.accounts).toBe(S.accounts);
    expect(byName.contacts).toHaveLength(S.contacts.length + 1);
    expect(byName.deals.at(-1)!.accountId).toBe('harborline-structures');

    const byEmail = reduce(reduce(S, { type: 'lead/ingest', lead: makeLead({ email: 'DANA.OKAFOR@harborline.example', company: 'Other Name' }) }, ctx), { type: 'lead/import', leadId: 'lead-1' }, ctx);
    expect(byEmail.accounts).toBe(S.accounts);
    expect(byEmail.contacts).toBe(S.contacts);
    expect(byEmail.deals.at(-1)).toMatchObject({ accountId: 'harborline-structures', contactId: 'c-harborline' });
    expectIntact(byEmail);
  });

  it('cannot import twice, or an unknown lead, and can import a dismissed one', () => {
    const ctx = makeCtx();
    const ingested = reduce(S, { type: 'lead/ingest', lead: makeLead() }, ctx);
    const imported = reduce(ingested, { type: 'lead/import', leadId: 'lead-1' }, ctx);
    expect(reduce(imported, { type: 'lead/import', leadId: 'lead-1' }, ctx)).toBe(imported);
    expect(reduce(ingested, { type: 'lead/import', leadId: 'ghost' }, ctx)).toBe(ingested);

    const dismissed = reduce(ingested, { type: 'lead/dismiss', leadId: 'lead-1' }, ctx);
    expect(reduce(dismissed, { type: 'lead/import', leadId: 'lead-1' }, ctx).inbox[0].status).toBe('imported');
  });

  it('dismisses only a new lead', () => {
    const ctx = makeCtx();
    const ingested = reduce(S, { type: 'lead/ingest', lead: makeLead() }, ctx);
    const dismissed = reduce(ingested, { type: 'lead/dismiss', leadId: 'lead-1' }, ctx);
    expect(dismissed.inbox[0].status).toBe('dismissed');
    expect(reduce(dismissed, { type: 'lead/dismiss', leadId: 'lead-1' }, ctx)).toBe(dismissed);
    expect(reduce(ingested, { type: 'lead/dismiss', leadId: 'ghost' }, ctx)).toBe(ingested);

    const imported = reduce(ingested, { type: 'lead/import', leadId: 'lead-1' }, ctx);
    expect(reduce(imported, { type: 'lead/dismiss', leadId: 'lead-1' }, ctx)).toBe(imported);
  });
});

describe('demo data and replacement', () => {
  it('clears the demo data, keeping unhandled leads but not imported ones', () => {
    const ctx = makeCtx();
    let s = reduce(S, { type: 'lead/ingest', lead: makeLead() }, ctx);
    s = reduce(s, { type: 'lead/ingest', lead: makeLead({ id: 'lead-2' }) }, ctx);
    s = reduce(s, { type: 'lead/ingest', lead: makeLead({ id: 'lead-3' }) }, ctx);
    s = reduce(s, { type: 'lead/import', leadId: 'lead-2' }, ctx);
    s = reduce(s, { type: 'lead/dismiss', leadId: 'lead-3' }, ctx);

    const cleared = reduce(s, { type: 'demo/clear' }, ctx);
    expect(cleared).toEqual({ ...emptyState(NOW), inbox: [s.inbox[0], s.inbox[2]] });
    expect(cleared.demo).toBe(false);
    expectIntact(cleared);

    const bare = reduce(S, { type: 'demo/clear' }, ctx);
    expect(bare).toEqual(emptyState(NOW));
    expect(reduce(bare, { type: 'demo/clear' }, ctx)).toBe(bare);
  });

  it('reseeds on demo/reset and keeps waiting leads', () => {
    const ctx = makeCtx();
    const cleared = reduce(reduce(S, { type: 'lead/ingest', lead: makeLead() }, ctx), { type: 'demo/clear' }, ctx);
    const later = new Date(NOW.getTime() + 3 * DAY);
    const reset = reduce(cleared, { type: 'demo/reset' }, { ...ctx, now: later });
    expect(reset).toEqual({ ...materializeSeed(crm, later), inbox: cleared.inbox });
    expect(reset.demo).toBe(true);
  });

  it('replaces the whole state with a valid one and refuses an invalid one', () => {
    const other = deepFreeze(materializeSeed(crm, new Date(NOW.getTime() - 9 * DAY)));
    expect(run({ type: 'state/replace', state: other })).toBe(other);
    expect(run({ type: 'state/replace', state: S })).toBe(S);

    expect(run({ type: 'state/replace', state: { ...S, deals: [{ ...S.deals[0], accountId: 'ghost' }] } })).toBe(S);
    expect(run({ type: 'state/replace', state: { version: 2 } as never })).toBe(S);
    expect(run({ type: 'state/replace', state: { ...S, deals: [{ ...S.deals[0], stage: 'ghost-stage' }] } })).toBe(S);
  });

  it('returns the same state for an unknown action', () => {
    expect(run({ type: 'nonsense' } as never)).toBe(S);
  });
});

describe('purity', () => {
  it('never mutates a frozen state or config across a whole session of actions', () => {
    const ctx = makeCtx();
    const actions: CrmAction[] = [
      { type: 'lead/ingest', lead: makeLead() },
      { type: 'lead/import', leadId: 'lead-1' },
      { type: 'deal/create', account: { name: 'Orchard Rail' }, contact: { name: 'Sam', email: 's@o.example' }, deal: { title: 'Depot' } },
      { type: 'deal/update', id: 'd-kestrel-sync', patch: { value: 1, packageIds: ['z'], quote: 'q' } },
      { type: 'deal/move', id: 'd-kestrel-sync', stage: 'qualified' },
      { type: 'deal/move', id: 'd-kestrel-sync', stage: 'lost', lostReason: 'No response' },
      { type: 'deal/move', id: 'd-kestrel-sync', stage: 'lead' },
      { type: 'deal/archive', id: 'd-kestrel-sync' },
      { type: 'deal/archive', id: 'd-kestrel-sync', archived: false },
      { type: 'activity/add', dealId: 'd-kestrel-sync', kind: 'email', text: 'Replied' },
      { type: 'task/add', task: { title: 'x', due: '2027-02-01', dealId: 'd-kestrel-sync' } },
      { type: 'task/toggle', id: 't-1' },
      { type: 'task/update', id: 't-2', patch: { title: 'y', dealId: null } },
      { type: 'task/delete', id: 't-3' },
      { type: 'account/update', id: 'kestrel-controls', patch: { name: 'K' } },
      { type: 'contact/update', id: 'c-kestrel', patch: { phone: null, name: 'K' } },
      { type: 'lead/ingest', lead: makeLead({ id: 'lead-9' }) },
      { type: 'lead/dismiss', leadId: 'lead-9' },
      { type: 'deal/delete', id: 'd-meridian-phase-2' },
      { type: 'demo/reset' },
      { type: 'demo/clear' },
    ];
    let state: CrmState = S;
    // Everything is frozen, so any in-place write by the reducer throws in strict mode.
    for (const action of actions) state = deepFreeze(reduce(state, action, ctx));
    expect(JSON.stringify(S)).toBe(JSON.stringify(seeded()));
    expectIntact(state);
  });

  it('leaves unaffected branches of the state shared by reference', () => {
    const next = run({ type: 'task/toggle', id: 't-1' });
    expect(next.deals).toBe(S.deals);
    expect(next.accounts).toBe(S.accounts);
    expect(next.tasks[1]).toBe(S.tasks[1]);
    expect(next.tasks[0]).not.toBe(S.tasks[0]);
  });
});
