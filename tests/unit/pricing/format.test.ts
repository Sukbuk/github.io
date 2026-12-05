import {
  formatDate, formatHours, formatMoney, formatRange, formatWeeks,
} from '../../../source/src/engine/pricing';

describe('formatMoney', () => {
  it('groups thousands and rounds to whole dollars', () => {
    expect(formatMoney(12500)).toBe('$12,500');
    expect(formatMoney(0)).toBe('$0');
    expect(formatMoney(999)).toBe('$999');
    expect(formatMoney(1234567)).toBe('$1,234,567');
    expect(formatMoney(12.4)).toBe('$12');
    expect(formatMoney(-5000)).toBe('-$5,000');
    expect(formatMoney(-0.2)).toBe('$0');
  });

  it('abbreviates when compact', () => {
    expect(formatMoney(12500, { compact: true })).toBe('$12.5k');
    expect(formatMoney(15000, { compact: true })).toBe('$15k');
    expect(formatMoney(999, { compact: true })).toBe('$999');
    expect(formatMoney(1000, { compact: true })).toBe('$1k');
    expect(formatMoney(999999, { compact: true })).toBe('$1M');
    expect(formatMoney(2400000, { compact: true })).toBe('$2.4M');
    expect(formatMoney(-12500, { compact: true })).toBe('-$12.5k');
  });

  it('shows a dash for a value that is not a number', () => {
    expect(formatMoney(NaN)).toBe('\u2014');
    expect(formatMoney(Infinity)).toBe('\u2014');
  });
});

describe('formatRange', () => {
  it('joins the ends with an en dash and collapses equal ends', () => {
    expect(formatRange(12000, 18000)).toBe('$12,000 \u2013 $18,000');
    expect(formatRange(12000, 18000, { compact: true })).toBe('$12k \u2013 $18k');
    expect(formatRange(5000, 5000)).toBe('$5,000');
  });
});

describe('formatWeeks', () => {
  it('handles ranges, single values and the singular', () => {
    expect(formatWeeks({ min: 5, max: 7 })).toBe('5\u20137 weeks');
    expect(formatWeeks({ min: 1, max: 2 })).toBe('1\u20132 weeks');
    expect(formatWeeks({ min: 1, max: 1 })).toBe('1 week');
    expect(formatWeeks({ min: 2, max: 2 })).toBe('2 weeks');
    expect(formatWeeks({ min: 5.5, max: 6.5 })).toBe('5.5\u20136.5 weeks');
    expect(formatWeeks({ min: 0.5, max: 0.5 })).toBe('0.5 weeks');
  });
});

describe('formatHours', () => {
  it('formats a single figure or a range', () => {
    expect(formatHours(12)).toBe('12 hours');
    expect(formatHours(1)).toBe('1 hour');
    expect(formatHours({ low: 79, high: 93 })).toBe('79\u201393 hours');
    expect(formatHours({ low: 1200, high: 1500 })).toBe('1,200\u20131,500 hours');
    expect(formatHours({ low: 24, high: 24 })).toBe('24 hours');
  });
});

describe('formatDate', () => {
  it('names the month without involving a locale or time zone', () => {
    expect(formatDate('2027-01-11')).toBe('Jan 11, 2027');
    expect(formatDate('2026-12-30')).toBe('Dec 30, 2026');
    expect(formatDate('not a date')).toBe('not a date');
  });
});
