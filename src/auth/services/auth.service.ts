import { Injectable, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import * as jwt from 'jsonwebtoken';
import { getJwtExpiresIn, getJwtSecret } from '../../config/env.config';
import { AuthTokenPayload } from '../../common/types/auth.types';
import { UserEntity } from '../../users/entities/user.entity';
import { UserService } from '../../users/services/users.service';
import { AuthUserDto, LoginDto, LoginResponseDto } from '../dtos/auth.dto';

@Injectable()
export class AuthService {
  constructor(private readonly user_service: UserService) {}

  /**
   * There is no registration endpoint on purpose: staff accounts are created
   * by a super admin through /api/users, so this only ever authenticates
   * accounts that already exist.
   */
  async login(dto: LoginDto): Promise<LoginResponseDto> {
    const user = await this.user_service.findForAuth(dto.phone_number);

    // Same message for "no such user" and "wrong password" so the endpoint
    // cannot be used to discover which phone numbers are registered.
    if (!user) {
      throw new UnauthorizedException('Telefon raqami yoki parol notogri');
    }

    if (!(await bcrypt.compare(dto.password, user.password))) {
      throw new UnauthorizedException('Telefon raqami yoki parol notogri');
    }

    if (!user.is_active) {
      throw new UnauthorizedException('Hisob faol emas');
    }

    const payload: AuthTokenPayload = {
      id: user.id,
      phone_number: user.phone_number,
      type: 'user',
      role: user.role,
      education_id: user.education_id ?? undefined,
    };

    return {
      success: true,
      token: jwt.sign(payload, getJwtSecret(), { expiresIn: getJwtExpiresIn() }),
      user: this.toAuthUser(user),
    };
  }

  /** Reads the account fresh, so a role or scope change is reflected at once. */
  async getProfile(id: string): Promise<AuthUserDto> {
    return this.toAuthUser(await this.user_service.findOne(id));
  }

  private toAuthUser(user: UserEntity): AuthUserDto {
    return {
      id: user.id,
      first_name: user.first_name,
      last_name: user.last_name,
      phone_number: user.phone_number,
      role: user.role,
      education_id: user.education_id,
      // Which branches the account covers is a database fact, not a token
      // claim: it has to reflect a revoked branch immediately.
      education_center_ids: (user.education_centers ?? []).map((center) => center.id),
      avatar_id: user.avatar_id,
      avatar_url: user.avatar?.url ?? null,
    };
  }
}
