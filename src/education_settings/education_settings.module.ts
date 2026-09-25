import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SmsModule } from '../sms/sms.module';
import { EducationSettingsController } from './controllers/education_settings.controller';
import { EducationSettingsEntity } from './entities/education_settings.entity';
import { EducationSettingsService } from './services/education_settings.service';

@Module({
  imports: [TypeOrmModule.forFeature([EducationSettingsEntity]), SmsModule],
  controllers: [EducationSettingsController],
  providers: [EducationSettingsService],
  exports: [EducationSettingsService],
})
export class EducationSettingsModule {}
