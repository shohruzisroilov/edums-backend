import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EducationEntity } from '../educations/entities/education.entity';
import { LoginAttemptsModule } from '../login_attempts/login_attempts.module';
import { RolesModule } from '../roles/roles.module';
import { SmsModule } from '../sms/sms.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { UserEntity } from '../users/entities/user.entity';
import { UsersModule } from '../users/users.module';
import { AuthController } from './controllers/auth.controller';
import { SmsCodeEntity } from './entities/sms_code.entity';
import { AuthService } from './services/auth.service';
import { RegistrationService } from './services/registration.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([SmsCodeEntity, UserEntity, EducationEntity]),
    UsersModule,
    RolesModule,
    SubscriptionsModule,
    SmsModule,
    LoginAttemptsModule,
  ],
  controllers: [AuthController],
  providers: [AuthService, RegistrationService],
})
export class AuthModule {}
