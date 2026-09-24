import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';
import { getJwtSecret } from '../../config/env.config';

const ALGORITHM = 'aes-256-gcm';
const VERSION = 'v1';

/**
 * SETTINGS_SECRET when set, otherwise the JWT secret — so a working install
 * needs no new variable. Changing either one makes stored secrets unreadable,
 * and they have to be entered again in the super admin panel.
 */
function key(): Buffer {
  const secret = process.env.SETTINGS_SECRET || getJwtSecret();
  return createHash('sha256').update(`edums:settings:${secret}`).digest();
}

/** Encrypts a secret for storage: `v1:<iv>:<tag>:<ciphertext>`, base64 parts. */
export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, key(), iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);

  return [VERSION, iv, cipher.getAuthTag(), encrypted]
    .map((part) => (typeof part === 'string' ? part : part.toString('base64')))
    .join(':');
}

export function decryptSecret(stored: string): string {
  const [version, iv, tag, encrypted] = stored.split(':');

  if (version !== VERSION || !iv || !tag || !encrypted) {
    throw new Error('Stored secret has an unknown format');
  }

  try {
    const decipher = createDecipheriv(ALGORITHM, key(), Buffer.from(iv, 'base64'));
    decipher.setAuthTag(Buffer.from(tag, 'base64'));

    return Buffer.concat([
      decipher.update(Buffer.from(encrypted, 'base64')),
      decipher.final(),
    ]).toString('utf8');
  } catch {
    throw new Error(
      'Stored secret cannot be decrypted — SETTINGS_SECRET/JWT_SECRET changed? Enter it again.',
    );
  }
}
