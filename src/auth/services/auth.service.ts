import { Injectable, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import * as jwt from 'jsonwebtoken';
import { AccessService } from '../../access/services/access.service';
import { getJwtExpiresIn, getJwtSecret } from '../../config/env.config';
import { AuthTokenPayload } from '../../common/types/auth.types';
import { LoginAttemptsService } from '../../login_attempts/services/login_attempts.service';
import { SubscriptionsService } from '../../subscriptions/services/subscriptions.service';
import { UserEntity } from '../../users/entities/user.entity';
import { OwnProfileChanges, UsersService } from '../../users/services/users.service';
import { AuthUserDto, LoginDto, LoginResponseDto } from '../dtos/auth.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly users_service: UsersService,
    private readonly access_service: AccessService,
    private readonly subscriptions_service: SubscriptionsService,
    private readonly login_attempts_service: LoginAttemptsService,
  ) {}

  async login(dto: LoginDto): Promise<LoginResponseDto> {
    await this.login_attempts_service.assertNotLocked('user', dto.phone_number);

    const user = await this.users_service.findForAuth(dto.phone_number);

    // Same message for "no such user" and "wrong password" so the endpoint
    // cannot be used to discover which phone numbers are registered.
    if (!user || !(await bcrypt.compare(dto.password, user.password))) {
      await this.login_attempts_service.recordFailure('user', dto.phone_number);
      throw new UnauthorizedException('Telefon raqami yoki parol notogri');
    }

    if (!user.is_active) {
      throw new UnauthorizedException('Hisob faol emas');
    }

    await this.login_attempts_service.clear(dto.phone_number);

    return this.startSession(user);
  }

  /**
   * Issues a token for an account that has just proved who it is — by
   * password on login, by SMS code on registration.
   */
  async startSession(
    user: Pick<UserEntity, 'id' | 'phone_number' | 'education_id'>,
  ): Promise<LoginResponseDto> {
    const payload: AuthTokenPayload = {
      id: user.id,
      phone_number: user.phone_number,
      type: 'user',
      education_id: user.education_id,
    };

    // The same check every later request goes through, so a suspended
    // education is refused here rather than on the first click after login.
    // An expired subscription is not refused: the user must be able to get in
    // to reach the billing page.
    await this.access_service.resolve(payload, { require_subscription: false });

    return {
      success: true,
      token: this.signToken(user),
      user: await this.getProfile(user.id),
    };
  }

  /** Read fresh, so a role or permission change is reflected at once. */
  async getProfile(id: string): Promise<AuthUserDto> {
    return this.toAuthUser(await this.users_service.findOwnProfile(id));
  }

  async updateProfile(id: string, changes: OwnProfileChanges): Promise<AuthUserDto> {
    return this.toAuthUser(await this.users_service.updateOwnProfile(id, changes));
  }

  /**
   * Changing the password ends every other session (their tokens predate the
   * change); this one goes on with the fresh token returned here.
   */
  async changePassword(id: string, current: string, next: string): Promise<string> {
    await this.users_service.changeOwnPassword(id, current, next);
    const user = await this.users_service.findOwnProfile(id);

    return this.signToken(user);
  }

  private signToken(user: Pick<UserEntity, 'id' | 'phone_number' | 'education_id'>): string {
    const payload: AuthTokenPayload = {
      id: user.id,
      phone_number: user.phone_number,
      type: 'user',
      education_id: user.education_id,
    };

    return jwt.sign(payload, getJwtSecret(), { expiresIn: getJwtExpiresIn() });
  }

  private async toAuthUser(user: UserEntity): Promise<AuthUserDto> {
    return {
      id: user.id,
      first_name: user.first_name,
      last_name: user.last_name,
      phone_number: user.phone_number,
      education: {
        id: user.education.id,
        name: user.education.name,
        logo_url: user.education.logo?.url ?? null,
      },
      roles: user.roles.map(({ id, name, is_system }) => ({ id, name, is_system })),
      is_owner: AccessService.hasOwnerRole(user.roles),
      permissions: [...AccessService.permissionsOf(user.roles)],
      subscription: await this.subscriptions_service.getStatus(user.education_id),
      avatar_id: user.avatar_id,
      avatar_url: user.avatar?.url ?? null,
    };
  }
}
