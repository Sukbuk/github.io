import {
  bookingRequestText,
  buildIcs,
  googleCalendarUrl,
  outlookUrl,
  type Booking,
} from '../../../source/src/engine/scheduling';

const booking: Booking = {
  id: 'bk-2027-03-15-1000',
  start: '2027-03-15T14:00:00.000Z',
  end: '2027-03-15T14:30:00.000Z',
  title: 'Intro call, Suko',
  description: 'Topics: CPQ; Revit add-in, APS\nSecond line with a back\\slash',
  location: 'Video call',
  attendeeEmail: 'visitor@example.org',
  organizerEmail: 'owner@example.com',
  organizerName: 'Suko S',
};
const NOW = new Date('2027-03-01T09:08:07Z');

const octets = (line: string) => new TextEncoder().encode(line).length;
const physicalLines = (ics: string) => ics.slice(0, -2).split('\r\n');
const logicalLines = (ics: string) => ics.slice(0, -2).replace(/\r\n /g, '').split('\r\n');

describe('buildIcs', () => {
  const ics = buildIcs(booking, NOW);

  it('is a CRLF-delimited VCALENDAR with one VEVENT', () => {
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true);
    expect(ics.endsWith('END:VEVENT\r\nEND:VCALENDAR\r\n')).toBe(true);
    expect(ics).not.toMatch(/(?<!\r)\n/);
    expect(ics).not.toMatch(/\r(?!\n)/);
    const lines = logicalLines(ics);
    expect(lines.filter((l) => l === 'BEGIN:VEVENT')).toHaveLength(1);
    expect(lines).toContain('METHOD:PUBLISH');
    expect(lines.some((l) => l.startsWith('PRODID:'))).toBe(true);
  });

  it('stamps start, end and creation time in UTC', () => {
    const lines = logicalLines(ics);
    expect(lines).toContain('DTSTART:20270315T140000Z');
    expect(lines).toContain('DTEND:20270315T143000Z');
    expect(lines).toContain('DTSTAMP:20270301T090807Z');
  });

  it('gives the event a stable unique id scoped to the organizer domain', () => {
    expect(logicalLines(ics)).toContain('UID:bk-2027-03-15-1000@example.com');
    expect(buildIcs(booking, new Date('2027-03-02T00:00:00Z'))).toContain('UID:bk-2027-03-15-1000@example.com');
  });

  it('escapes commas, semicolons, backslashes and newlines in text values', () => {
    const lines = logicalLines(ics);
    expect(lines).toContain('SUMMARY:Intro call\\, Suko');
    expect(lines).toContain('DESCRIPTION:Topics: CPQ\\; Revit add-in\\, APS\\nSecond line with a back\\\\slash');
    expect(lines).toContain('LOCATION:Video call');
  });

  it('names the organizer and omits ATTENDEE, which METHOD:PUBLISH forbids', () => {
    const lines = logicalLines(ics);
    expect(lines).toContain('ORGANIZER;CN="Suko S":mailto:owner@example.com');
    expect(lines.some((l) => l.startsWith('ATTENDEE'))).toBe(false);
  });

  it('omits empty optional properties', () => {
    const lines = logicalLines(buildIcs({ ...booking, location: undefined, description: '' }, NOW));
    expect(lines.some((l) => l.startsWith('LOCATION') || l.startsWith('DESCRIPTION'))).toBe(false);
  });

  it('folds long lines at 75 octets and unfolds back to the original', () => {
    const description = `${'word, '.repeat(60)}end`;
    const long = buildIcs({ ...booking, description }, NOW);
    const lines = physicalLines(long);
    expect(lines.every((l) => octets(l) <= 75)).toBe(true);
    const continuations = lines.filter((l) => l.startsWith(' '));
    expect(continuations.length).toBeGreaterThan(1);
    expect(continuations.slice(0, -1).every((l) => octets(l) === 75)).toBe(true);
    expect(logicalLines(long)).toContain(`DESCRIPTION:${description.replace(/,/g, '\\,')}`);
  });

  it('folds exactly past 75 octets and never splits a multi-byte character', () => {
    const exact = `SUMMARY:${'x'.repeat(67)}`;
    expect(octets(exact)).toBe(75);
    expect(physicalLines(buildIcs({ ...booking, title: 'x'.repeat(67) }, NOW))).toContain(exact);
    expect(physicalLines(buildIcs({ ...booking, title: 'x'.repeat(68) }, NOW))).toContain(' x');

    const title = `${'é日\u{20BB7}'.repeat(30)}`;
    const folded = buildIcs({ ...booking, title }, NOW);
    expect(physicalLines(folded).every((l) => octets(l) <= 75)).toBe(true);
    expect(physicalLines(folded).every((l) => !/[\uD800-\uDBFF]$/.test(l) && !/^ ?[\uDC00-\uDFFF]/.test(l))).toBe(true);
    expect(logicalLines(folded)).toContain(`SUMMARY:${title}`);
  });

  it('rejects an invalid instant instead of writing a broken file', () => {
    expect(() => buildIcs({ ...booking, start: 'tomorrow-ish' }, NOW)).toThrow(RangeError);
  });
});

describe('calendar links', () => {
  const awkward: Booking = { ...booking, title: 'R&D / Q&A #1', description: 'a=b & c?\nnew line, 100%' };

  it('builds an encoded Google Calendar template link', () => {
    const url = new URL(googleCalendarUrl(awkward));
    expect(`${url.origin}${url.pathname}`).toBe('https://calendar.google.com/calendar/render');
    expect(url.searchParams.get('action')).toBe('TEMPLATE');
    expect(url.searchParams.get('text')).toBe('R&D / Q&A #1');
    expect(url.searchParams.get('dates')).toBe('20270315T140000Z/20270315T143000Z');
    expect(url.searchParams.get('details')).toBe('a=b & c?\nnew line, 100%');
    expect(url.searchParams.get('location')).toBe('Video call');
    expect(googleCalendarUrl(awkward)).not.toMatch(/[ \n#]/);
  });

  it('leaves out empty parameters', () => {
    const url = new URL(googleCalendarUrl({ ...booking, location: undefined, description: '' }));
    expect([...url.searchParams.keys()]).toEqual(['action', 'dates', 'text']);
  });

  it('builds an encoded Outlook compose link with ISO instants', () => {
    const url = new URL(outlookUrl(awkward));
    expect(`${url.origin}${url.pathname}`).toBe('https://outlook.live.com/calendar/0/deeplink/compose');
    expect(url.searchParams.get('path')).toBe('/calendar/action/compose');
    expect(url.searchParams.get('rru')).toBe('addevent');
    expect(url.searchParams.get('subject')).toBe('R&D / Q&A #1');
    expect(url.searchParams.get('startdt')).toBe('2027-03-15T14:00:00Z');
    expect(url.searchParams.get('enddt')).toBe('2027-03-15T14:30:00Z');
    expect(url.searchParams.get('body')).toBe('a=b & c?\nnew line, 100%');
    expect(outlookUrl(awkward)).not.toMatch(/[ \n#]/);
  });
});

describe('bookingRequestText', () => {
  it('states the time in the visitor zone and the business zone', () => {
    const text = bookingRequestText(booking, 'Asia/Kolkata', 'America/New_York');
    expect(text).toContain(
      'Requested time: Mon, Mar 15, 2027 at 7:30 PM - 8:00 PM GMT+5:30 (Asia/Kolkata)' +
        ' / Mon, Mar 15, 2027 at 10:00 AM - 10:30 AM EDT (America/New_York)',
    );
    expect(text.startsWith('Intro call, Suko\n\n')).toBe(true);
    expect(text).toContain('Location: Video call');
    expect(text).toContain('Reply to: visitor@example.org');
    expect(text.endsWith(booking.description)).toBe(true);
    expect(text).not.toContain('\r');
  });

  it('shows the visitor their own calendar day when it differs', () => {
    const evening: Booking = { ...booking, start: '2027-03-15T20:00:00.000Z', end: '2027-03-15T21:00:00.000Z' };
    const text = bookingRequestText(evening, 'Asia/Kolkata', 'America/New_York');
    expect(text).toContain('Tue, Mar 16, 2027 at 1:30 AM - 2:30 AM GMT+5:30 (Asia/Kolkata)');
    expect(text).toContain('Mon, Mar 15, 2027 at 4:00 PM - 5:00 PM EDT (America/New_York)');
  });

  it('names a single zone when the business zone is unknown or the same', () => {
    expect(bookingRequestText(booking, 'America/Los_Angeles').match(/\(America\//g)).toHaveLength(1);
    expect(bookingRequestText(booking, 'America/New_York', 'America/New_York').match(/\(America\//g)).toHaveLength(1);
    const bare = bookingRequestText({ ...booking, location: undefined, attendeeEmail: undefined, description: '' }, 'UTC');
    expect(bare).toBe('Intro call, Suko\n\nRequested time: Mon, Mar 15, 2027 at 2:00 PM - 2:30 PM UTC (UTC)');
  });
});
