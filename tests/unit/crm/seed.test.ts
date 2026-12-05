import { emptyState, materializeSeed, validateState } from '../../../source/src/engine/crm';
import { DAY, NOW, crm, iso, seeded } from './helpers';

const seed = crm.seed;
const at = (days: number) => iso(NOW.getTime() - days * DAY);
const day = (days: number) => iso(NOW.getTime() + days * DAY).slice(0, 10);

describe('materializeSeed', () => {
  it('materializes every seed record and flags the state as demo data', () => {
    const s = seeded();
    expect(s.version).toBe(1);
    expect(s.demo).toBe(true);
    expect(s.updatedAt).toBe(NOW.toISOString());
    expect(s.accounts).toHaveLength(seed.accounts.length);
    expect(s.contacts).toHaveLength(seed.contacts.length);
    expect(s.deals).toHaveLength(seed.deals.length);
    expect(s.activities).toHaveLength(seed.activities.length);
    expect(s.tasks).toHaveLength(seed.tasks.length);
    expect(s.inbox).toEqual([]);
    expect(s.deals.map((d) => d.id)).toEqual(seed.deals.map((d) => d.id));
  });

  it('turns relative day offsets into absolute dates', () => {
    const s = seeded();
    const deal = (id: string) => s.deals.find((d) => d.id === id)!;

    const open = deal('d-harborline-add-in');
    expect(open.createdAt).toBe(at(34));
    expect(open.touchedAt).toBe(at(3));
    expect(open.expectedClose).toBe('2027-01-27');
    expect(open.closedAt).toBeUndefined();

    const won = deal('d-brightfield-care');
    expect(won.closedAt).toBe(at(75));
    expect(won.mrr).toBe(3200);
    expect(won.expectedClose).toBeUndefined();

    const lost = deal('d-anvil-portal');
    expect(lost.closedAt).toBe(at(40));
    expect(lost.lostReason).toBe('Chose to build in-house');

    expect(deal('d-redwood-workshop').expectedClose).toBeUndefined();
    expect(deal('d-kestrel-sync').mrr).toBe(0);
  });

  it('derives every date from the seed offsets, for every deal', () => {
    const s = seeded();
    for (const sd of seed.deals) {
      const d = s.deals.find((x) => x.id === sd.id)!;
      const closed = crm.stages.find((st) => st.id === sd.stage)!.kind !== 'open';
      expect(d.createdAt).toBe(at(sd.createdDaysAgo));
      expect(d.touchedAt).toBe(at(sd.touchedDaysAgo));
      expect(d.expectedClose).toBe(sd.closeInDays === undefined ? undefined : day(sd.closeInDays));
      expect(d.closedAt).toBe(closed ? at(sd.closedDaysAgo!) : undefined);
      expect(d.lostReason).toBe(sd.lostReason);
      expect(d.packageIds).toEqual(sd.packageIds ?? []);
    }
  });

  it('stamps accounts and contacts with the age of their oldest deal', () => {
    const s = seeded();
    // Meridian's phase 1 deal is the oldest at 220 days.
    expect(s.accounts.find((a) => a.id === 'meridian-data-halls')!.createdAt).toBe(at(220));
    expect(s.contacts.find((c) => c.id === 'c-meridian')!.createdAt).toBe(at(220));
  });

  it('gives activities and tasks stable ids and computed dates', () => {
    const s = seeded();
    const meridian = s.activities.filter((a) => a.dealId === 'd-meridian-phase-2');
    expect(meridian.map((a) => a.id)).toEqual([1, 2, 3, 4].map((n) => `a-d-meridian-phase-2-${n}`));
    expect(meridian.map((a) => a.at)).toEqual([58, 44, 20, 1].map(at));
    expect(s.activities.map((a) => a.id)).toHaveLength(new Set(s.activities.map((a) => a.id)).size);

    expect(s.tasks.map((t) => t.id)).toEqual(seed.tasks.map((_, i) => `t-${i + 1}`));
    expect(s.tasks[0].due).toBe('2027-01-17');
    expect(s.tasks[4].due).toBe('2027-01-13');
    expect(s.tasks.find((t) => t.done)!.title).toBe('Confirm the final milestone invoice was paid');
    expect(s.tasks.at(-1)!.dealId).toBeUndefined();
  });

  it('is referentially intact and passes the same validation an import does', () => {
    const s = seeded();
    const accounts = new Set(s.accounts.map((a) => a.id));
    const deals = new Set(s.deals.map((d) => d.id));
    const accountOfContact = new Map(s.contacts.map((c) => [c.id, c.accountId]));
    for (const c of s.contacts) expect(accounts.has(c.accountId)).toBe(true);
    for (const d of s.deals) {
      expect(accounts.has(d.accountId)).toBe(true);
      expect(accountOfContact.get(d.contactId)).toBe(d.accountId);
      expect(crm.stages.some((st) => st.id === d.stage)).toBe(true);
      expect(crm.sources.some((so) => so.id === d.source)).toBe(true);
    }
    for (const a of s.activities) expect(deals.has(a.dealId)).toBe(true);
    for (const t of s.tasks) if (t.dealId) expect(deals.has(t.dealId)).toBe(true);
    expect(validateState(s, crm)).toEqual({ ok: true, state: s });
  });

  it('has no undefined-valued keys, so it survives JSON unchanged', () => {
    const s = seeded();
    expect(JSON.parse(JSON.stringify(s))).toStrictEqual(s);
  });

  it('copies seed data instead of sharing it', () => {
    const s = materializeSeed(crm, NOW);
    const seedDeal = seed.deals.find((d) => d.packageIds?.length)!;
    expect(s.deals.find((d) => d.id === seedDeal.id)!.packageIds).not.toBe(seedDeal.packageIds);
  });

  it('is deterministic for a given clock', () => {
    expect(materializeSeed(crm, NOW)).toEqual(materializeSeed(crm, new Date(NOW)));
    expect(materializeSeed(crm, new Date(NOW.getTime() + DAY)).deals[0].createdAt).not.toBe(seeded().deals[0].createdAt);
  });
});

describe('emptyState', () => {
  it('is an empty, non-demo state', () => {
    const s = emptyState(NOW);
    expect(s).toEqual({
      version: 1,
      demo: false,
      accounts: [],
      contacts: [],
      deals: [],
      activities: [],
      tasks: [],
      inbox: [],
      updatedAt: NOW.toISOString(),
    });
    expect(validateState(s, crm).ok).toBe(true);
  });
});
