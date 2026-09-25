import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EducationSettingsModule } from '../education_settings/education_settings.module';
import { EducationEntity } from '../educations/entities/education.entity';
import { PaymentsModule } from '../payments/payments.module';
import { SmsModule } from '../sms/sms.module';
import { StudentEntity } from '../students/entities/student.entity';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { NotificationEntity } from './entities/notification.entity';
import { NotificationsService } from './services/notifications.service';

/** No controller: messages go out from the scheduler and from attendance. */
@Module({
  imports: [
    TypeOrmModule.forFeature([NotificationEntity, EducationEntity, StudentEntity]),
    SmsModule,
    EducationSettingsModule,
    SubscriptionsModule,
    PaymentsModule,
  ],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
