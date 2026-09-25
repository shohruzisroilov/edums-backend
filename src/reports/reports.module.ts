import { Module } from '@nestjs/common';
import { GroupsModule } from '../groups/groups.module';
import { PaymentsModule } from '../payments/payments.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { ReportsController } from './controllers/reports.controller';
import { ReportsService } from './services/reports.service';

/** Read-only summaries; no tables of its own. */
@Module({
  imports: [PaymentsModule, GroupsModule, SubscriptionsModule],
  controllers: [ReportsController],
  providers: [ReportsService],
  exports: [ReportsService],
})
export class ReportsModule {}
