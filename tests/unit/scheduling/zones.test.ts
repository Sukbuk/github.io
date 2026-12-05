import {
  formatDay,
  formatTime,
  isValidTimeZone,
  isoDay,
  wallParts,
  zoneAbbr,
  zonedToUtc,
} from '../../../source/src/engine/scheduling';

const NY = 'America/New_York';
const at = (y: number, m: number, d: number, h: number, min: number, zone: string) =>
  zonedToUtc({ y, m, d, h, min }, zone).toISOString();

describe('zonedToUtc', () => {
  it('converts New York wall time across the March 2027 spring-forward', () => {
    expect(at(2027, 3, 12, 10, 0, NY)).toBe('2027-03-12T15:00:00.000Z');
    expect(at(2027, 3, 15, 10, 0, NY)).toBe('2027-03-15T14:00:00.000Z');
    expect(at(2027, 3, 14, 1, 59, NY)).toBe('2027-03-14T06:59:00.000Z');
    expect(at(2027, 3, 14, 3, 0, NY)).toBe('2027-03-14T07:00:00.000Z');
  });

  it('converts New York wall time across the November 2027 fall-back', () => {
    expect(at(2027, 11, 6, 10, 0, NY)).toBe('2027-11-06T14:00:00.000Z');
    expect(at(2027, 11, 8, 10, 0, NY)).toBe('2027-11-08T15:00:00.000Z');
    expect(at(2027, 11, 7, 2, 0, NY)).toBe('2027-11-07T07:00:00.000Z');
  });

  it('resolves a skipped time to after the gap and a repeated time to its first occurrence', () => {
    expect(at(2027, 3, 14, 2, 30, NY)).toBe('2027-03-14T07:30:00.000Z');
    expect(at(2027, 11, 7, 1, 30, NY)).toBe('2027-11-07T05:30:00.000Z');
    expect(at(2027, 4, 4, 2, 30, 'Pacific/Auckland')).toBe('2027-04-03T13:30:00.000Z');
  });

  it('handles half-hour and southern-hemisphere zones', () => {
    expect(at(2027, 1, 11, 10, 0, 'Asia/Kolkata')).toBe('2027-01-11T04:30:00.000Z');
    expect(at(2027, 1, 15, 12, 0, 'Pacific/Auckland')).toBe('2027-01-14T23:00:00.000Z');
    expect(at(2027, 7, 15, 12, 0, 'Pacific/Auckland')).toBe('2027-07-15T00:00:00.000Z');
    expect(at(2027, 6, 1, 12, 0, 'UTC')).toBe('2027-06-01T12:00:00.000Z');
  });

  it('inverts wallParts for every hour across the spring transitions', () => {
    const zones: [string, string][] = [
      [NY, '2027-03-13T00:00:00Z'],
      ['Pacific/Auckland', '2027-09-25T00:00:00Z'],
      ['Australia/Lord_Howe', '2027-10-02T00:00:00Z'],
    ];
    for (const [zone, from] of zones) {
      for (let i = 0; i < 72; i += 1) {
        const instant = new Date(Date.parse(from) + i * 3_600_000);
        expect(zonedToUtc(wallParts(instant, zone), zone).toISOString(), `${zone} +${i}h`).toBe(instant.toISOString());
      }
    }
  });
});

describe('wallParts', () => {
  it('reads the wall clock and weekday in a zone', () => {
    expect(wallParts(new Date('2027-03-14T06:59:00Z'), NY)).toEqual({ y: 2027, m: 3, d: 14, h: 1, min: 59, weekday: 0 });
    expect(wallParts(new Date('2027-03-14T07:00:00Z'), NY)).toMatchObject({ h: 3, min: 0 });
    expect(wallParts(new Date('2027-01-11T05:00:00Z'), NY)).toMatchObject({ d: 11, h: 0, min: 0, weekday: 1 });
    expect(wallParts(new Date('2027-01-11T20:30:00Z'), 'Asia/Kolkata')).toMatchObject({ d: 12, h: 2, min: 0, weekday: 2 });
  });
});

describe('formatting', () => {
  const winter = new Date('2027-01-11T15:00:00Z');
  const summer = new Date('2027-07-12T15:00:00Z');

  it('formats the time of day', () => {
    expect(formatTime(winter, NY)).toBe('10:00 AM');
    expect(formatTime(winter, 'Asia/Kolkata')).toBe('8:30 PM');
    expect(formatTime(new Date('2027-01-11T05:00:00Z'), NY)).toBe('12:00 AM');
    expect(formatTime(new Date('2027-01-11T17:30:00Z'), NY)).toBe('12:30 PM');
    expect(formatTime(winter, NY, { hour12: false })).toBe('10:00');
    expect(formatTime(new Date('2027-01-11T05:00:00Z'), NY, { hour12: false })).toBe('00:00');
  });

  it('formats the day, optionally with the year', () => {
    expect(formatDay(winter, NY)).toBe('Mon, Jan 11');
    expect(formatDay(winter, NY, { year: true })).toBe('Mon, Jan 11, 2027');
    expect(formatDay(winter, 'Pacific/Auckland')).toBe('Tue, Jan 12');
  });

  it('names the zone as it applies at that instant', () => {
    expect(zoneAbbr(winter, NY)).toBe('EST');
    expect(zoneAbbr(summer, NY)).toBe('EDT');
    expect(zoneAbbr(winter, 'America/Los_Angeles')).toBe('PST');
    expect(zoneAbbr(winter, 'Asia/Kolkata')).toBe('GMT+5:30');
    expect(zoneAbbr(winter, 'Pacific/Auckland')).toBe('GMT+13');
  });

  it('writes a calendar day as YYYY-MM-DD', () => {
    expect(isoDay({ y: 2027, m: 1, d: 5 })).toBe('2027-01-05');
  });
});

describe('isValidTimeZone', () => {
  it('accepts IANA names and rejects everything else', () => {
    for (const zone of [NY, 'UTC', 'Asia/Kolkata', 'Pacific/Auckland']) expect(isValidTimeZone(zone), zone).toBe(true);
    for (const zone of ['', 'Mars/Phobos', 'not a zone']) expect(isValidTimeZone(zone), zone).toBe(false);
  });
});
