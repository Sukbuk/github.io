import { content } from '../../../source/src/content';
import type { CrmContext } from '../../../source/src/engine/crm';
import { materializeSeed } from '../../../source/src/engine/crm';
import type { CrmState } from '../../../source/src/engine/crm';
import type { Lead } from '../../../source/src/engine/leads/types';

/** Fixed clock for every CRM test: a Friday in mid-January 2027. */
export const NOW = new Date('2027-01-15T12:00:00Z');
export const DAY = 86_400_000;
export const HOUR = 3_600_000;

export function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

/** The real pipeline config, frozen so any accidental write by the engine throws. */
export const crm = deepFreeze(structuredClone(content.crm));

export function counter(prefix = 'id-'): () => string {
  let n = 0;
  return () => `${prefix}${++n}`;
}

export function makeCtx(overrides: Partial<CrmContext> = {}): CrmContext {
  return { now: NOW, newId: counter(), crm, ...overrides };
}

/** The demo seed at NOW, deep-frozen. */
export function seeded(): CrmState {
  return deepFreeze(materializeSeed(crm, NOW));
}

export function makeLead(overrides: Partial<Lead> = {}): Lead {
  return {
    id: 'lead-1',
    createdAt: new Date(NOW.getTime() - 3 * HOUR).toISOString(),
    source: 'website-contact',
    score: 74,
    band: 'hot',
    reasons: [{ id: 'work-email', label: 'Work email address', points: 10 }],
    name: 'Priya Nair',
    email: 'priya@northwind.example',
    phone: '+1 555 0100',
    company: 'Northwind Fabrication',
    message: 'We re-key BOMs by hand and want it automated.',
    interest: ['automation-integration'],
    fields: { timeline: 'this-quarter' },
    estimate: { expected: 24000, low: 18000, high: 30000, mrr: 400 },
    signals: ['pricing-viewed'],
    page: '/contact',
    ...overrides,
  };
}

export const iso = (ms: number) => new Date(ms).toISOString();
