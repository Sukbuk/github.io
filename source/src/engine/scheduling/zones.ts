/**
 * Time-zone arithmetic on top of Intl.DateTimeFormat, so the site needs no date library.
 * Everything here is pure: callers pass the instant and the zone.
 */

export interface WallTime {
  y: number;
  /** 1 to 12. */
  m: number;
  d: number;
  h: number;
  min: number;
}

export interface WallParts extends WallTime {
  /** 0 = Sunday. */
  weekday: number;
}

export interface FormatOptions {
  /** 12-hour clock with AM/PM; default true. */
  hour12?: boolean;
  /** Append the year to a day label. */
  year?: boolean;
}

const MINUTE = 60_000;
const DAY = 86_400_000;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const partsFormatters = new Map<string, Intl.DateTimeFormat>();
const nameFormatters = new Map<string, Intl.DateTimeFormat>();

function partsFormatter(timeZone: string): Intl.DateTimeFormat {
  let f = partsFormatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
    });
    partsFormatters.set(timeZone, f);
  }
  return f;
}

const pad = (n: number) => String(n).padStart(2, '0');

export function isValidTimeZone(timeZone: string): boolean {
  if (!timeZone) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

/** The wall-clock reading of an instant in a zone. Throws RangeError for a bad zone or date. */
export function wallParts(date: Date, timeZone: string): WallParts {
  const found: Partial<Record<Intl.DateTimeFormatPartTypes, number>> = {};
  for (const part of partsFormatter(timeZone).formatToParts(date)) {
    if (part.type !== 'literal') found[part.type] = Number(part.value);
  }
  const y = found.year!;
  const m = found.month!;
  const d = found.day!;
  return {
    y,
    m,
    d,
    h: found.hour! % 24,
    min: found.minute!,
    weekday: new Date(Date.UTC(y, m - 1, d)).getUTCDay(),
  };
}

/** The wall-clock reading expressed as if it were UTC, in epoch milliseconds. */
function wallAsUtc(ms: number, timeZone: string): number {
  const w = wallParts(new Date(ms), timeZone);
  return Date.UTC(w.y, w.m - 1, w.d, w.h, w.min);
}

/** Zone offset from UTC in milliseconds at an instant (positive east of Greenwich). */
function offsetMs(ms: number, timeZone: string): number {
  return wallAsUtc(ms, timeZone) - Math.floor(ms / MINUTE) * MINUTE;
}

/**
 * Converts a wall-clock time in `timeZone` to an instant. A time repeated by a clock going back
 * resolves to its first occurrence; a time skipped by a clock going forward resolves to the
 * same offset as the moment before the jump, landing after the gap.
 */
export function zonedToUtc(wall: WallTime, timeZone: string): Date {
  const naive = Date.UTC(wall.y, wall.m - 1, wall.d, wall.h, wall.min);
  // A zone's offset changes at most once in any 48 hours, so these bracket the requested time.
  const before = offsetMs(naive - DAY, timeZone);
  const after = offsetMs(naive + DAY, timeZone);
  const match = [...new Set([before, after])]
    .map((offset) => naive - offset)
    .sort((a, b) => a - b)
    .find((candidate) => wallAsUtc(candidate, timeZone) === naive);
  return new Date(match ?? naive - before);
}

/** "2027-01-11" for a calendar day. */
export function isoDay(day: Pick<WallTime, 'y' | 'm' | 'd'>): string {
  return `${String(day.y).padStart(4, '0')}-${pad(day.m)}-${pad(day.d)}`;
}

/** "10:00 AM", or "10:00" with `hour12: false`. */
export function formatTime(date: Date, timeZone: string, opts: FormatOptions = {}): string {
  const { h, min } = wallParts(date, timeZone);
  if (opts.hour12 === false) return `${pad(h)}:${pad(min)}`;
  return `${h % 12 || 12}:${pad(min)} ${h < 12 ? 'AM' : 'PM'}`;
}

/** "Mon, Jan 11", or "Mon, Jan 11, 2027" with `year: true`. */
export function formatDay(date: Date, timeZone: string, opts: FormatOptions = {}): string {
  const { y, m, d, weekday } = wallParts(date, timeZone);
  return `${WEEKDAYS[weekday]}, ${MONTHS[m - 1]} ${d}${opts.year ? `, ${y}` : ''}`;
}

/** Short zone name at an instant: "EST", "PDT", "GMT+5:30". */
export function zoneAbbr(date: Date, timeZone: string): string {
  let f = nameFormatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'short' });
    nameFormatters.set(timeZone, f);
  }
  return f.formatToParts(date).find((p) => p.type === 'timeZoneName')?.value ?? timeZone;
}
