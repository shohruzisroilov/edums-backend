import { AsyncLocalStorage } from 'async_hooks';

export const timezoneStorage = new AsyncLocalStorage<string>();

/**
 * The zone "today", "this month" and reminder hours are counted in.
 * Defaults to Asia/Tashkent if not in a request context.
 */
export function businessTimeZone(): string {
  return timezoneStorage.getStore() ?? 'Asia/Tashkent';
}

/** YYYY-MM-DD of `at` in the business time zone. */
export function businessDate(at: Date = new Date()): string {
  const format = new Intl.DateTimeFormat('en-CA', {
    timeZone: businessTimeZone(),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return format.format(at);
}

/** YYYY-MM of `at` in the business time zone. */
export function businessMonth(at: Date = new Date()): string {
  return businessDate(at).slice(0, 7);
}

/** Hour (0–23) of `at` in the business time zone. */
export function businessHour(at: Date = new Date()): number {
  return Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: businessTimeZone(),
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

/** The month before YYYY-MM. */
export function previousMonth(month: string): string {
  const [year, index] = month.split('-').map(Number);

  return index === 1 ? `${year - 1}-12` : `${year}-${String(index - 1).padStart(2, '0')}`;
}

/** The last `count` months up to and including `month`, oldest first. */
export function lastMonths(count: number, month: string): string[] {
  const months = [month];

  while (months.length < count) {
    months.unshift(previousMonth(months[0]));
  }

  return months;
}

/** ISO weekday (1 = Monday … 7 = Sunday) of a YYYY-MM-DD date. */
export function isoWeekday(date: string): number {
  const [year, month, day] = date.split('-').map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();

  return weekday === 0 ? 7 : weekday;
}

/** YYYY-MM-DD `days` days after (or before, if negative) a YYYY-MM-DD date. */
export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day + days));

  return shifted.toISOString().slice(0, 10);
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
