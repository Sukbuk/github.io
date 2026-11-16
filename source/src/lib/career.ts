import experience from '../data/experience.json';

/** Derived from experience.json so the figure cannot drift from, or exceed, what the data supports. */
const careerStart = experience.map((e) => e.startDate).sort()[0];
export const YEARS = Math.floor((Date.now() - new Date(`${careerStart}-01`).getTime()) / (365.25 * 24 * 3600 * 1000));

const MONTH = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
/** "2022-05" -> "May 2022". */
export const formatMonth = (ym: string) => MONTH.format(new Date(`${ym}-01T00:00:00Z`));
