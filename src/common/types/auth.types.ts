import { UserRole } from '../enums/user_role.enum';

export type TokenType = 'super_admin' | 'user';

export interface AuthTokenPayload {
  id: string;
  phone_number: string;
  type: TokenType;
  /** Absent for super admins, who are not bound to a single organisation. */
  role?: UserRole;
  /** The tenant. Set for every staff token; absent for super admins. */
  education_id?: string;
}

export interface RequestWithUser {
  user: AuthTokenPayload;
}

/**
 * How wide an actor's reach is, resolved from the database rather than from
 * the token so that a revoked branch applies on the next request.
 *
 * `all` is the super admin, `education` is an owner across every branch their
 * organisation has, `branches` is a branch role limited to the ones it is
 * assigned to.
 */
export type ActorScope =
  | { kind: 'all' }
  | { kind: 'education'; education_id: string }
  | { kind: 'branches'; education_id: string; center_ids: string[] };
