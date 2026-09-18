import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EducationCenterEntity } from '../education_centers/entities/education_center.entity';
import { EducationEntity } from '../educations/entities/education.entity';
import { EducationSubscriptionEntity } from '../educations/entities/education_subscription.entity';
import { StudentEntity } from '../students/entities/student.entity';
import { TariffEntity } from '../tariffs/entities/tariff.entity';
import { UserModule } from '../users/users.module';
import { StatisticsController } from './controllers/statistics.controller';
import { StatisticsService } from './services/statistics.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      EducationEntity,
      EducationSubscriptionEntity,
      EducationCenterEntity,
      TariffEntity,
      StudentEntity,
    ]),
    UserModule,
  ],
  controllers: [StatisticsController],
  providers: [StatisticsService],
})
export class StatisticsModule {}
