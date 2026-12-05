import { isSignal, type Signal } from './signals';

/** What this browser has done on the site. Drives lead scoring and personalised next steps. */
export interface Behavior {
  signals: Partial<Record<Signal, { count: number; first: string; last: string }>>;
  visits: number;
  /** Calendar day (UTC) of the last counted visit. */
  lastVisitDay: string | null;
}

export const emptyBehavior = (): Behavior => ({ signals: {}, visits: 0, lastVisitDay: null });

export function isBehavior(raw: unknown): raw is Behavior {
  if (!raw || typeof raw !== 'object') return false;
  const b = raw as Behavior;
  return (
    typeof b.visits === 'number' &&
    typeof b.signals === 'object' &&
    b.signals !== null &&
    Object.keys(b.signals).every(isSignal)
  );
}

export function recordSignal(state: Behavior, signal: Signal, now: Date): Behavior {
  const at = now.toISOString();
  const prev = state.signals[signal];
  return {
    ...state,
    signals: { ...state.signals, [signal]: { count: (prev?.count ?? 0) + 1, first: prev?.first ?? at, last: at } },
  };
}

/** Counts a visit once per calendar day; the second distinct day marks the visitor as returning. */
export function registerVisit(state: Behavior, now: Date): Behavior {
  const day = now.toISOString().slice(0, 10);
  if (state.lastVisitDay === day) return state;
  const next: Behavior = { ...state, visits: state.visits + 1, lastVisitDay: day };
  return next.visits > 1 ? recordSignal(next, 'return-visit', now) : next;
}

export const activeSignals = (state: Behavior): Signal[] => Object.keys(state.signals).filter(isSignal);

export const hasSignal = (state: Behavior, signal: Signal): boolean => Boolean(state.signals[signal]);
