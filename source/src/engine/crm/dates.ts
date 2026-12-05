/**
 * Date helpers. Everything is UTC so results do not depend on the machine's time zone; "today" is the UTC
 * calendar day of the injected `now`.
 */

export const HOUR_MS = 3_600_000;
export const DAY_MS = 86_400_000;

export function shiftDays(from: Date, days: number): Date {
  return new Date(from.getTime() + days * DAY_MS);
}

/** `YYYY-MM-DD` of a Date. */
export function isoDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** `YYYY-MM` of an ISO date or date-time string. */
export function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

/** `key` (`YYYY-MM`) moved by `n` months, e.g. `addMonths('2027-01', -2)` is `'2026-11'`. */
export function addMonths(key: string, n: number): string {
  const [y, m] = key.split('-').map(Number);
  const index = y * 12 + (m - 1) + n;
  const year = Math.floor(index / 12);
  return `${String(year).padStart(4, '0')}-${String((index % 12) + 1).padStart(2, '0')}`;
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

/** A real calendar date in `YYYY-MM-DD` form (rejects `2027-02-30`). */
export function isIsoDay(value: unknown): value is string {
  if (typeof value !== 'string' || !DAY_RE.test(value)) return false;
  const t = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === value;
}

export function isIsoDateTime(value: unknown): value is string {
  return typeof value === 'string' && TIME_RE.test(value) && isIsoDay(value.slice(0, 10)) && !Number.isNaN(Date.parse(value));
}
