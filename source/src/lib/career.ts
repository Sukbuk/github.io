const MONTH = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });

/** "2022-05" -> "May 2022". Years of experience is derived in the content layer. */
export const formatMonth = (ym: string) => MONTH.format(new Date(`${ym}-01T00:00:00Z`));
