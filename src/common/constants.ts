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
