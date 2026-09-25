import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { LoginAttemptsModule } from '../login_attempts/login_attempts.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { SchedulerService } from './services/scheduler.service';

@Module({
  imports: [NotificationsModule, AuthModule, LoginAttemptsModule],
  providers: [SchedulerService],
  exports: [SchedulerService],
})
export class SchedulerModule {}
