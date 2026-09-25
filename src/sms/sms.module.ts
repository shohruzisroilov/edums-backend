import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SmsSettingsController } from './controllers/sms_settings.controller';
import { SmsSettingsEntity } from './entities/sms_settings.entity';
import { SmsService } from './services/sms.service';
import { SmsSettingsService } from './services/sms_settings.service';

@Module({
  imports: [TypeOrmModule.forFeature([SmsSettingsEntity])],
  controllers: [SmsSettingsController],
  providers: [SmsService, SmsSettingsService],
  exports: [SmsService, SmsSettingsService],
})
export class SmsModule {}
