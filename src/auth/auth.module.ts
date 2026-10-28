import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BranchesModule } from '../branches/branches.module';
import { CoursesModule } from '../courses/courses.module';
import { EducationEntity } from '../educations/entities/education.entity';
import { LoginAttemptsModule } from '../login_attempts/login_attempts.module';
import { RolesModule } from '../roles/roles.module';
import { SmsModule } from '../sms/sms.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { SuperAdminEntity } from '../super_admin/entities/super_admin.entity';
import { TelegramModule } from '../telegram/telegram.module';
import { UserEntity } from '../users/entities/user.entity';
import { UsersModule } from '../users/users.module';
import { AuthController } from './controllers/auth.controller';
import { SmsCodeEntity } from './entities/sms_code.entity';
import { AuthService } from './services/auth.service';
import { PasswordResetService } from './services/password_reset.service';
import { RegistrationService } from './services/registration.service';
import { SmsCodesService } from './services/sms_codes.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([SmsCodeEntity, UserEntity, EducationEntity, SuperAdminEntity]),
    UsersModule,
    RolesModule,
    SubscriptionsModule,
    SmsModule,
    TelegramModule,
    LoginAttemptsModule,
    BranchesModule,
    CoursesModule,
  ],
  controllers: [AuthController],
  providers: [AuthService, RegistrationService, PasswordResetService, SmsCodesService],
  exports: [SmsCodesService],
})
export class AuthModule {}
