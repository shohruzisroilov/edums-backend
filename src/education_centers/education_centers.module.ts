import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EducationEntity } from '../educations/entities/education.entity';
import { UserModule } from '../users/users.module';
import { EducationCenterEntity } from './entities/education_center.entity';
import { EducationCentersController } from './controllers/education_centers.controller';
import { EducationCentersService } from './services/education_centers.service';

@Module({
  imports: [TypeOrmModule.forFeature([EducationCenterEntity, EducationEntity]), UserModule],
  controllers: [EducationCentersController],
  providers: [EducationCentersService],
  exports: [EducationCentersService],
})
export class EducationCentersModule {}
