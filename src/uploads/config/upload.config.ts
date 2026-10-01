import { randomBytes } from 'crypto';
import { promises as fs } from 'fs';
import * as path from 'path';

/** Public URL prefix the files are served under (see useStaticAssets in main.ts). */
export const UPLOAD_URL_PREFIX = '/uploads';

/**
 * Only pictures are uploaded today: user avatars and education logos. The
 * stored file's extension comes from here, never from the uploaded name: a
 * "photo" called page.html would otherwise be served back as a web page.
 */
const EXTENSION_BY_MIME_TYPE: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

export const ALLOWED_MIME_TYPES = Object.keys(EXTENSION_BY_MIME_TYPE);

/**
 * Incoming files land here first so their content can be hashed before the
 * final location is known. It sits inside the upload root so the move is a
 * same-filesystem rename, and the leading dot keeps it out of static serving
 * (dotfiles: 'deny').
 */
const TEMP_DIR_NAME = '.tmp';

/** Absolute path of the folder every stored file lives under. */
export function getUploadRoot(): string {
  return path.resolve(process.cwd(), process.env.UPLOAD_DIR || 'uploads');
}

export function getMaxUploadBytes(): number {
  return Number(process.env.MAX_UPLOAD_SIZE_MB || 10) * 1024 * 1024;
}

export function getTempDir(): string {
  return path.join(getUploadRoot(), TEMP_DIR_NAME);
}

export function buildTempFilename(): string {
  return randomBytes(16).toString('hex');
}

/**
 * Builds a two-level storage path from the content hash, e.g.
 *   /a1/b2/a1b2c3...ff.png
 * Deriving the path from the hash is what makes deduplication possible: the
 * same bytes always produce the same location. Nesting keeps any single
 * directory small — a folder with 100k entries is slow on most file systems.
 */
export function buildStoredPath(hash: string, mime_type: string): string {
  const extension = EXTENSION_BY_MIME_TYPE[mime_type] ?? '';

  return `/${hash.slice(0, 2)}/${hash.slice(2, 4)}/${hash}${extension}`;
}

export function toAbsolutePath(stored_path: string): string {
  return path.join(getUploadRoot(), stored_path);
}

export function toPublicUrl(stored_path: string): string {
  return `${UPLOAD_URL_PREFIX}${stored_path}`;
}

export async function ensureDirectory(directory: string): Promise<void> {
  await fs.mkdir(directory, { recursive: true });
}
