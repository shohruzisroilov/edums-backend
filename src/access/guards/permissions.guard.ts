import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionKey } from '../../permissions/permissions.catalog';
import { ALLOW_WITHOUT_SUBSCRIPTION_KEY } from '../decorators/allow_without_subscription.decorator';
import { ANY_PERMISSIONS_KEY, PERMISSIONS_KEY } from '../decorators/require_permissions.decorator';
import { AccessService } from '../services/access.service';

/**
 * Runs after JwtAuthGuard, which is what puts `user` on the request.
 *
 * Resolves the caller's access even on routes that require no permission at
 * all, because that is also where a deactivated account, a suspended
 * education or an expired subscription gets turned away. The result is left on `request.access` for
 * @CurrentAccess(), so a handler never has to resolve it a second time.
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly access_service: AccessService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    const required =
      this.reflector.getAllAndOverride<PermissionKey[] | undefined>(PERMISSIONS_KEY, targets) ?? [];
    const any_of =
      this.reflector.getAllAndOverride<PermissionKey[] | undefined>(ANY_PERMISSIONS_KEY, targets) ??
      [];

    const request = context.switchToHttp().getRequest();
    const allow_without_subscription = this.reflector.getAllAndOverride<boolean | undefined>(
      ALLOW_WITHOUT_SUBSCRIPTION_KEY,
      targets,
    );
    const access = await this.access_service.resolve(request.user, {
      require_subscription: !allow_without_subscription,
    });

    request.access = access;

    const has_any =
      !any_of.length || any_of.some((permission) => AccessService.covers(access, [permission]));

    if (!AccessService.covers(access, required) || !has_any) {
      throw new ForbiddenException('Bu amal uchun ruxsat yoq');
    }

    return true;
  }
}
