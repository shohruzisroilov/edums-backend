import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { createHash, randomInt, timingSafeEqual } from 'crypto';
import { IsNull, MoreThan, Repository } from 'typeorm';
import { EducationEntity } from '../../educations/entities/education.entity';
import { RolesService } from '../../roles/services/roles.service';
import { SmsService } from '../../sms/services/sms.service';
import { SubscriptionsService } from '../../subscriptions/services/subscriptions.service';
import { UserEntity } from '../../users/entities/user.entity';
import { SmsCodeEntity } from '../entities/sms_code.entity';
import { LoginResponseDto, RegisterDto, SendCodeResponseDto } from '../dtos/auth.dto';
import { AuthService } from './auth.service';

const CODE_TTL_SECONDS = 5 * 60;
const RESEND_AFTER_SECONDS = 60;
const MAX_CODES_PER_HOUR = 5;
const MAX_ATTEMPTS = 5;
const SALT_ROUNDS = 10;

function hashCode(code: string): string {
  return createHash('sha256').update(code).digest('hex');
}

/**
 * Self-service sign-up from the landing page: the phone number is proved by
 * an SMS code, then a new education is opened with its Owner role, its first
 * user and the free trial — all in one transaction.
 *
 * One phone number, one trial: the number becomes the owner's login, and
 * logins are unique across the system (deleted accounts included), so the
 * same number cannot start a second trial.
 */
@Injectable()
export class RegistrationService {
  constructor(
    @InjectRepository(SmsCodeEntity)
    private readonly code_repository: Repository<SmsCodeEntity>,
    @InjectRepository(UserEntity)
    private readonly user_repository: Repository<UserEntity>,
    @InjectRepository(EducationEntity)
    private readonly education_repository: Repository<EducationEntity>,
    private readonly roles_service: RolesService,
    private readonly subscriptions_service: SubscriptionsService,
    private readonly sms_service: SmsService,
    private readonly auth_service: AuthService,
  ) {}

  async sendCode(phone_number: string): Promise<SendCodeResponseDto> {
    await this.assertPhoneIsFree(phone_number);

    // The test number sends no SMS, so there is nothing to throttle.
    const fixed_code = await this.sms_service.fixedCodeFor(phone_number);

    if (!fixed_code) {
      await this.assertNotThrottled(phone_number);
    }

    const code = fixed_code ?? String(randomInt(0, 1_000_000)).padStart(6, '0');

    await this.code_repository.save(
      this.code_repository.create({
        phone_number,
        code_hash: hashCode(code),
        expires_at: new Date(Date.now() + CODE_TTL_SECONDS * 1000),
      }),
    );

    if (!fixed_code) {
      await this.sms_service.sendCode(phone_number, code);
    }

    return {
      success: true,
      expires_in: CODE_TTL_SECONDS,
      resend_in: fixed_code ? 0 : RESEND_AFTER_SECONDS,
      code_length: code.length,
    };
  }

  async register(dto: RegisterDto): Promise<LoginResponseDto> {
    await this.consumeCode(dto.phone_number, dto.code);
    await this.assertPhoneIsFree(dto.phone_number);

    const password = await bcrypt.hash(dto.password, SALT_ROUNDS);

    const user = await this.education_repository.manager.transaction(async (manager) => {
      const education = await manager.save(
        manager.create(EducationEntity, {
          name: dto.education_name.trim(),
          // The education's contact number is the owner's until they change it.
          phone_number: dto.phone_number,
        }),
      );

      const owner_role = await this.roles_service.createOwnerRole(manager, education.id);
      await this.subscriptions_service.startTrial(manager, education.id);

      return manager.save(
        manager.create(UserEntity, {
          first_name: dto.first_name.trim(),
          last_name: dto.last_name.trim(),
          phone_number: dto.phone_number,
          password,
          education_id: education.id,
          roles: [owner_role],
        }),
      );
    });

    return this.auth_service.startSession(user);
  }

  /**
   * Checks the code against the newest one sent to this number. Every wrong
   * guess is counted, so six digits cannot be brute-forced within its life.
   */
  private async consumeCode(phone_number: string, code: string): Promise<void> {
    const record = await this.code_repository.findOne({
      where: { phone_number, consumed_at: IsNull() },
      order: { created_at: 'DESC' },
    });

    if (!record || record.expires_at < new Date() || record.attempts >= MAX_ATTEMPTS) {
      throw new BadRequestException('Kod eskirgan — yangisini yuboring');
    }

    const expected = Buffer.from(record.code_hash, 'hex');
    const actual = Buffer.from(hashCode(code), 'hex');

    if (!timingSafeEqual(expected, actual)) {
      await this.code_repository.increment({ id: record.id }, 'attempts', 1);
      throw new BadRequestException('Kod notogri');
    }

    await this.code_repository.update(record.id, { consumed_at: new Date() });
  }

  private async assertPhoneIsFree(phone_number: string): Promise<void> {
    const [user_exists, education_exists] = await Promise.all([
      this.user_repository.exists({ where: { phone_number }, withDeleted: true }),
      this.education_repository.exists({ where: { phone_number }, withDeleted: true }),
    ]);

    if (user_exists || education_exists) {
      throw new ConflictException('Bu raqam bilan allaqachon royxatdan otilgan — tizimga kiring');
    }
  }

  /** One code a minute, five an hour: SMS costs money and floods annoy. */
  private async assertNotThrottled(phone_number: string): Promise<void> {
    const now = Date.now();

    const [recent, last_hour] = await Promise.all([
      this.code_repository.exists({
        where: {
          phone_number,
          created_at: MoreThan(new Date(now - RESEND_AFTER_SECONDS * 1000)),
        },
      }),
      this.code_repository.count({
        where: { phone_number, created_at: MoreThan(new Date(now - 60 * 60 * 1000)) },
      }),
    ]);

    if (recent || last_hour >= MAX_CODES_PER_HOUR) {
      throw new HttpException(
        'Kod yaqinda yuborilgan — birozdan keyin qayta urinib koring',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }
}
