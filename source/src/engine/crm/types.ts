import type { Lead } from '../leads/types';

/** All dates are ISO strings: date-time for `*At`/`at`/`receivedAt`, `YYYY-MM-DD` for `due`/`expectedClose`. */

export interface Account {
  id: string;
  name: string;
  industry: string;
  size: string;
  location: string;
  createdAt: string;
}

export interface Contact {
  id: string;
  accountId: string;
  name: string;
  title: string;
  email: string;
  phone?: string;
  createdAt: string;
}

export interface Deal {
  id: string;
  accountId: string;
  contactId: string;
  title: string;
  /** A stage id from the CRM manifest. */
  stage: string;
  value: number;
  /** Monthly recurring part of the deal; counts toward MRR once the deal is won. */
  mrr: number;
  track: string;
  source: string;
  score: number;
  createdAt: string;
  touchedAt: string;
  expectedClose?: string;
  closedAt?: string;
  lostReason?: string;
  summary: string;
  packageIds: string[];
  /** Encoded quote token (see engine/pricing). */
  quote?: string;
  archived?: boolean;
}

export type ActivityType = 'note' | 'email' | 'call' | 'meeting' | 'quote' | 'system';

export interface Activity {
  id: string;
  dealId: string;
  type: ActivityType;
  at: string;
  text: string;
}

export type TaskPriority = 'low' | 'normal' | 'high';

export interface Task {
  id: string;
  dealId?: string;
  title: string;
  /** ISO date, `YYYY-MM-DD`. */
  due: string;
  done: boolean;
  priority: TaskPriority;
}

export type InboxStatus = 'new' | 'imported' | 'dismissed';

/** A lead captured on this device that has not been converted to a deal yet. */
export interface InboxLead {
  lead: Lead;
  receivedAt: string;
  status: InboxStatus;
  dealId?: string;
}

export interface CrmState {
  version: 1;
  /** True while the seeded fictional data is in use. */
  demo: boolean;
  accounts: Account[];
  contacts: Contact[];
  deals: Deal[];
  activities: Activity[];
  tasks: Task[];
  inbox: InboxLead[];
  updatedAt: string;
}

export const ACTIVITY_TYPES: readonly ActivityType[] = ['note', 'email', 'call', 'meeting', 'quote', 'system'];
export const TASK_PRIORITIES: readonly TaskPriority[] = ['low', 'normal', 'high'];
export const INBOX_STATUSES: readonly InboxStatus[] = ['new', 'imported', 'dismissed'];
