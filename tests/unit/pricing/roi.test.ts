import { ROI_EXAMPLE, calcRoi, type RoiResult } from '../../../source/src/engine/pricing';

function numbersIn(value: unknown): number[] {
  if (typeof value === 'number') return [value];
  if (Array.isArray(value)) return value.flatMap(numbersIn);
  if (value && typeof value === 'object') return Object.values(value).flatMap(numbersIn);
  return [];
}
const allFinite = (r: RoiResult) => numbersIn(r).every(Number.isFinite);

describe('calcRoi worked example', () => {
  const r = calcRoi(ROI_EXAMPLE);

  it('matches the article: 40 runs of 20 minutes at $75 an hour', () => {
    expect(r.hoursPerYear).toBe(693);
    expect(r.yearlyCost).toBe(52000);
    expect(r.yearlySavings).toBe(52000);
    expect(r.netYearly).toBe(49000);
  });

  it('pays back in under six months', () => {
    expect(r.paybackMonths).toBe(5.4);
    expect(r.paybackMonths as number).toBeLessThan(6);
    expect(r.series[5].cumulative).toBeLessThan(0);
    expect(r.series[6].cumulative).toBeGreaterThan(0);
  });

  it('reports the horizon and a monthly series that starts at minus the build cost', () => {
    expect(r.horizon).toEqual({ months: 36, net: 125000, roiPct: 568 });
    expect(r.series).toHaveLength(37);
    expect(r.series[0]).toEqual({ month: 0, cumulative: -22000 });
    expect(r.series[12].cumulative).toBe(27000);
    expect(r.series.at(-1)).toEqual({ month: 36, cumulative: 125000 });
    expect(r.warnings).toEqual([]);
  });

  it('shows how payback moves when runs, minutes and hourly cost each change by a quarter', () => {
    expect(r.sensitivity).toEqual([
      { label: 'Runs per week -25%', paybackMonths: 7.3 },
      { label: 'Runs per week +25%', paybackMonths: 4.3 },
      { label: 'Minutes each -25%', paybackMonths: 7.3 },
      { label: 'Minutes each +25%', paybackMonths: 4.3 },
      { label: 'Hourly cost -25%', paybackMonths: 7.3 },
      { label: 'Hourly cost +25%', paybackMonths: 4.3 },
    ]);
  });
});

describe('calcRoi variations', () => {
  it('scales savings by the automation share', () => {
    const r = calcRoi({ ...ROI_EXAMPLE, automationShare: 0.5 });
    expect(r.yearlyCost).toBe(52000);
    expect(r.yearlySavings).toBe(26000);
    expect(r.netYearly).toBe(23000);
    expect(r.paybackMonths).toBe(11.5);
  });

  it('honours a custom horizon', () => {
    const r = calcRoi({ ...ROI_EXAMPLE, horizonMonths: 12 });
    expect(r.series).toHaveLength(13);
    expect(r.horizon).toEqual({ months: 12, net: 27000, roiPct: 123 });
  });

  it('returns null payback when upkeep eats the savings, in the headline and the sensitivity', () => {
    const r = calcRoi({ ...ROI_EXAMPLE, yearlyUpkeep: 52000 });
    expect(r.paybackMonths).toBeNull();
    expect(r.netYearly).toBe(0);
    expect(r.series.at(-1)?.cumulative).toBe(-22000);
    expect(r.horizon.net).toBe(-22000);
    expect(r.sensitivity.find((s) => s.label === 'Runs per week -25%')?.paybackMonths).toBeNull();
    expect(r.sensitivity.find((s) => s.label === 'Runs per week +25%')?.paybackMonths).not.toBeNull();
    expect(r.warnings.join(' ')).toMatch(/never pays back/);
    expect(allFinite(r)).toBe(true);
  });

  it('returns null payback when nothing is saved', () => {
    expect(calcRoi({ ...ROI_EXAMPLE, runsPerWeek: 0 }).paybackMonths).toBeNull();
    expect(calcRoi({ ...ROI_EXAMPLE, automationShare: 0 }).paybackMonths).toBeNull();
  });

  it('warns when payback falls beyond the horizon', () => {
    const r = calcRoi({ ...ROI_EXAMPLE, horizonMonths: 3 });
    expect(r.paybackMonths).toBe(5.4);
    expect(r.warnings.join(' ')).toMatch(/after the 3-month horizon/);
  });

  it('pays back immediately with no build cost', () => {
    const r = calcRoi({ ...ROI_EXAMPLE, buildCost: 0 });
    expect(r.paybackMonths).toBe(0);
    expect(r.horizon.roiPct).toBe(0);
    expect(allFinite(r)).toBe(true);
  });
});

describe('calcRoi guards', () => {
  it('defaults missing fields to zero, with full share and a 36-month horizon', () => {
    const r = calcRoi();
    expect(r.hoursPerYear).toBe(0);
    expect(r.horizon.months).toBe(36);
    expect(r.series).toHaveLength(37);
    expect(r.paybackMonths).toBe(0);
    expect(r.warnings).toHaveLength(1);
    expect(allFinite(r)).toBe(true);
  });

  it('never produces NaN or Infinity for zero, negative, non-finite or absurd inputs', () => {
    const inputs = [
      { runsPerWeek: 0, minutesEach: 0, hourlyCost: 0, buildCost: 0, yearlyUpkeep: 0, automationShare: 0, horizonMonths: 0 },
      { runsPerWeek: -5, minutesEach: -1, hourlyCost: -75, buildCost: -1, yearlyUpkeep: -3, automationShare: -1, horizonMonths: -9 },
      { runsPerWeek: NaN, minutesEach: Infinity, hourlyCost: -Infinity, buildCost: NaN, yearlyUpkeep: Infinity, automationShare: NaN, horizonMonths: NaN },
      { runsPerWeek: 1e12, minutesEach: 1e12, hourlyCost: 1e12, buildCost: 1e300, yearlyUpkeep: 1e300, automationShare: 9, horizonMonths: 1e9 },
      { runsPerWeek: 40, minutesEach: 20, hourlyCost: 75, buildCost: 0, yearlyUpkeep: 0 },
      { runsPerWeek: '40' as never, minutesEach: null as never },
    ];
    for (const input of inputs) {
      const r = calcRoi(input);
      expect(allFinite(r)).toBe(true);
      expect(r.series.length).toBeGreaterThanOrEqual(2);
      expect(r.sensitivity).toHaveLength(6);
    }
  });

  it('clamps negatives to zero and caps absurd values with a warning', () => {
    const negative = calcRoi({ ...ROI_EXAMPLE, runsPerWeek: -40 });
    expect(negative.hoursPerYear).toBe(0);
    expect(negative.warnings.join(' ')).toMatch(/Runs per week cannot be negative/);

    const huge = calcRoi({ ...ROI_EXAMPLE, runsPerWeek: 1e9 });
    expect(huge.hoursPerYear).toBe(Math.round((10_000 * 20 / 60) * 52));
    expect(huge.warnings.join(' ')).toMatch(/Runs per week is capped at 10,000/);

    expect(calcRoi({ ...ROI_EXAMPLE, automationShare: 4 }).yearlySavings).toBe(52000);
    expect(calcRoi({ ...ROI_EXAMPLE, horizonMonths: 5000 }).horizon.months).toBe(120);
    expect(calcRoi({ ...ROI_EXAMPLE, horizonMonths: 0 }).horizon.months).toBe(1);
  });

  it('warns when the task would take more than every hour of the week', () => {
    expect(calcRoi({ ...ROI_EXAMPLE, runsPerWeek: 1000, minutesEach: 60 }).warnings.join(' ')).toMatch(/168 hours/);
  });
});
