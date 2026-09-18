import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { AccessRole, SUPER_ADMIN_ROLE } from '../enums/user_role.enum';
import { AuthTokenPayload } from '../types/auth.types';

/**
 * Runs after JwtAuthGuard, which is what puts `user` on the request.
 *
 * Super admin tokens carry no `role` (they are not rows in `users`), so their
 * token type is mapped to the `super_admin` pseudo-role. A route that should
 * also be reachable by super admins has to list it explicitly — there is no
 * implicit "super admin can do everything" bypass, so access stays readable
 * from the decorator alone.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<AccessRole[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!required?.length) {
      return true;
    }

    const user: AuthTokenPayload | undefined = context.switchToHttp().getRequest().user;
    const effective = user?.type === SUPER_ADMIN_ROLE ? SUPER_ADMIN_ROLE : user?.role;

    if (!effective || !required.includes(effective)) {
      throw new ForbiddenException('Bu amal uchun ruxsat yoq');
    }

    return true;
  }
}
