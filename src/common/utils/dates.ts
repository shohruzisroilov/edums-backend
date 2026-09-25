/**
 * The zone "today", "this month" and reminder hours are counted in. The
 * server itself may run in UTC; the business does not.
 */
export const BUSINESS_TIME_ZONE = 'Asia/Tashkent';

const DATE_FORMAT = new Intl.DateTimeFormat('en-CA', {
  timeZone: BUSINESS_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** YYYY-MM-DD of `at` in the business time zone. */
export function businessDate(at: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return DATE_FORMAT.format(at);
}

/** YYYY-MM of `at` in the business time zone. */
export function businessMonth(at: Date = new Date()): string {
  return businessDate(at).slice(0, 7);
}

/** Hour (0–23) of `at` in the business time zone. */
export function businessHour(at: Date = new Date()): number {
  return Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: BUSINESS_TIME_ZONE,
      hour: '2-digit',
      hourCycle: 'h23',
    }).format(at),
  );
}

/** The month after YYYY-MM. */
export function nextMonth(month: string): string {
  const [year, index] = month.split('-').map(Number);

  return index === 12 ? `${year + 1}-01` : `${year}-${String(index + 1).padStart(2, '0')}`;
}

/** YYYY-MM-DD of the first day of YYYY-MM. */
export function monthStart(month: string): string {
  return `${month}-01`;
}

/** YYYY-MM-DD of the last day of YYYY-MM. */
export function monthEnd(month: string): string {
  const [year, index] = month.split('-').map(Number);
  // Day 0 of the next month is the last day of this one (UTC, so no zone shift).
  const last = new Date(Date.UTC(year, index, 0)).getUTCDate();

  return `${month}-${String(last).padStart(2, '0')}`;
}

/**
 * Months YYYY-MM from `from` to `to` inclusive (both YYYY-MM). Empty when
 * `from` is after `to`.
 */
export function monthsBetween(from: string, to: string): string[] {
  const months: string[] = [];

  for (let month = from; month <= to; month = nextMonth(month)) {
    months.push(month);
  }

  return months;
}
