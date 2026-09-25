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
