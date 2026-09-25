import { QueryFailedError } from 'typeorm';

/**
 * PostgreSQL's foreign_key_violation. Deleting a row that other rows still
 * point to (ON DELETE RESTRICT) ends up here — the database is the one place
 * that sees every reference, including ones added by later modules.
 */
export function isForeignKeyViolation(error: unknown): boolean {
  return (
    error instanceof QueryFailedError &&
    (error as QueryFailedError & { code?: string }).code === '23503'
  );
}
