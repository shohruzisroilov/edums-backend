import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PlatformSettingsModule } from '../platform_settings/platform_settings.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { TariffsModule } from '../tariffs/tariffs.module';
import { PaymentRequestEntity } from './entities/payment_request.entity';
import { BillingController } from './controllers/billing.controller';
import { PaymentRequestsController } from './controllers/payment_requests.controller';
import { BillingService } from './services/billing.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([PaymentRequestEntity]),
    TariffsModule,
    SubscriptionsModule,
    PlatformSettingsModule,
  ],
  controllers: [BillingController, PaymentRequestsController],
  providers: [BillingService],
})
export class BillingModule {}
