/** class-transformer callbacks shared by the DTOs, used as @Transform(trim). */

type TransformArgs = { value: unknown };

export const trim = ({ value }: TransformArgs) =>
  typeof value === 'string' ? value.trim() : value;

/**
 * For optional text columns: a form that clears a field sends "", which is
 * stored as NULL rather than as an empty string next to real NULLs.
 */
export const trimToNull = ({ value }: TransformArgs) => {
  if (typeof value !== 'string') {
    return value;
  }

  const trimmed = value.trim();

  return trimmed === '' ? null : trimmed;
};
