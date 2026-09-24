import { SignOptions } from 'jsonwebtoken';

const DEV_JWT_SECRET = 'dev_jwt_secret_key_12345';

export const getNodeEnv = (): string => process.env.NODE_ENV || 'development';

export const isProduction = (): boolean => getNodeEnv() === 'production';

/**
 * Single source of truth for the JWT signing key.
 * Refuses to fall back to the well-known development secret in production.
 */
export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    if (isProduction()) {
      throw new Error('JWT_SECRET must be set when NODE_ENV=production');
    }
    return DEV_JWT_SECRET;
  }

  if (isProduction() && secret === DEV_JWT_SECRET) {
    throw new Error('JWT_SECRET must not be the development default in production');
  }

  return secret;
}

export function getJwtExpiresIn(): SignOptions['expiresIn'] {
  const raw = process.env.JWT_EXPIRE || '7d';
  // `expiresIn` is typed as `number | StringValue`; a plain string does not
  // satisfy that template literal type, so validate then narrow.
  const numeric = Number(raw);
  return Number.isFinite(numeric) && raw.trim() !== ''
    ? numeric
    : (raw as SignOptions['expiresIn']);
}

/** Length of the free trial every new education starts with. */
export function getTrialDays(): number {
  const days = Number(process.env.TRIAL_DAYS || 7);
  return Number.isFinite(days) && days > 0 ? days : 7;
}

/**
 * Shown on the billing page next to a pending payment request: where to send
 * the money until Click/Payme are integrated.
 */
export function getPaymentInstructions(): string {
  return process.env.PAYMENT_INSTRUCTIONS || '';
}

export type SmsDriver = 'eskiz' | 'console';

/**
 * `console` prints codes to the server log instead of sending them — for
 * local development without an Eskiz account. Refused in production, where
 * it would let anyone register with any number.
 */
export function getSmsDriver(): SmsDriver {
  const driver = (process.env.SMS_DRIVER || 'console') as SmsDriver;

  if (driver !== 'eskiz' && driver !== 'console') {
    throw new Error(`Unknown SMS_DRIVER: ${driver}`);
  }
  if (driver === 'console' && isProduction()) {
    throw new Error('SMS_DRIVER=console is not allowed when NODE_ENV=production');
  }

  return driver;
}
