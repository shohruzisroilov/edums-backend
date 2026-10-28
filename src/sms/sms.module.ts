import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TelegramModule } from '../telegram/telegram.module';
import { SmsSettingsController } from './controllers/sms_settings.controller';
import { SmsSettingsEntity } from './entities/sms_settings.entity';
import { SmsService } from './services/sms.service';
import { SmsSettingsService } from './services/sms_settings.service';

@Module({
  imports: [TypeOrmModule.forFeature([SmsSettingsEntity]), forwardRef(() => TelegramModule)],
  controllers: [SmsSettingsController],
  providers: [SmsService, SmsSettingsService],
  exports: [SmsService, SmsSettingsService],
})
export class SmsModule {}
