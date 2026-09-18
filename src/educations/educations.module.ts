import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TariffsModule } from '../tariffs/tariffs.module';
import { UploadsModule } from '../uploads/uploads.module';
import { UserModule } from '../users/users.module';
import { EducationEntity } from './entities/education.entity';
import { EducationSubscriptionEntity } from './entities/education_subscription.entity';
import { EducationsController } from './controllers/educations.controller';
import { EducationsService } from './services/educations.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([EducationEntity, EducationSubscriptionEntity]),
    TariffsModule,
    UserModule,
    UploadsModule,
  ],
  controllers: [EducationsController],
  providers: [EducationsService],
  exports: [EducationsService],
})
export class EducationsModule {}
