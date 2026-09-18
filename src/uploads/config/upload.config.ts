import * as path from 'path';

/** Absolute path of the folder every stored file lives under. */
export function getUploadRoot(): string {
  return path.resolve(process.cwd(), process.env.UPLOAD_DIR || 'uploads');
}

export function getMaxUploadBytes(): number {
  return Number(process.env.MAX_UPLOAD_SIZE_MB || 10) * 1024 * 1024;
}

/** Public URL prefix the files are served under (see useStaticAssets in main.ts). */
export const UPLOAD_URL_PREFIX = '/uploads';

/**
 * Incoming files land here first so their content can be hashed before the
 * final location is known. It sits inside the upload root so the move is a
 * same-filesystem rename, and the leading dot keeps it out of static serving
 * (dotfiles: 'deny').
 */
export const TEMP_DIR_NAME = '.tmp';

export const HASH_ALGORITHM = 'sha256';

/** Characters per directory level, taken from the front of the hash. */
export const UPLOAD_SEGMENT_LENGTH = 2;

/** How many nested directory levels a stored path has. */
export const UPLOAD_PATH_DEPTH = 2;

/** sha256 hex length — the stored file name. */
const HASH_HEX_LENGTH = 64;

export const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/svg+xml',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'text/csv',
  'text/markdown',
  'application/zip',
];

/**
 * Matches the stored path format: /<2 hex>/<2 hex>/<64 hex><ext>
 * The directory segments are the first bytes of the hash, so identical
 * content always resolves to the same location. Anything that does not match
 * is rejected before it can reach the file system, which is what keeps `../`
 * out of delete and lookup requests.
 */
export const STORED_PATH_REGEX = new RegExp(
  // String.raw so the escaped dot stays an escaped dot instead of collapsing
  // to "any character".
  String.raw`^(?:/[0-9a-f]{${UPLOAD_SEGMENT_LENGTH}}){${UPLOAD_PATH_DEPTH}}/[0-9a-f]{${HASH_HEX_LENGTH}}(?:\.[A-Za-z0-9]{1,12})?$`,
);
