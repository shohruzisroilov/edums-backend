import { SetMetadata } from '@nestjs/common';
import { PermissionKey } from '../../permissions/permissions.catalog';

export const PERMISSIONS_KEY = 'required_permissions';

/**
 * Restricts a route to users holding every listed permission. Used together
 * with JwtAuthGuard and PermissionsGuard, in that order.
 */
export const RequirePermissions = (...permissions: PermissionKey[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);

export const ANY_PERMISSIONS_KEY = 'any_permissions';

/**
 * Restricts a route to users holding at least one of the listed permissions.
 * For reads that several features need — the role picker on the user form,
 * for instance, is needed by whoever may create or edit users.
 */
export const RequireAnyPermission = (...permissions: PermissionKey[]) =>
  SetMetadata(ANY_PERMISSIONS_KEY, permissions);
