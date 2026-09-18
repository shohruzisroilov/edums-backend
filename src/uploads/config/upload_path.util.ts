import { createHash, randomBytes } from 'crypto';
import { createReadStream, promises as fs } from 'fs';
import * as path from 'path';
import {
  HASH_ALGORITHM,
  STORED_PATH_REGEX,
  TEMP_DIR_NAME,
  UPLOAD_PATH_DEPTH,
  UPLOAD_SEGMENT_LENGTH,
  UPLOAD_URL_PREFIX,
  getUploadRoot,
} from './upload.config';

export class InvalidStoredPathError extends Error {
  constructor(stored_path: string) {
    super(`Invalid file path: ${stored_path}`);
  }
}

/** Streams the file so a 10 MB upload is never held in memory just to hash it. */
export function computeFileHash(absolute_path: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = createHash(HASH_ALGORITHM);
    const stream = createReadStream(absolute_path);

    stream.on('error', reject);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
  });
}

export function normaliseExtension(original_name: string): string {
  return path
    .extname(original_name)
    .toLowerCase()
    .replace(/[^.a-z0-9]/g, '');
}

/**
 * Builds a two-level storage path from the content hash, e.g.
 *   /a1/b2/a1b2c3...ff.png
 * Deriving the path from the hash is what makes deduplication possible: the
 * same bytes always produce the same location, so a repeat upload is a lookup
 * rather than a second copy. Nesting keeps any single directory small — a
 * folder with 100k entries is painfully slow on most file systems.
 */
export function buildStoredPath(hash: string, extension: string): string {
  const segments = Array.from({ length: UPLOAD_PATH_DEPTH }, (_, level) =>
    hash.slice(level * UPLOAD_SEGMENT_LENGTH, (level + 1) * UPLOAD_SEGMENT_LENGTH),
  );

  return `/${segments.join('/')}/${hash}${extension}`;
}

/** Absolute location on disk for a stored path, with traversal rejected. */
export function resolveAbsolutePath(stored_path: string): string {
  if (!STORED_PATH_REGEX.test(stored_path)) {
    throw new InvalidStoredPathError(stored_path);
  }

  const root = getUploadRoot();
  const absolute = path.resolve(root, `.${stored_path}`);

  // Defence in depth: the regex already forbids `..`, but a path that escapes
  // the root must never be touched even if the regex is later loosened.
  if (!absolute.startsWith(root + path.sep)) {
    throw new InvalidStoredPathError(stored_path);
  }

  return absolute;
}

export function toPublicUrl(stored_path: string): string {
  return `${UPLOAD_URL_PREFIX}${stored_path}`;
}

export function getTempDir(): string {
  return path.join(getUploadRoot(), TEMP_DIR_NAME);
}

export function buildTempFilename(): string {
  return randomBytes(16).toString('hex');
}

export async function ensureDirectory(directory: string): Promise<void> {
  await fs.mkdir(directory, { recursive: true });
}
