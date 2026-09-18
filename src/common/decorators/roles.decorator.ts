import { SetMetadata } from '@nestjs/common';
import { AccessRole } from '../enums/user_role.enum';

export const ROLES_KEY = 'roles';

/** Restricts a route to the listed roles; used together with RolesGuard. */
export const Roles = (...roles: AccessRole[]) => SetMetadata(ROLES_KEY, roles);
