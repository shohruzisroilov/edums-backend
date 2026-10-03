import type { PermissionKey } from '../../permissions/permissions.catalog';
import type { SubscriptionStatusDto } from '../../subscriptions/dtos/subscription.dto';

export type TokenType = 'super_admin' | 'user';

/**
 * What the JWT carries. Roles and permissions are deliberately absent: they
 * are read from the database on every request (AccessService), so taking a
 * permission away works immediately instead of when the token expires.
 */
export interface AuthTokenPayload {
  id: string;
  phone_number: string;
  type: TokenType;
  /** The tenant. Set for every user token; absent for super admins. */
  education_id?: string;
  /** Issue time in seconds, added by jsonwebtoken when signing. */
  iat?: number;
}

/**
 * A user's effective reach, resolved fresh for the request by PermissionsGuard
 * and read in handlers through @CurrentAccess().
 */
export interface ActorAccess {
  user_id: string;
  education_id: string;
  /** Holds the system Owner role, and with it every permission. */
  is_owner: boolean;
  permissions: ReadonlySet<PermissionKey>;
  subscription: SubscriptionStatusDto;
  education_timezone: string;
}
