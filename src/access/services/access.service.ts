import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ActorAccess, AuthTokenPayload } from '../../common/types/auth.types';
import { issuedBeforePasswordChange } from '../../common/utils/tokens';
import { EducationStatus } from '../../educations/entities/education.entity';
import {
  ALL_PERMISSIONS,
  PermissionKey,
  isPermissionKey,
} from '../../permissions/permissions.catalog';
import { RoleEntity } from '../../roles/entities/role.entity';
import { SubscriptionsService } from '../../subscriptions/services/subscriptions.service';
import { UserEntity } from '../../users/entities/user.entity';

/**
 * The single place that turns a token into "what may this person do".
 *
 * Everything is read from the database rather than from the token: a user
 * deactivated, an education suspended or a permission taken off a role must
 * all take effect on the very next request.
 */
@Injectable()
export class AccessService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly user_repository: Repository<UserEntity>,
    private readonly subscriptions_service: SubscriptionsService,
  ) {}

  /**
   * `require_subscription: false` is for the handful of routes an education
   * still needs once its subscription has run out (see
   * @AllowWithoutSubscription) — everything else answers 402 then.
   */
  async resolve(
    actor: AuthTokenPayload | undefined,
    { require_subscription = true }: { require_subscription?: boolean } = {},
  ): Promise<ActorAccess> {
    if (actor?.type !== 'user') {
      throw new ForbiddenException('Bu amal faqat markaz foydalanuvchilari uchun');
    }

    const user = await this.user_repository.findOne({
      where: { id: actor.id },
      relations: { education: true, roles: { permissions: true } },
    });

    // 401, not 403: the account itself is no longer usable, and the client
    // reacts to 401 by dropping the session.
    if (!user || !user.is_active) {
      throw new UnauthorizedException('Hisob topilmadi yoki faol emas');
    }

    // A changed password ends every session opened with the old one.
    if (issuedBeforePasswordChange(actor.iat, user.password_changed_at)) {
      throw new UnauthorizedException('Parol almashtirilgan — qaytadan kiring');
    }

    if (!user.education || user.education.status !== EducationStatus.ACTIVE) {
      throw new ForbiddenException('Oquv markaz faol emas');
    }

    const subscription = await this.subscriptions_service.getStatus(user.education_id);

    // 402, a status of its own: the client sends the user to the billing page
    // rather than showing a generic "no access".
    if (require_subscription && !subscription.active) {
      throw new HttpException(
        'Obuna muddati tugagan — davom etish uchun tarif tanlang',
        HttpStatus.PAYMENT_REQUIRED,
      );
    }

    return {
      user_id: user.id,
      education_id: user.education_id,
      is_owner: AccessService.hasOwnerRole(user.roles),
      permissions: AccessService.permissionsOf(user.roles),
      subscription,
      education_timezone: user.education.timezone,
    };
  }

  static hasOwnerRole(roles: RoleEntity[]): boolean {
    return roles.some((role) => role.is_system);
  }

  /**
   * The union of what the roles grant. The Owner role grants the whole
   * catalog, so that permissions added in a later release reach owners
   * without anyone editing their role.
   */
  static permissionsOf(roles: RoleEntity[]): Set<PermissionKey> {
    if (AccessService.hasOwnerRole(roles)) {
      return new Set(ALL_PERMISSIONS);
    }

    const granted = new Set<PermissionKey>();

    for (const role of roles) {
      for (const permission of role.permissions ?? []) {
        // A key dropped from the catalog grants nothing, even before the
        // boot-time sync has removed its rows.
        if (isPermissionKey(permission.key)) {
          granted.add(permission.key);
        }
      }
    }

    return granted;
  }

  /** Whether `access` already holds every one of `permissions`. */
  static covers(access: ActorAccess, permissions: Iterable<string>): boolean {
    if (access.is_owner) {
      return true;
    }

    for (const permission of permissions) {
      if (!isPermissionKey(permission) || !access.permissions.has(permission)) {
        return false;
      }
    }

    return true;
  }
}
