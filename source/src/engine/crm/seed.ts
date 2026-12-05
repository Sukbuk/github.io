import type { CrmConfig, Stage } from '../../content/schema';
import { isoDay, shiftDays } from './dates';
import type { Account, Activity, Contact, CrmState, Deal, Task } from './types';

export function emptyState(now: Date): CrmState {
  return {
    version: 1,
    demo: false,
    accounts: [],
    contacts: [],
    deals: [],
    activities: [],
    tasks: [],
    inbox: [],
    updatedAt: now.toISOString(),
  };
}

/**
 * Turns the relative-day demo seed into absolute dates anchored on `now`. Accounts and contacts have no
 * age in the seed, so they are stamped with the age of their oldest deal.
 */
export function materializeSeed(crm: CrmConfig, now: Date): CrmState {
  const { seed } = crm;
  const ago = (days: number) => shiftDays(now, -days).toISOString();
  const kindOf = new Map<string, Stage['kind']>(crm.stages.map((s) => [s.id, s.kind]));

  const oldestByAccount = new Map<string, number>();
  const oldestByContact = new Map<string, number>();
  for (const d of seed.deals) {
    oldestByAccount.set(d.accountId, Math.max(oldestByAccount.get(d.accountId) ?? 0, d.createdDaysAgo));
    oldestByContact.set(d.contactId, Math.max(oldestByContact.get(d.contactId) ?? 0, d.createdDaysAgo));
  }

  const accounts: Account[] = seed.accounts.map((a) => ({
    id: a.id,
    name: a.name,
    industry: a.industry,
    size: a.size,
    location: a.location,
    createdAt: ago(oldestByAccount.get(a.id) ?? 0),
  }));

  const contacts: Contact[] = seed.contacts.map((c) => ({
    id: c.id,
    accountId: c.accountId,
    name: c.name,
    title: c.title,
    email: c.email,
    ...(c.phone !== undefined ? { phone: c.phone } : {}),
    createdAt: ago(oldestByContact.get(c.id) ?? oldestByAccount.get(c.accountId) ?? 0),
  }));

  const deals: Deal[] = seed.deals.map((d) => {
    const kind = kindOf.get(d.stage);
    const closed = kind === 'won' || kind === 'lost';
    const touchedAt = ago(d.touchedDaysAgo);
    return {
      id: d.id,
      accountId: d.accountId,
      contactId: d.contactId,
      title: d.title,
      stage: d.stage,
      value: d.value,
      mrr: d.mrr ?? 0,
      track: d.track,
      source: d.source,
      score: d.score,
      createdAt: ago(d.createdDaysAgo),
      touchedAt,
      ...(d.closeInDays !== undefined ? { expectedClose: isoDay(shiftDays(now, d.closeInDays)) } : {}),
      ...(closed ? { closedAt: d.closedDaysAgo !== undefined ? ago(d.closedDaysAgo) : touchedAt } : {}),
      ...(kind === 'lost' && d.lostReason !== undefined ? { lostReason: d.lostReason } : {}),
      summary: d.summary,
      packageIds: [...(d.packageIds ?? [])],
    };
  });

  const perDeal = new Map<string, number>();
  const activities: Activity[] = seed.activities.map((a) => {
    const n = (perDeal.get(a.dealId) ?? 0) + 1;
    perDeal.set(a.dealId, n);
    return { id: `a-${a.dealId}-${n}`, dealId: a.dealId, type: a.type, at: ago(a.daysAgo), text: a.text };
  });

  const tasks: Task[] = seed.tasks.map((t, i) => ({
    id: `t-${i + 1}`,
    ...(t.dealId !== undefined ? { dealId: t.dealId } : {}),
    title: t.title,
    due: isoDay(shiftDays(now, t.dueInDays)),
    done: t.done ?? false,
    priority: t.priority ?? 'normal',
  }));

  return { version: 1, demo: true, accounts, contacts, deals, activities, tasks, inbox: [], updatedAt: now.toISOString() };
}
