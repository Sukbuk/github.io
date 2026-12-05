const EN_DASH = '\u2013';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const group = (n: number): string => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** One decimal place, dropping a trailing ".0". */
const trimmed = (n: number): string => String(Math.round(n * 10) / 10);

/** "$12,500", or "$12.5k" / "$1.2M" when compact. Whole dollars; non-finite input renders as an em dash. */
export function formatMoney(n: number, opts: { compact?: boolean } = {}): string {
  if (!Number.isFinite(n)) return '\u2014';
  const abs = Math.abs(n);
  const sign = Math.round(abs) === 0 || n >= 0 ? '' : '-';
  if (opts.compact && abs >= 1000) {
    const k = Math.round(abs / 100) / 10;
    if (k < 1000) return `${sign}$${trimmed(k)}k`;
    return `${sign}$${trimmed(abs / 1e6)}M`;
  }
  return `${sign}$${group(Math.round(abs))}`;
}

/** "$12,000 \u2013 $18,000", or a single figure when the ends match. */
export function formatRange(low: number, high: number, opts: { compact?: boolean } = {}): string {
  if (Math.round(low) === Math.round(high)) return formatMoney(low, opts);
  return `${formatMoney(low, opts)} ${EN_DASH} ${formatMoney(high, opts)}`;
}

const count = (n: number): string => String(Math.round(n * 100) / 100);

/** "5\u20137 weeks", "1 week", "1.5 weeks". */
export function formatWeeks({ min, max }: { min: number; max: number }): string {
  if (min === max) return `${count(min)} ${min === 1 ? 'week' : 'weeks'}`;
  return `${count(min)}${EN_DASH}${count(max)} weeks`;
}

/** "70\u201390 hours" for a range, "12 hours" for a single figure. */
export function formatHours(hours: number | { low: number; high: number }): string {
  const [low, high] = typeof hours === 'number' ? [hours, hours] : [hours.low, hours.high];
  if (Math.round(low) === Math.round(high)) {
    const n = Math.round(low);
    return `${group(n)} ${n === 1 ? 'hour' : 'hours'}`;
  }
  return `${group(Math.round(low))}${EN_DASH}${group(Math.round(high))} hours`;
}

/** "Jan 11, 2027" from "2027-01-11". No locale or time zone involved. */
export function formatDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  const month = MONTHS[Number(m[2]) - 1];
  return month ? `${month} ${Number(m[3])}, ${m[1]}` : iso;
}
