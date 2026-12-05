import type { Process } from '../../content/schema';
import type { TimelinePhase } from './types';

const DAY_MS = 86_400_000;

function parseIso(iso: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  // Rejects dates that only parse because Date rolls them over, such as 2027-02-31.
  return toIsoDate(new Date(ms)) === iso ? ms : null;
}

/** UTC calendar date of an instant, as YYYY-MM-DD. */
export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Adds whole days (rounded) to an ISO date. Throws RangeError on a malformed date. */
export function addDays(isoDate: string, days: number): string {
  const ms = parseIso(isoDate);
  if (ms === null) throw new RangeError(`Invalid ISO date "${isoDate}"`);
  return toIsoDate(new Date(ms + Math.round(days) * DAY_MS));
}

/** Adds calendar weeks, which may be fractional, to an ISO date. Partial days round to the nearest day. */
export function addWeeks(isoDate: string, weeks: number): string {
  return addDays(isoDate, weeks * 7);
}

/**
 * The later of `nextStart` and a week from `now`, moved forward to a Monday (a Monday stays put).
 * A malformed `nextStart` is ignored.
 */
export function startDate(nextStart: string, now: Date): string {
  const earliest = addDays(toIsoDate(now), 7);
  const candidate = parseIso(nextStart) !== null && nextStart > earliest ? nextStart : earliest;
  const weekday = new Date(parseIso(candidate) as number).getUTCDay();
  return addDays(candidate, (8 - weekday) % 7);
}

const clean = (n: number): number => (Number.isFinite(n) && n > 0 ? n : 0);
const hundredths = (n: number): number => Math.round(n * 100) / 100;

/**
 * Splits the midpoint of `weeks` across the process phases by weight. Phases are contiguous, the last one
 * ends exactly at the midpoint, and each date is derived from its week offset so neighbours share a date.
 */
export function buildTimeline(
  process: Process,
  weeks: { min: number; max: number },
  start: Date | string,
): TimelinePhase[] {
  const phases = process.phases;
  if (phases.length === 0) return [];
  const startIso = typeof start === 'string' ? start : toIsoDate(start);
  const total = (clean(weeks.min) + clean(weeks.max)) / 2;
  const weightSum = phases.reduce((sum, p) => sum + clean(p.weight), 0);

  let cumulative = 0;
  let previousEnd = 0;
  return phases.map((phase, i) => {
    cumulative += weightSum > 0 ? clean(phase.weight) / weightSum : 1 / phases.length;
    const endWeek = i === phases.length - 1 ? hundredths(total) : hundredths(total * cumulative);
    const startWeek = previousEnd;
    previousEnd = endWeek;
    return {
      id: phase.id,
      label: phase.label,
      startWeek,
      endWeek,
      startDate: addWeeks(startIso, startWeek),
      endDate: addWeeks(startIso, endWeek),
    };
  });
}
