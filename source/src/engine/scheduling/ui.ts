import { bookingRequestText, type Booking } from './calendar';
import type { SchedulingConfig, Slot } from './slots';
import { formatDay, formatTime, isValidTimeZone, isoDay, wallParts, zoneAbbr } from './zones';

/**
 * Pure view-model logic for the booking page: the time-zone list, the day strip and time grid
 * in the visitor's zone, the shareable URL state and the booking text. No React, no DOM.
 */

/* ------------------------------------------------------------------------------- time zones */

/** A short list of widely used IANA zones for the picker; the detected and business zones are added in front. */
export const COMMON_ZONES: readonly string[] = [
  'Pacific/Honolulu',
  'America/Anchorage',
  'America/Los_Angeles',
  'America/Denver',
  'America/Phoenix',
  'America/Chicago',
  'America/Mexico_City',
  'America/New_York',
  'America/Toronto',
  'America/Halifax',
  'America/Sao_Paulo',
  'America/Argentina/Buenos_Aires',
  'UTC',
  'Europe/London',
  'Europe/Dublin',
  'Europe/Lisbon',
  'Europe/Paris',
  'Europe/Berlin',
  'Europe/Madrid',
  'Europe/Rome',
  'Europe/Amsterdam',
  'Europe/Stockholm',
  'Europe/Athens',
  'Europe/Istanbul',
  'Europe/Moscow',
  'Africa/Lagos',
  'Africa/Cairo',
  'Africa/Nairobi',
  'Africa/Johannesburg',
  'Asia/Dubai',
  'Asia/Karachi',
  'Asia/Kolkata',
  'Asia/Dhaka',
  'Asia/Bangkok',
  'Asia/Singapore',
  'Asia/Shanghai',
  'Asia/Hong_Kong',
  'Asia/Tokyo',
  'Asia/Seoul',
  'Australia/Perth',
  'Australia/Sydney',
  'Pacific/Auckland',
];

export interface ZoneOption {
  id: string;
  city: string;
  abbr: string;
  /** "New York (EST)". */
  label: string;
}

/** "America/Argentina/Buenos_Aires" becomes "Buenos Aires"; "UTC" stays "UTC". */
export function zoneCity(zone: string): string {
  return (zone.split('/').pop() ?? zone).replace(/_/g, ' ');
}

export function zoneOption(zone: string, at: Date): ZoneOption {
  const city = zoneCity(zone);
  const abbr = zoneAbbr(at, zone);
  return { id: zone, city, abbr, label: abbr === city ? city : `${city} (${abbr})` };
}

/** Unique, valid zones: the detected one, the business one, then the common list. */
export function zoneOptions(detected: string | null | undefined, business: string, at: Date): ZoneOption[] {
  const seen = new Set<string>();
  const options: ZoneOption[] = [];
  for (const zone of [detected, business, ...COMMON_ZONES]) {
    if (!zone || seen.has(zone) || !isValidTimeZone(zone)) continue;
    seen.add(zone);
    options.push(zoneOption(zone, at));
  }
  return options;
}

/** The canonical IANA name Intl uses for `zone`, or null if it is not a zone. */
function canonicalZone(zone: string): string | null {
  if (!isValidTimeZone(zone)) return null;
  return new Intl.DateTimeFormat('en-US', { timeZone: zone }).resolvedOptions().timeZone;
}

/**
 * Turns what a visitor typed or picked into a zone id: a listed id, label or city (any case), or
 * any other valid IANA name. Returns null when it is none of those.
 */
export function resolveZoneInput(input: string, options: readonly ZoneOption[]): string | null {
  const text = input.trim().toLowerCase();
  if (!text) return null;
  const listed = options.find(
    (o) => o.id.toLowerCase() === text || o.label.toLowerCase() === text || o.city.toLowerCase() === text,
  );
  if (listed) return listed.id;
  return canonicalZone(input.trim());
}

/** The visitor's zone as the browser reports it, or null if it is unavailable or unusable. */
export function detectTimeZone(): string | null {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return zone && isValidTimeZone(zone) ? zone : null;
  } catch {
    return null;
  }
}

/* -------------------------------------------------------------------------- day strip and grid */

export interface DayCell {
  /** Calendar day in the visitor's zone, YYYY-MM-DD. */
  day: string;
  weekday: string;
  month: string;
  dayOfMonth: number;
  /** "Tue, Jan 12". */
  label: string;
  slots: Slot[];
  /** Days with no slots cannot be selected: weekends, blackout dates, and days outside the lead time or horizon. */
  available: boolean;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_MS = 86_400_000;

/**
 * Every calendar day from the visitor's today across the booking horizon, each carrying the slots
 * that fall on that day in the visitor's own zone. A day without slots is marked unavailable.
 */
export function buildDayStrip(
  slots: readonly Slot[],
  cfg: Pick<SchedulingConfig, 'horizonDays'>,
  visitorTz: string,
  now: Date,
): DayCell[] {
  const byDay = new Map<string, Slot[]>();
  for (const slot of slots) {
    const day = isoDay(wallParts(new Date(slot.start), visitorTz));
    byDay.set(day, [...(byDay.get(day) ?? []), slot]);
  }

  const today = wallParts(now, visitorTz);
  const last = wallParts(new Date(now.getTime() + cfg.horizonDays * DAY_MS), visitorTz);
  const lastKey = isoDay(last);
  const cells: DayCell[] = [];

  for (let offset = 0; offset <= cfg.horizonDays + 1; offset += 1) {
    const date = new Date(Date.UTC(today.y, today.m - 1, today.d + offset));
    const parts = { y: date.getUTCFullYear(), m: date.getUTCMonth() + 1, d: date.getUTCDate() };
    const day = isoDay(parts);
    if (day > lastKey) break;
    const weekday = WEEKDAYS[date.getUTCDay()];
    const month = MONTHS[parts.m - 1];
    const daySlots = byDay.get(day) ?? [];
    cells.push({
      day,
      weekday,
      month,
      dayOfMonth: parts.d,
      label: `${weekday}, ${month} ${parts.d}`,
      slots: daySlots,
      available: daySlots.length > 0,
    });
  }
  return cells;
}

export const firstAvailableDay = (cells: readonly DayCell[]): DayCell | undefined => cells.find((c) => c.available);

export type PartOfDay = 'morning' | 'afternoon' | 'evening' | 'night';

export const PART_LABELS: Record<PartOfDay, string> = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening',
  night: 'Night',
};

const PART_ORDER: PartOfDay[] = ['morning', 'afternoon', 'evening', 'night'];

export function partOfDay(hour: number): PartOfDay {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

export interface SlotView {
  slot: Slot;
  /** "3:00 PM". */
  visitorTime: string;
  visitorZone: string;
  /** "10:00 AM", in the business zone. */
  businessTime: string;
  businessZone: string;
  /** Business-zone day label, e.g. "Tue, Jan 12". */
  businessDay: string;
  /** True when both zones read the same clock on the same day, so the second time would repeat the first. */
  sameClock: boolean;
  /** True when the business-zone calendar day differs from the visitor's. */
  businessDayDiffers: boolean;
  part: PartOfDay;
  /** "10:00 AM EST / 3:00 PM your time", or just the one time when the zones agree. */
  text: string;
  /** Screen reader label with both zones. */
  aria: string;
}

export function slotView(slot: Slot, visitorTz: string, businessTz: string): SlotView {
  const start = new Date(slot.start);
  const visitor = wallParts(start, visitorTz);
  const visitorTime = formatTime(start, visitorTz);
  const visitorZone = zoneAbbr(start, visitorTz);
  const businessTime = formatTime(start, businessTz);
  const businessZone = zoneAbbr(start, businessTz);
  const businessDay = formatDay(start, businessTz);
  const visitorDay = formatDay(start, visitorTz);
  const businessDayDiffers = businessDay !== visitorDay;
  const sameClock = visitorTime === businessTime && !businessDayDiffers;

  const businessText = `${businessDayDiffers ? `${businessDay.split(',')[0]} ` : ''}${businessTime} ${businessZone}`;
  const text = sameClock ? `${visitorTime} ${visitorZone}` : `${businessText} / ${visitorTime} your time`;
  return {
    slot,
    visitorTime,
    visitorZone,
    businessTime,
    businessZone,
    businessDay,
    sameClock,
    businessDayDiffers,
    part: partOfDay(visitor.h),
    text,
    aria: sameClock
      ? `${visitorDay} at ${visitorTime} ${visitorZone}`
      : `${visitorDay} at ${visitorTime} ${visitorZone} your time, ${businessText} business time`,
  };
}

export interface PartGroup {
  part: PartOfDay;
  label: string;
  views: SlotView[];
}

/** Slot views split into morning, afternoon, evening and night groups, skipping empty ones. */
export function groupByPart(views: readonly SlotView[]): PartGroup[] {
  return PART_ORDER.map((part) => ({
    part,
    label: PART_LABELS[part],
    views: views.filter((v) => v.part === part),
  })).filter((g) => g.views.length > 0);
}

export const resolveSlot = (slots: readonly Slot[], startIso: string | null | undefined): Slot | undefined =>
  startIso ? slots.find((s) => s.start === startIso) : undefined;

/** Moves one step along the day strip to the nearest selectable day in that direction. */
export function stepAvailableDay(cells: readonly DayCell[], current: string | null, delta: 1 | -1): string | null {
  const available = cells.filter((c) => c.available).map((c) => c.day);
  if (available.length === 0) return null;
  if (!current) return delta > 0 ? available[0] : available[available.length - 1];
  const at = available.indexOf(current);
  if (at !== -1) return available[Math.min(available.length - 1, Math.max(0, at + delta))];
  const next = delta > 0 ? available.find((d) => d > current) : [...available].reverse().find((d) => d < current);
  return next ?? current;
}

/* ----------------------------------------------------------------------------- URL state */

export interface BookingParams {
  /** Meeting type id. */
  type?: string;
  /** Package id the visitor came from. */
  pkg?: string;
  /** Visitor IANA zone. */
  tz?: string;
  /** Visitor-zone day, YYYY-MM-DD. */
  day?: string;
  /** Start instant of the chosen slot (ISO). */
  slot?: string;
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const ID_RE = /^[\w-]{1,60}$/;

/** Reads and validates `?type=&pkg=&tz=&day=&slot=`; anything invalid is dropped, never thrown. */
export function parseBookingParams(
  search: string | URLSearchParams,
  cfg: Pick<SchedulingConfig, 'meetingTypes'>,
  packageIds?: readonly string[],
): BookingParams {
  const params = typeof search === 'string' ? new URLSearchParams(search) : search;
  const out: BookingParams = {};

  const type = params.get('type');
  if (type && cfg.meetingTypes.some((m) => m.id === type)) out.type = type;

  const pkg = params.get('pkg');
  if (pkg && ID_RE.test(pkg) && (!packageIds || packageIds.includes(pkg))) out.pkg = pkg;

  const tz = params.get('tz');
  if (tz && isValidTimeZone(tz)) out.tz = tz;

  const day = params.get('day');
  if (day && DAY_RE.test(day) && !Number.isNaN(Date.parse(day))) out.day = day;

  const slot = params.get('slot');
  if (slot && !Number.isNaN(Date.parse(slot))) out.slot = slot;
  return out;
}

const ORDER: (keyof BookingParams)[] = ['type', 'pkg', 'tz', 'day', 'slot'];

/** The query string for the given state ("" when nothing is set), keys in a fixed order. */
export function buildBookingSearch(state: BookingParams): string {
  const params = new URLSearchParams();
  for (const key of ORDER) {
    const value = state[key];
    if (value) params.set(key, value);
  }
  const text = params.toString();
  return text ? `?${text}` : '';
}

/* ------------------------------------------------------------------------- booking and text */

export interface BookingInput {
  id: string;
  slot: Slot;
  meeting: { label: string; summary: string; minutes: number };
  /** Owner's display name and mailbox, from content. */
  siteName: string;
  organizerEmail: string;
  visitorEmail?: string;
}

/** The calendar entry for a requested call. The description says plainly that it is not yet confirmed. */
export function makeBooking(input: BookingInput): Booking {
  const { meeting, siteName } = input;
  return {
    id: input.id,
    start: input.slot.start,
    end: input.slot.end,
    title: `${meeting.label} with ${siteName} (requested)`,
    description: `${meeting.summary} Requested for ${meeting.minutes} minutes. This time is a request until ${siteName} confirms it by email.`,
    attendeeEmail: input.visitorEmail,
    organizerEmail: input.organizerEmail,
    organizerName: siteName,
  };
}

/** The lead message: the request in both zones, followed by anything the visitor wrote. */
export function requestMessage(
  booking: Booking,
  visitorTz: string,
  businessTz: string,
  notes?: string,
): string {
  const base = bookingRequestText(booking, visitorTz, businessTz);
  const extra = notes?.trim();
  return extra ? `${base}\n\nNotes from the visitor:\n${extra}` : base;
}

/** A plain mailto link, for the "prefer email?" fallback. */
export function fallbackMailto(email: string, subject: string, body = ''): string {
  const query = [`subject=${encodeURIComponent(subject)}`, body ? `body=${encodeURIComponent(body)}` : '']
    .filter(Boolean)
    .join('&');
  return `mailto:${email}?${query}`;
}
