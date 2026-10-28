import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SmsModule } from '../sms/sms.module';
import { TelegramController } from './controllers/telegram.controller';
import { TelegramUserEntity } from './entities/telegram_user.entity';
import { TelegramService } from './services/telegram.service';

@Module({
  imports: [TypeOrmModule.forFeature([TelegramUserEntity]), forwardRef(() => SmsModule)],
  controllers: [TelegramController],
  providers: [TelegramService],
  exports: [TelegramService],
})
export class TelegramModule {}
