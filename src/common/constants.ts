/**
 * Security scheme name registered by DocumentBuilder.addBearerAuth() in
 * main.ts. @ApiBearerAuth() must be given the exact same name or Swagger UI's
 * "Authorize" button will not attach the token to the request.
 */
export const BEARER_AUTH_NAME = 'bearer';

/**
 * Uzbek mobile format. Lives here rather than in a feature DTO because every
 * module that stores a phone number validates against it.
 */
export const PHONE_NUMBER_REGEX = /^\+998\d{9}$/;

/** A calendar date as the API speaks it: YYYY-MM-DD, no time zone involved. */
export const DATE_REGEX = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** A time of day: HH:MM, 24-hour. */
export const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

/** A calendar month: YYYY-MM. */
export const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;
