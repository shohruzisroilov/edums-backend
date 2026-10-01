/**
 * Whether a token was issued before the account's password last changed —
 * such a token belongs to a session the password change was meant to end.
 *
 * `iat` has second precision, so a token issued in the same second as the
 * change counts as the new one: that is the token handed out right after it.
 * A payload without `iat` is one being built for a new token, never an old one.
 */
export function issuedBeforePasswordChange(
  iat: number | undefined,
  password_changed_at: Date | null,
): boolean {
  return (
    iat !== undefined &&
    password_changed_at !== null &&
    iat < Math.floor(password_changed_at.getTime() / 1000)
  );
}
