import { formatDay, formatTime, isoDay, wallParts, zoneAbbr } from './zones';

export interface Booking {
  id: string;
  /** ISO instants. */
  start: string;
  end: string;
  title: string;
  description: string;
  location?: string;
  attendeeEmail?: string;
  organizerEmail: string;
  organizerName: string;
}

const PRODID = '-//Static Services Engine//Booking//EN';

/** RFC 5545 section 3.3.11: backslash first, then the separators, then line breaks. */
const escapeText = (text: string) =>
  text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n');

const utcStamp = (value: Date | string) => new Date(value).toISOString().replace(/[-:]|\.\d{3}/g, '');

const isoSeconds = (value: string) => new Date(value).toISOString().replace(/\.\d{3}Z$/, 'Z');

function utf8Length(codePoint: number): number {
  if (codePoint < 0x80) return 1;
  if (codePoint < 0x800) return 2;
  return codePoint < 0x10000 ? 3 : 4;
}

/** RFC 5545 section 3.1: lines are at most 75 octets, continued with CRLF and one space. */
function fold(line: string): string {
  const physical: string[] = [];
  let current = '';
  let octets = 0;
  let budget = 75;
  for (const char of line) {
    const size = utf8Length(char.codePointAt(0)!);
    if (octets + size > budget) {
      physical.push(current);
      current = '';
      octets = 0;
      budget = 74;
    }
    current += char;
    octets += size;
  }
  physical.push(current);
  return physical.map((part, i) => (i === 0 ? part : ` ${part}`)).join('\r\n');
}

/** A globally unique id: the booking id scoped to the organizer's mail domain. */
function uidFor(booking: Booking): string {
  const domain = booking.organizerEmail.split('@')[1] ?? 'localhost';
  return `${booking.id.replace(/[^A-Za-z0-9._-]/g, '-')}@${domain}`;
}

/**
 * An iCalendar file for one booking. ATTENDEE is left out on purpose: RFC 5546 forbids it
 * under METHOD:PUBLISH, and the visitor's address is carried in the request text instead.
 */
export function buildIcs(booking: Booking, now: Date): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${PRODID}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uidFor(booking)}`,
    `DTSTAMP:${utcStamp(now)}`,
    `DTSTART:${utcStamp(booking.start)}`,
    `DTEND:${utcStamp(booking.end)}`,
    `SUMMARY:${escapeText(booking.title)}`,
  ];
  if (booking.description) lines.push(`DESCRIPTION:${escapeText(booking.description)}`);
  if (booking.location) lines.push(`LOCATION:${escapeText(booking.location)}`);
  const name = booking.organizerName.replace(/["\r\n]/g, '');
  lines.push(`ORGANIZER;CN="${name}":mailto:${booking.organizerEmail}`, 'END:VEVENT', 'END:VCALENDAR');
  return `${lines.map(fold).join('\r\n')}\r\n`;
}

function query(params: Record<string, string | undefined>): string {
  return Object.entries(params)
    .filter((entry): entry is [string, string] => Boolean(entry[1]))
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&');
}

export function googleCalendarUrl(booking: Booking): string {
  const dates = `${utcStamp(booking.start)}/${utcStamp(booking.end)}`;
  const rest = query({ text: booking.title, details: booking.description, location: booking.location });
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&dates=${dates}${rest ? `&${rest}` : ''}`;
}

export function outlookUrl(booking: Booking): string {
  const params = query({
    path: '/calendar/action/compose',
    rru: 'addevent',
    subject: booking.title,
    startdt: isoSeconds(booking.start),
    enddt: isoSeconds(booking.end),
    body: booking.description,
    location: booking.location,
  });
  return `https://outlook.live.com/calendar/0/deeplink/compose?${params}`;
}

function describeRange(booking: Booking, timeZone: string): string {
  const start = new Date(booking.start);
  const end = new Date(booking.end);
  const sameDay = isoDay(wallParts(start, timeZone)) === isoDay(wallParts(end, timeZone));
  const endLabel = sameDay ? formatTime(end, timeZone) : `${formatDay(end, timeZone)}, ${formatTime(end, timeZone)}`;
  return `${formatDay(start, timeZone, { year: true })} at ${formatTime(start, timeZone)} - ${endLabel} ${zoneAbbr(start, timeZone)} (${timeZone})`;
}

/**
 * Plain text for the mailto or lead message. The booking does not carry the business zone, so
 * pass it as `businessTz` to state the time in both zones.
 */
export function bookingRequestText(booking: Booking, visitorTz: string, businessTz?: string): string {
  const times = [describeRange(booking, visitorTz)];
  if (businessTz && businessTz !== visitorTz) times.push(describeRange(booking, businessTz));

  const lines = [booking.title, '', `Requested time: ${times.join(' / ')}`];
  if (booking.location) lines.push(`Location: ${booking.location}`);
  if (booking.attendeeEmail) lines.push(`Reply to: ${booking.attendeeEmail}`);
  if (booking.description) lines.push('', booking.description);
  return lines.join('\n');
}
