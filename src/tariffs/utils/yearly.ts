/** A yearly purchase gives a full year of access, whatever the tariff's own period. */
export const YEAR_DAYS = 365;

/** The two ways a tariff is bought. */
export enum BillingPeriod {
  MONTH = 'month',
  YEAR = 'year',
}

/**
 * What a year costs: twelve months of the tariff's price — scaled from its own
 * period, usually 30 days — less the yearly discount, rounded to whole
 * thousands of so'm. null when the tariff is not sold by the year.
 */
export function yearlyPrice(tariff: {
  price: number;
  duration_days: number;
  yearly_discount_percent: number | null;
}): number | null {
  if (tariff.yearly_discount_percent === null) {
    return null;
  }

  const twelve_months = (tariff.price * 30 * 12) / tariff.duration_days;
  const price = (twelve_months * (100 - tariff.yearly_discount_percent)) / 100;

  return price >= 1000 ? Math.round(price / 1000) * 1000 : Math.round(price);
}
