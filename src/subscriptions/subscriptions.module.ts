import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PlatformSettingsModule } from '../platform_settings/platform_settings.module';
import { SubscriptionEntity } from './entities/subscription.entity';
import { SubscriptionsService } from './services/subscriptions.service';

/** No controller: the status is served through /auth/me and /billing. */
@Module({
  imports: [TypeOrmModule.forFeature([SubscriptionEntity]), PlatformSettingsModule],
  providers: [SubscriptionsService],
  exports: [SubscriptionsService],
})
export class SubscriptionsModule {}
