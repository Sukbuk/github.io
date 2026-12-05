export interface RoiInput {
  runsPerWeek: number;
  minutesEach: number;
  /** Loaded hourly cost of the people doing the task. */
  hourlyCost: number;
  buildCost: number;
  yearlyUpkeep: number;
  /** Fraction of the task the automation removes, 0 to 1. */
  automationShare: number;
  horizonMonths: number;
}

export interface RoiResult {
  hoursPerYear: number;
  /** What the task costs today, per year. */
  yearlyCost: number;
  /** Yearly cost times the automated share, before upkeep. */
  yearlySavings: number;
  netYearly: number;
  /** Months until cumulative net turns positive; null if it never does. */
  paybackMonths: number | null;
  horizon: { months: number; net: number; roiPct: number };
  /** Cumulative net per month, from month 0 (the build cost) to the horizon. */
  series: { month: number; cumulative: number }[];
  /** Payback with runs, minutes and hourly cost each moved 25% down and up. */
  sensitivity: { label: string; paybackMonths: number | null }[];
  warnings: string[];
}

/** The article's worked example, for seeding a calculator form. */
export const ROI_EXAMPLE: RoiInput = {
  runsPerWeek: 40,
  minutesEach: 20,
  hourlyCost: 75,
  buildCost: 22000,
  yearlyUpkeep: 3000,
  automationShare: 1,
  horizonMonths: 36,
};

const WEEKS_PER_YEAR = 52;
const MINUTES_PER_WEEK = 7 * 24 * 60;
const SWING = 0.25;

const LIMITS = {
  runsPerWeek: { max: 10_000, label: 'Runs per week' },
  minutesEach: { max: 24 * 60, label: 'Minutes each' },
  hourlyCost: { max: 10_000, label: 'Hourly cost' },
  buildCost: { max: 1_000_000_000, label: 'Build cost' },
  yearlyUpkeep: { max: 1_000_000_000, label: 'Yearly upkeep' },
} as const;

const MAX_HORIZON = 120;
const DEFAULT_HORIZON = 36;

const oneDecimal = (n: number): number => Math.round(n * 10) / 10;

interface Core {
  hoursPerYearRaw: number;
  yearlyCostRaw: number;
  yearlySavingsRaw: number;
  netYearlyRaw: number;
  paybackMonths: number | null;
}

function compute(i: RoiInput): Core {
  const hoursPerYearRaw = ((i.runsPerWeek * i.minutesEach) / 60) * WEEKS_PER_YEAR;
  const yearlyCostRaw = hoursPerYearRaw * i.hourlyCost;
  const yearlySavingsRaw = yearlyCostRaw * i.automationShare;
  const netYearlyRaw = yearlySavingsRaw - i.yearlyUpkeep;

  let paybackMonths: number | null = null;
  if (i.buildCost <= 0) paybackMonths = netYearlyRaw >= 0 ? 0 : null;
  else if (netYearlyRaw > 0) paybackMonths = oneDecimal(i.buildCost / (netYearlyRaw / 12));
  return { hoursPerYearRaw, yearlyCostRaw, yearlySavingsRaw, netYearlyRaw, paybackMonths };
}

/**
 * Back-of-envelope automation ROI. Missing fields count as zero (share defaults to 1, horizon to 36
 * months), negatives become zero, and absurd values are capped, each with a warning, so no input can
 * produce NaN or Infinity. Upkeep is charged against savings every year; the build cost is paid at month 0.
 */
export function calcRoi(input: Partial<RoiInput> = {}): RoiResult {
  const warnings: string[] = [];
  const clampField = (key: keyof typeof LIMITS): number => {
    const raw = input[key];
    const { max, label } = LIMITS[key];
    if (typeof raw !== 'number' || !Number.isFinite(raw)) return 0;
    if (raw < 0) {
      warnings.push(`${label} cannot be negative; using 0.`);
      return 0;
    }
    if (raw > max) {
      warnings.push(`${label} is capped at ${max.toLocaleString('en-US')}.`);
      return max;
    }
    return raw;
  };

  const share =
    typeof input.automationShare === 'number' && Number.isFinite(input.automationShare)
      ? Math.min(1, Math.max(0, input.automationShare))
      : 1;
  const months =
    typeof input.horizonMonths === 'number' && Number.isFinite(input.horizonMonths)
      ? Math.min(MAX_HORIZON, Math.max(1, Math.round(input.horizonMonths)))
      : DEFAULT_HORIZON;

  const clamped: RoiInput = {
    runsPerWeek: clampField('runsPerWeek'),
    minutesEach: clampField('minutesEach'),
    hourlyCost: clampField('hourlyCost'),
    buildCost: clampField('buildCost'),
    yearlyUpkeep: clampField('yearlyUpkeep'),
    automationShare: share,
    horizonMonths: months,
  };

  const core = compute(clamped);
  const { buildCost } = clamped;

  if (clamped.runsPerWeek * clamped.minutesEach > MINUTES_PER_WEEK) {
    warnings.push('The task takes more than 168 hours a week; check the runs and minutes.');
  }
  if (core.yearlyCostRaw === 0) {
    warnings.push('Enter how often the task runs, how long it takes and what the time costs.');
  } else if (core.paybackMonths === null) {
    warnings.push('Savings do not cover upkeep, so the automation never pays back.');
  } else if (core.paybackMonths > months) {
    warnings.push(`It pays back after the ${months}-month horizon.`);
  }
  if (buildCost === 0 && core.yearlyCostRaw > 0) {
    warnings.push('With no build cost the ROI percentage is not meaningful.');
  }

  const series = Array.from({ length: months + 1 }, (_, month) => ({
    month,
    cumulative: Math.round((core.netYearlyRaw * month) / 12 - buildCost),
  }));
  const horizonNet = Math.round((core.netYearlyRaw * months) / 12 - buildCost);

  const variants: [string, Partial<RoiInput>][] = [];
  for (const key of ['runsPerWeek', 'minutesEach', 'hourlyCost'] as const) {
    for (const sign of [-1, 1]) {
      const value = Math.min(LIMITS[key].max, clamped[key] * (1 + sign * SWING));
      variants.push([`${LIMITS[key].label} ${sign < 0 ? '-' : '+'}${SWING * 100}%`, { [key]: value }]);
    }
  }

  return {
    hoursPerYear: Math.round(core.hoursPerYearRaw),
    yearlyCost: Math.round(core.yearlyCostRaw),
    yearlySavings: Math.round(core.yearlySavingsRaw),
    netYearly: Math.round(core.netYearlyRaw),
    paybackMonths: core.paybackMonths,
    horizon: {
      months,
      net: horizonNet,
      roiPct: buildCost > 0 ? Math.round((horizonNet / buildCost) * 100) : 0,
    },
    series,
    sensitivity: variants.map(([label, change]) => ({
      label,
      paybackMonths: compute({ ...clamped, ...change }).paybackMonths,
    })),
    warnings,
  };
}
