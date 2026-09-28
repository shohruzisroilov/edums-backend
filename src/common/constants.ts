/**
 * Security scheme name registered by DocumentBuilder.addBearerAuth() in
 * main.ts. @ApiBearerAuth() must be given the exact same name or Swagger UI's
 * "Authorize" button will not attach the token to the request.
 */
export const BEARER_AUTH_NAME = 'bearer';

/**
 * Uzbek phone format (+998 followed by 9 digits).
 */
export const PHONE_NUMBER_REGEX = /^\+998\d{9}$/;

/**
 * Valid Uzbek mobile phone numbers capable of receiving SMS messages:
 * Prefixes:
 * - 20 (OQ)
 * - 33 (Humans)
 * - 50, 55 (Ucell)
 * - 77 (Uzmobile)
 * - 88 (Mobiuz)
 * - 90, 91 (Beeline)
 * - 93, 94 (Ucell)
 * - 95 (Uzmobile)
 * - 97 (Mobiuz)
 * - 98 (Perfectum)
 * - 99 (Uzmobile)
 * - 000000000 (Internal test number +998000000000)
 */
export const UZBEK_MOBILE_PHONE_REGEX =
  /^\+998(000000000|(?:20|33|50|55|77|88|90|91|93|94|95|97|98|99)\d{7})$/;

export function isUzbekMobile(phone_number: string): boolean {
  return UZBEK_MOBILE_PHONE_REGEX.test(phone_number);
}

/** A calendar date as the API speaks it: YYYY-MM-DD, no time zone involved. */
export const DATE_REGEX = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** A time of day: HH:MM, 24-hour. */
export const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

/** A calendar month: YYYY-MM. */
export const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;
