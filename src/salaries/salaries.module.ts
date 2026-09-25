import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersModule } from '../users/users.module';
import { SalariesController } from './controllers/salaries.controller';
import { SalaryPayoutEntity } from './entities/salary_payout.entity';
import { SalaryRateEntity } from './entities/salary_rate.entity';
import { SalariesService } from './services/salaries.service';

@Module({
  imports: [TypeOrmModule.forFeature([SalaryRateEntity, SalaryPayoutEntity]), UsersModule],
  controllers: [SalariesController],
  providers: [SalariesService],
})
export class SalariesModule {}
