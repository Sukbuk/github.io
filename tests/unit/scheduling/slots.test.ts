import { content } from '../../../source/src/content';
import type { EngineManifest } from '../../../source/src/content/schema';
import {
  formatSlotForVisitor,
  generateSlots,
  groupByDay,
  wallParts,
  type Slot,
} from '../../../source/src/engine/scheduling';

type Config = EngineManifest['scheduling'];

const NY = 'America/New_York';
const cfg: Config = {
  provider: 'native',
  timezone: NY,
  weekdays: [1, 2, 3, 4, 5],
  startHour: 10,
  endHour: 16,
  leadHours: 24,
  horizonDays: 28,
  blackout: [],
  meetingTypes: [{ id: 'intro', label: 'Intro', minutes: 30, summary: 's' }],
};

// Monday 10:00 in New York.
const NOW = new Date('2027-01-04T15:00:00Z');

const local = (iso: string, zone = NY) => {
  const w = wallParts(new Date(iso), zone);
  return { minute: w.h * 60 + w.min, weekday: w.weekday };
};
const days = (slots: Slot[]) => groupByDay(slots).map((g) => g.day);

describe('generateSlots', () => {
  it('lays a 30-minute grid inside working hours, starting after the lead time', () => {
    const slots = generateSlots(cfg, { now: NOW, minutes: 30 });
    expect(slots[0]).toEqual({
      start: '2027-01-05T15:00:00.000Z',
      end: '2027-01-05T15:30:00.000Z',
      day: '2027-01-05',
    });
    const first = slots.filter((s) => s.day === '2027-01-05');
    expect(first).toHaveLength(12);
    expect(local(first[11].start).minute).toBe(15 * 60 + 30);
  });

  it('keeps every slot on the grid and inside [startHour, endHour) for any meeting length', () => {
    const expectedPerDay: Record<number, number> = { 30: 12, 45: 11, 60: 11, 90: 10 };
    for (const minutes of [30, 45, 60, 90]) {
      const slots = generateSlots(cfg, { now: NOW, minutes });
      for (const s of slots) {
        const start = local(s.start).minute;
        const end = local(s.end).minute;
        expect(start % 30).toBe(0);
        expect(start).toBeGreaterThanOrEqual(10 * 60);
        expect(end).toBeLessThanOrEqual(16 * 60);
        expect(Date.parse(s.end) - Date.parse(s.start)).toBe(minutes * 60_000);
      }
      expect(slots.filter((s) => s.day === '2027-01-06'), `${minutes} min`).toHaveLength(expectedPerDay[minutes]);
    }
  });

  it('honours weekdays', () => {
    const weekdays = new Set(generateSlots(cfg, { now: NOW, minutes: 30 }).map((s) => local(s.start).weekday));
    expect([...weekdays].sort()).toEqual([1, 2, 3, 4, 5]);
    const tuesdays = generateSlots({ ...cfg, weekdays: [2] }, { now: NOW, minutes: 30 });
    expect(days(tuesdays)).toEqual(['2027-01-05', '2027-01-12', '2027-01-19', '2027-01-26']);
  });

  it('uses weekdays and hours of the business zone, not UTC', () => {
    const auckland: Config = { ...cfg, timezone: 'Pacific/Auckland', weekdays: [1], startHour: 9, endHour: 12, leadHours: 0 };
    const slots = generateSlots(auckland, { now: new Date('2027-01-04T00:00:00Z'), minutes: 60 });
    expect(slots[0]).toMatchObject({ day: '2027-01-11', start: '2027-01-10T20:00:00.000Z' });
    expect(slots.filter((s) => s.day === '2027-01-11')).toHaveLength(5);
    expect(new Date(slots[0].start).getUTCDay()).toBe(0);
  });

  it('skips blackout dates', () => {
    const open = days(generateSlots(cfg, { now: NOW, minutes: 30 }));
    expect(open).toContain('2027-01-12');
    const slots = generateSlots({ ...cfg, blackout: ['2027-01-12'] }, { now: NOW, minutes: 30 });
    expect(days(slots)).not.toContain('2027-01-12');
    expect(days(slots)).toEqual(open.filter((d) => d !== '2027-01-12'));
  });

  it('starts no earlier than now plus the lead time, inclusive', () => {
    const exact = generateSlots(cfg, { now: NOW, minutes: 30 });
    expect(Date.parse(exact[0].start)).toBe(NOW.getTime() + 24 * 3_600_000);

    const justAfter = generateSlots(cfg, { now: new Date(NOW.getTime() + 1_000), minutes: 30 });
    expect(justAfter[0].start).toBe('2027-01-05T15:30:00.000Z');

    const none = generateSlots({ ...cfg, leadHours: 0 }, { now: NOW, minutes: 30 });
    expect(none[0].start).toBe('2027-01-04T15:00:00.000Z');

    const overnight = generateSlots(cfg, { now: new Date('2027-01-08T20:00:00Z'), minutes: 30 });
    expect(overnight[0].start).toBe('2027-01-11T15:00:00.000Z');
  });

  it('ends no later than the horizon', () => {
    const slots = generateSlots(cfg, { now: NOW, minutes: 30 });
    const horizon = NOW.getTime() + 28 * 86_400_000;
    expect(slots.every((s) => Date.parse(s.end) <= horizon)).toBe(true);
    expect(slots.at(-1)).toMatchObject({ day: '2027-01-29', start: '2027-01-29T20:30:00.000Z' });

    const week = generateSlots({ ...cfg, horizonDays: 7 }, { now: NOW, minutes: 30 });
    expect(days(week)).toEqual(['2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08']);
  });

  it('drops slots that overlap booked times', () => {
    const base = generateSlots(cfg, { now: NOW, minutes: 60 }).filter((s) => s.day === '2027-01-05');
    const starts = (slots: Slot[]) => slots.filter((s) => s.day === '2027-01-05').map((s) => s.start);

    const bare = generateSlots(cfg, { now: NOW, minutes: 60, booked: ['2027-01-05T15:00:00.000Z'] });
    expect(starts(bare)).toEqual(starts(base).slice(1));

    const sixty = generateSlots(cfg, { now: NOW, minutes: 60, booked: [{ start: '2027-01-05T15:00:00Z', end: '2027-01-05T16:00:00Z' }] });
    expect(starts(sixty)).toEqual(starts(base).slice(2));

    const middle = generateSlots(cfg, { now: NOW, minutes: 60, booked: ['2027-01-05T16:00:00Z'] });
    expect(starts(middle)).not.toContain('2027-01-05T15:30:00.000Z');
    expect(starts(middle)).not.toContain('2027-01-05T16:00:00.000Z');
    expect(starts(middle)).toContain('2027-01-05T15:00:00.000Z');
    expect(starts(middle)).toContain('2027-01-05T16:30:00.000Z');

    const garbage = generateSlots(cfg, { now: NOW, minutes: 60, booked: ['not a date'] });
    expect(garbage).toEqual(generateSlots(cfg, { now: NOW, minutes: 60 }));
  });

  it('keeps wall-clock hours steady across the spring-forward', () => {
    const slots = generateSlots(cfg, { now: new Date('2027-03-10T12:00:00Z'), minutes: 30 });
    expect(slots.find((s) => s.day === '2027-03-12')?.start).toBe('2027-03-12T15:00:00.000Z');
    expect(slots.find((s) => s.day === '2027-03-15')?.start).toBe('2027-03-15T14:00:00.000Z');
    expect(slots.find((s) => s.day === '2027-03-15')?.end).toBe('2027-03-15T14:30:00.000Z');
    expect(groupByDay(slots).every((g) => g.slots.length === 12)).toBe(true);
  });

  it('keeps wall-clock hours steady across the fall-back and skips the Sunday', () => {
    const slots = generateSlots(cfg, { now: new Date('2027-11-03T12:00:00Z'), minutes: 30 });
    expect(slots.find((s) => s.day === '2027-11-05')?.start).toBe('2027-11-05T14:00:00.000Z');
    expect(slots.find((s) => s.day === '2027-11-08')?.start).toBe('2027-11-08T15:00:00.000Z');
    expect(days(slots)).not.toContain('2027-11-07');
  });

  it('returns nothing for a non-positive meeting length', () => {
    expect(generateSlots(cfg, { now: NOW, minutes: 0 })).toEqual([]);
    expect(generateSlots(cfg, { now: NOW, minutes: -30 })).toEqual([]);
  });
});

describe('groupByDay', () => {
  it('groups consecutive slots by business day in order', () => {
    const groups = groupByDay(generateSlots({ ...cfg, horizonDays: 7 }, { now: NOW, minutes: 60 }));
    expect(groups.map((g) => g.day)).toEqual(['2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08']);
    expect(groups.every((g) => g.slots.length === 11 && g.slots.every((s) => s.day === g.day))).toBe(true);
    expect(groupByDay([])).toEqual([]);
  });
});

describe('formatSlotForVisitor', () => {
  const slot: Slot = { start: '2027-01-05T15:00:00.000Z', end: '2027-01-05T15:30:00.000Z', day: '2027-01-05' };
  const late: Slot = { start: '2027-01-05T20:30:00.000Z', end: '2027-01-05T21:00:00.000Z', day: '2027-01-05' };

  it('labels a slot for a visitor in Asia/Kolkata', () => {
    expect(formatSlotForVisitor(slot, 'Asia/Kolkata')).toEqual({
      time: '8:30 PM',
      day: 'Tue, Jan 5',
      zone: 'GMT+5:30',
      sameDayAsBusiness: true,
    });
    expect(formatSlotForVisitor(late, 'Asia/Kolkata')).toEqual({
      time: '2:00 AM',
      day: 'Wed, Jan 6',
      zone: 'GMT+5:30',
      sameDayAsBusiness: false,
    });
  });

  it('labels a slot for a visitor in America/Los_Angeles', () => {
    expect(formatSlotForVisitor(slot, 'America/Los_Angeles')).toEqual({
      time: '7:00 AM',
      day: 'Tue, Jan 5',
      zone: 'PST',
      sameDayAsBusiness: true,
    });
    expect(formatSlotForVisitor(late, 'America/Los_Angeles').time).toBe('12:30 PM');
  });

  it('flags a visitor whose calendar day differs from the business day', () => {
    expect(formatSlotForVisitor(slot, 'Pacific/Auckland')).toMatchObject({
      time: '4:00 AM',
      day: 'Wed, Jan 6',
      sameDayAsBusiness: false,
    });
    expect(formatSlotForVisitor(slot, NY)).toMatchObject({ time: '10:00 AM', zone: 'EST', sameDayAsBusiness: true });
  });
});

describe('with the site scheduling config', () => {
  const site = content.engine.scheduling;
  const now = new Date('2027-01-04T15:00:00Z');

  it('offers slots for every meeting type', () => {
    for (const type of site.meetingTypes) {
      expect(generateSlots(site, { now, minutes: type.minutes }).length, type.id).toBeGreaterThan(0);
    }
  });

  it('offers none on blackout dates, weekends or outside the working hours', () => {
    const slots = generateSlots(site, { now, minutes: 30 });
    const offered = new Set(days(slots));
    expect(offered.has('2027-01-18')).toBe(false);
    expect(offered.has('2027-01-19')).toBe(true);
    for (const date of site.blackout) expect(offered.has(date), date).toBe(false);
    for (const s of slots) {
      const { minute, weekday } = local(s.start, site.timezone);
      expect(site.weekdays).toContain(weekday);
      expect(minute).toBeGreaterThanOrEqual(site.startHour * 60);
      expect(local(s.end, site.timezone).minute).toBeLessThanOrEqual(site.endHour * 60);
    }
  });

  it('steps over the holiday blackout run', () => {
    const slots = generateSlots(site, { now: new Date('2026-12-23T15:00:00Z'), minutes: 30 });
    expect(slots[0].day).toBe('2026-12-28');
    expect(days(slots)).not.toContain('2026-12-31');
    expect(days(slots)).not.toContain('2027-01-01');
    expect(days(slots)).toContain('2027-01-04');
  });
});
