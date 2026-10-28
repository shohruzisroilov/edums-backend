import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { IsNull, Not, Repository } from 'typeorm';
import { BranchesService } from '../../branches/services/branches.service';
import { CoursesService } from '../../courses/services/courses.service';
import { EducationEntity } from '../../educations/entities/education.entity';
import { purgeEducationData, purgeUserByPhone } from '../../educations/utils/purge-education.util';
import { RolesService } from '../../roles/services/roles.service';
import { SubscriptionsService } from '../../subscriptions/services/subscriptions.service';
import { SuperAdminEntity } from '../../super_admin/entities/super_admin.entity';
import { UserEntity } from '../../users/entities/user.entity';
import { LoginResponseDto, RegisterDto, SendCodeResponseDto } from '../dtos/auth.dto';
import { AuthService } from './auth.service';
import { SmsCodesService } from './sms_codes.service';

const SALT_ROUNDS = 10;

/**
 * Self-service sign-up from the landing page: the phone number is proved by
 * an SMS/Telegram code, then a new education is opened with its Owner role, its first
 * user, its first branch and the free trial — all in one transaction.
 *
 * One phone number, one trial: the number becomes the owner's login, and
 * logins are unique across the system (deleted accounts included), so the
 * same number cannot start a second trial.
 */
@Injectable()
export class RegistrationService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly user_repository: Repository<UserEntity>,
    @InjectRepository(EducationEntity)
    private readonly education_repository: Repository<EducationEntity>,
    @InjectRepository(SuperAdminEntity)
    private readonly super_admin_repository: Repository<SuperAdminEntity>,
    private readonly roles_service: RolesService,
    private readonly subscriptions_service: SubscriptionsService,
    private readonly branches_service: BranchesService,
    private readonly courses_service: CoursesService,
    private readonly sms_codes_service: SmsCodesService,
    private readonly auth_service: AuthService,
  ) {}

  async sendCode(
    phone_number: string,
    ip?: string,
    channel: 'sms' | 'telegram' = 'sms',
  ): Promise<SendCodeResponseDto> {
    await this.assertPhoneIsFree(phone_number);

    return this.sms_codes_service.send(phone_number, 'register', ip, channel);
  }

  async register(dto: RegisterDto): Promise<LoginResponseDto> {
    await this.sms_codes_service.consume(dto.phone_number, 'register', dto.code);
    await this.assertPhoneIsFree(dto.phone_number);

    const password = await bcrypt.hash(dto.password, SALT_ROUNDS);

    const user = await this.education_repository.manager.transaction(async (manager) => {
      // Leftovers of deleted educations still hold this phone in unique
      // columns; they go before the new rows are written. Live educations
      // are never touched — assertPhoneIsFree has refused those already.
      const existingEducations = await manager.find(EducationEntity, {
        where: { phone_number: dto.phone_number, deleted_at: Not(IsNull()) },
        withDeleted: true,
      });
      for (const edu of existingEducations) {
        await purgeEducationData(manager, edu.id);
      }
      await purgeUserByPhone(manager, dto.phone_number);

      const education = await manager.save(
        manager.create(EducationEntity, {
          name: dto.education_name.trim(),
          // The education's contact number is the owner's until they change it.
          phone_number: dto.phone_number,
        }),
      );

      const owner_role = await this.roles_service.createOwnerRole(manager, education.id);
      await this.subscriptions_service.startTrial(manager, education.id);
      await this.branches_service.createDefault(manager, education.id);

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

  private async assertPhoneIsFree(phone_number: string): Promise<void> {
    const super_admin_exists = await this.super_admin_repository.exists({
      where: { phone_number },
    });
    if (super_admin_exists) {
      throw new ConflictException('Bu raqam bilan allaqachon royxatdan otilgan — tizimga kiring');
    }

    // Faol (o'chirilmagan) markaz bormi?
    const active_education = await this.education_repository.findOne({
      where: { phone_number },
    });
    if (active_education) {
      throw new ConflictException('Bu raqam bilan allaqachon royxatdan otilgan — tizimga kiring');
    }

    // A live account of a live education holds the number. A deleted
    // account does not (the unique index skips it) and keeps its history.
    const existing_user = await this.user_repository.findOne({
      where: { phone_number },
      relations: { education: true },
    });

    if (existing_user?.education && !existing_user.education.deleted_at) {
      throw new ConflictException('Bu raqam bilan allaqachon royxatdan otilgan — tizimga kiring');
    }
  }
}
