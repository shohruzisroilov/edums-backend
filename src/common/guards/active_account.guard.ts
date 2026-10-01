import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { AccessService } from '../../access/services/access.service';
import { SuperAdminSessionService } from '../../super_admin/services/super_admin_session.service';
import { AuthTokenPayload } from '../types/auth.types';

/**
 * Runs after JwtAuthGuard on routes that any signed-in account may use (file
 * uploads): the signature alone would still let a deleted or deactivated
 * account, or a session ended by a password change, through.
 *
 * Users go through the same check as everywhere else, minus the
 * subscription — a profile picture is allowed when it has run out.
 */
@Injectable()
export class ActiveAccountGuard implements CanActivate {
  constructor(
    private readonly access_service: AccessService,
    private readonly super_admin_sessions: SuperAdminSessionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const actor: AuthTokenPayload | undefined = context.switchToHttp().getRequest().user;

    if (actor?.type === 'super_admin') {
      await this.super_admin_sessions.assertUsable({ ...actor, type: 'super_admin' });
    } else {
      await this.access_service.resolve(actor, { require_subscription: false });
    }

    return true;
  }
}
