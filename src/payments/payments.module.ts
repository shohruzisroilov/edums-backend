import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GroupsModule } from '../groups/groups.module';
import { EnrollmentEntity } from '../students/entities/enrollment.entity';
import { StudentsModule } from '../students/students.module';
import { PaymentsController } from './controllers/payments.controller';
import { StudentPaymentEntity } from './entities/student_payment.entity';
import { BalancesService } from './services/balances.service';
import { PaymentsService } from './services/payments.service';

/** Students paying the education. The education paying the platform is `billing`. */
@Module({
  imports: [
    TypeOrmModule.forFeature([StudentPaymentEntity, EnrollmentEntity]),
    StudentsModule,
    GroupsModule,
  ],
  controllers: [PaymentsController],
  providers: [PaymentsService, BalancesService],
  exports: [PaymentsService, BalancesService],
})
export class PaymentsModule {}
