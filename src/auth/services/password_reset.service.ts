import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { LoginAttemptsService } from '../../login_attempts/services/login_attempts.service';
import { UserEntity } from '../../users/entities/user.entity';
import { UsersService } from '../../users/services/users.service';
import { LoginResponseDto, ResetForgottenPasswordDto, SendCodeResponseDto } from '../dtos/auth.dto';
import { AuthService } from './auth.service';
import { SmsCodesService } from './sms_codes.service';

/**
 * "Forgot password": the SMS/Telegram code to the login phone stands in for the old
 * password. Only for education users — the super admin is seeded from .env
 * and has no SMS path.
 *
 * Saying "no account with this number" does not leak anything new: the
 * sign-up form already answers 409 for a registered number.
 */
@Injectable()
export class PasswordResetService {
  constructor(
    private readonly users_service: UsersService,
    private readonly sms_codes_service: SmsCodesService,
    private readonly login_attempts_service: LoginAttemptsService,
    private readonly auth_service: AuthService,
  ) {}

  async sendCode(
    phone_number: string,
    ip?: string,
    channel: 'sms' | 'telegram' = 'sms',
  ): Promise<SendCodeResponseDto> {
    await this.findResettable(phone_number);

    return this.sms_codes_service.send(phone_number, 'password_reset', ip, channel);
  }

  /**
   * Sets the new password and signs the user in. A lock from earlier wrong
   * passwords is lifted too — proving the phone is a stronger check.
   */
  async reset(dto: ResetForgottenPasswordDto): Promise<LoginResponseDto> {
    await this.sms_codes_service.consume(dto.phone_number, 'password_reset', dto.code);

    const user = await this.findResettable(dto.phone_number);

    await this.users_service.setPassword(user.id, dto.new_password);
    await this.login_attempts_service.clear(dto.phone_number);

    return this.auth_service.startSession(user);
  }

  /** A deactivated account stays locked: a new password would not let it in. */
  private async findResettable(phone_number: string): Promise<UserEntity> {
    const user = await this.users_service.findForAuth(phone_number);

    if (!user) {
      throw new NotFoundException('Bu raqam bilan hisob topilmadi');
    }
    if (!user.is_active) {
      throw new ForbiddenException('Hisob faol emas — markaz rahbariga murojaat qiling');
    }

    return user;
  }
}
