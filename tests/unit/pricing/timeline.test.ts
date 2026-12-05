import { content } from '../../../source/src/content';
import { addDays, addWeeks, buildTimeline, startDate, toIsoDate } from '../../../source/src/engine/pricing';
import type { Process } from '../../../source/src/content/schema';

const day = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay();
const MONDAY = 1;

describe('addWeeks and addDays', () => {
  it('moves whole and fractional weeks in UTC date math', () => {
    expect(addWeeks('2027-01-11', 1)).toBe('2027-01-18');
    expect(addWeeks('2027-01-11', 6.25)).toBe('2027-02-24');
    expect(addWeeks('2027-12-27', 1)).toBe('2028-01-03');
    expect(addWeeks('2028-02-22', 1)).toBe('2028-02-29');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addWeeks('2027-01-11', 0)).toBe('2027-01-11');
  });

  it('rounds partial days to the nearest day', () => {
    expect(addWeeks('2027-01-11', 0.5)).toBe('2027-01-15');
    expect(addWeeks('2027-01-11', 0.25)).toBe('2027-01-13');
  });

  it('rejects malformed and impossible dates', () => {
    expect(() => addWeeks('soon', 1)).toThrow(RangeError);
    expect(() => addWeeks('2027-02-31', 1)).toThrow(RangeError);
    expect(() => addWeeks('2027-1-1', 1)).toThrow(RangeError);
  });

  it('formats an instant as its UTC date', () => {
    expect(toIsoDate(new Date('2026-12-01T04:00:00Z'))).toBe('2026-12-01');
  });
});

describe('startDate', () => {
  it('uses nextStart when it is later than a week from now', () => {
    expect(startDate('2027-01-11', new Date('2026-11-30T12:00:00Z'))).toBe('2027-01-11');
  });

  it('uses a week from now, moved to Monday, when that is later than nextStart', () => {
    expect(startDate('2027-01-11', new Date('2027-01-08T12:00:00Z'))).toBe('2027-01-18');
    expect(startDate('2026-01-01', new Date('2026-12-02T12:00:00Z'))).toBe('2026-12-14');
  });

  it('keeps a Monday and moves any other day forward to the next one', () => {
    expect(startDate('2026-01-01', new Date('2026-11-30T12:00:00Z'))).toBe('2026-12-07');
    expect(startDate('2027-01-13', new Date('2026-11-01T12:00:00Z'))).toBe('2027-01-18');
    expect(startDate('2027-01-17', new Date('2026-11-01T12:00:00Z'))).toBe('2027-01-18');
  });

  it('ignores a malformed nextStart', () => {
    expect(startDate('soon', new Date('2026-11-30T12:00:00Z'))).toBe('2026-12-07');
  });

  it('always lands on a Monday at least a week out', () => {
    for (let i = 0; i < 60; i++) {
      const now = new Date(Date.UTC(2026, 10, 1 + i, 9));
      const start = startDate('2026-01-01', now);
      expect(day(start)).toBe(MONDAY);
      expect(start >= addDays(toIsoDate(now), 7)).toBe(true);
      expect(start <= addDays(toIsoDate(now), 13)).toBe(true);
    }
  });
});

describe('buildTimeline', () => {
  const phases = content.process.phases;

  it('is contiguous and ends at the midpoint of the weeks', () => {
    const t = buildTimeline(content.process, { min: 5.5, max: 7 }, '2027-01-11');
    expect(t.map((p) => p.id)).toEqual(phases.map((p) => p.id));
    expect(t[0].startWeek).toBe(0);
    expect(t[0].startDate).toBe('2027-01-11');
    for (let i = 1; i < t.length; i++) {
      expect(t[i].startWeek).toBe(t[i - 1].endWeek);
      expect(t[i].startDate).toBe(t[i - 1].endDate);
    }
    expect(t.at(-1)?.endWeek).toBe(6.25);
    expect(t.at(-1)?.endDate).toBe(addWeeks('2027-01-11', 6.25));
  });

  it('splits the weeks in proportion to the phase weights', () => {
    const t = buildTimeline(content.process, { min: 10, max: 10 }, '2027-01-11');
    t.forEach((p, i) => expect(p.endWeek - p.startWeek).toBeCloseTo(phases[i].weight * 10, 1));
  });

  it('works from fixed fixtures and normalises weights that do not sum to one', () => {
    const process = {
      phases: [
        { ...phases[0], id: 'a', label: 'A', weight: 1 },
        { ...phases[0], id: 'b', label: 'B', weight: 3 },
      ],
    } as Process;
    expect(buildTimeline(process, { min: 4, max: 4 }, '2027-01-11')).toEqual([
      { id: 'a', label: 'A', startWeek: 0, endWeek: 1, startDate: '2027-01-11', endDate: '2027-01-18' },
      { id: 'b', label: 'B', startWeek: 1, endWeek: 4, startDate: '2027-01-18', endDate: '2027-02-08' },
    ]);
    const heavy = { phases: process.phases.map((p) => ({ ...p, weight: p.weight * 2 })) } as Process;
    expect(buildTimeline(heavy, { min: 4, max: 4 }, '2027-01-11')).toEqual(buildTimeline(process, { min: 4, max: 4 }, '2027-01-11'));
  });

  it('accepts a Date start and survives degenerate input', () => {
    const t = buildTimeline(content.process, { min: 2, max: 2 }, new Date('2027-01-11T15:00:00Z'));
    expect(t[0].startDate).toBe('2027-01-11');
    expect(buildTimeline({ phases: [] } as unknown as Process, { min: 2, max: 2 }, '2027-01-11')).toEqual([]);
    const flat = buildTimeline(content.process, { min: NaN, max: -4 }, '2027-01-11');
    expect(flat.every((p) => p.startWeek === 0 && p.endWeek === 0)).toBe(true);
    const zeroWeights = { phases: phases.map((p) => ({ ...p, weight: 0 })) } as Process;
    expect(buildTimeline(zeroWeights, { min: 5, max: 5 }, '2027-01-11').at(-1)?.endWeek).toBe(5);
  });
});
