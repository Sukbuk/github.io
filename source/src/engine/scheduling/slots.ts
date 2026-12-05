import type { EngineManifest } from '../../content/schema';
import { formatDay, formatTime, isoDay, wallParts, zoneAbbr, zonedToUtc } from './zones';

export type SchedulingConfig = EngineManifest['scheduling'];

export interface Slot {
  /** ISO instant. */
  start: string;
  end: string;
  /** Calendar day (YYYY-MM-DD) in the business time zone. */
  day: string;
}

/**
 * An existing booking. A bare ISO instant is a start time and blocks one grid step; use the
 * object form when the booking's real length is known.
 */
export type BookedInterval = string | { start: string; end: string };

export interface SlotOptions {
  now: Date;
  /** Meeting length in minutes. */
  minutes: number;
  booked?: readonly BookedInterval[];
}

export interface VisitorSlotLabel {
  time: string;
  day: string;
  zone: string;
  /** False when the visitor's calendar day differs from the business day of the slot. */
  sameDayAsBusiness: boolean;
}

/** Slots start on the hour and half hour regardless of meeting length. */
const GRID_MINUTES = 30;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

type Span = [start: number, end: number];

function toSpan(entry: BookedInterval): Span | null {
  const [start, end] =
    typeof entry === 'string'
      ? [Date.parse(entry), Date.parse(entry) + GRID_MINUTES * MINUTE]
      : [Date.parse(entry.start), Date.parse(entry.end)];
  return Number.isNaN(start) || Number.isNaN(end) ? null : [start, end];
}

/**
 * Bookable slots in chronological order. A slot must fit inside the working hours of the business
 * zone on an allowed, non-blackout weekday, begin at least `leadHours` from now, end within
 * `horizonDays` of now, and not overlap anything in `booked`.
 */
export function generateSlots(cfg: SchedulingConfig, opts: SlotOptions): Slot[] {
  const { now, minutes, booked = [] } = opts;
  if (!(minutes > 0)) return [];

  const zone = cfg.timezone;
  const earliest = now.getTime() + cfg.leadHours * HOUR;
  const latest = now.getTime() + cfg.horizonDays * DAY;
  const taken = booked.map(toSpan).filter((s): s is Span => s !== null);
  const weekdays = new Set(cfg.weekdays);
  const blackout = new Set(cfg.blackout);
  const opens = cfg.startHour * 60;
  const closes = cfg.endHour * 60;
  const today = wallParts(now, zone);
  const slots: Slot[] = [];

  for (let offset = 0; offset <= cfg.horizonDays; offset += 1) {
    const calendar = new Date(Date.UTC(today.y, today.m - 1, today.d + offset));
    const y = calendar.getUTCFullYear();
    const m = calendar.getUTCMonth() + 1;
    const d = calendar.getUTCDate();
    const day = isoDay({ y, m, d });
    if (!weekdays.has(calendar.getUTCDay()) || blackout.has(day)) continue;

    for (let t = opens; t < closes; t += GRID_MINUTES) {
      const start = zonedToUtc({ y, m, d, h: Math.floor(t / 60), min: t % 60 }, zone);
      const end = new Date(start.getTime() + minutes * MINUTE);
      if (start.getTime() < earliest || end.getTime() > latest) continue;

      // Re-read the wall clock so a time skipped by a DST jump, or a slot whose real length
      // runs past closing on a transition day, is dropped instead of shifted.
      const s = wallParts(start, zone);
      if (s.y !== y || s.m !== m || s.d !== d || s.h * 60 + s.min !== t) continue;
      const e = wallParts(end, zone);
      const endMinute = (Date.UTC(e.y, e.m - 1, e.d) - Date.UTC(y, m - 1, d)) / MINUTE + e.h * 60 + e.min;
      if (endMinute > closes) continue;

      const from = start.getTime();
      const to = end.getTime();
      if (taken.some(([bs, be]) => from < be && to > bs)) continue;

      slots.push({ start: start.toISOString(), end: end.toISOString(), day });
    }
  }
  return slots;
}

/** Groups slots by business day, keeping first-seen order. */
export function groupByDay(slots: readonly Slot[]): { day: string; slots: Slot[] }[] {
  const groups = new Map<string, Slot[]>();
  for (const slot of slots) {
    const group = groups.get(slot.day);
    if (group) group.push(slot);
    else groups.set(slot.day, [slot]);
  }
  return [...groups].map(([day, daySlots]) => ({ day, slots: daySlots }));
}

export function formatSlotForVisitor(slot: Slot, visitorTz: string): VisitorSlotLabel {
  const start = new Date(slot.start);
  return {
    time: formatTime(start, visitorTz),
    day: formatDay(start, visitorTz),
    zone: zoneAbbr(start, visitorTz),
    sameDayAsBusiness: isoDay(wallParts(start, visitorTz)) === slot.day,
  };
}
