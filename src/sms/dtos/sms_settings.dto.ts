import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Contains,
  IsBoolean,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { UZBEK_MOBILE_PHONE_REGEX } from '../../common/constants';
import {
  NOTIFICATION_CHANNELS,
  SMS_DRIVERS,
  type NotificationChannel,
  type SmsDriver,
} from '../entities/sms_settings.entity';

/** What the super admin sees. The password itself never leaves the server. */
export class SmsSettingsDto {
  @ApiProperty({
    enum: SMS_DRIVERS,
    description: 'console — kod server logiga chiqadi (production da taqiqlangan); eskiz — SMS',
  })
  driver: SmsDriver;

  @ApiProperty({ example: 'info@edums.uz', nullable: true })
  eskiz_email: string | null;

  @ApiProperty({ description: 'Eskiz paroli saqlanganmi' })
  has_eskiz_password: boolean;

  @ApiProperty({ example: '4546' })
  eskiz_from: string;

  @ApiProperty({ description: 'DevSMS API tokeni saqlanganmi' })
  has_devsms_token: boolean;

  @ApiProperty({ example: '4546' })
  devsms_from: string;

  @ApiProperty({ description: 'Telegram Bot tokeni saqlanganmi' })
  has_telegram_bot_token: boolean;

  @ApiProperty({ example: 'edums_bot', nullable: true })
  telegram_bot_username: string | null;

  @ApiProperty({ description: 'Telegram bot xabarlari yoqilganmi' })
  telegram_enabled: boolean;

  @ApiProperty({
    enum: NOTIFICATION_CHANNELS,
    example: 'telegram_first',
    description: 'Xabarlar yuborish kanali: telegram_first, sms_first, telegram_only, sms_only',
  })
  notification_channel: NotificationChannel;

  @ApiProperty({ example: 'EDUMS: tasdiqlash kodi {code}' })
  template: string;

  @ApiProperty({ description: 'Avtomatik xabarlar (eslatmalar, kelmaganlik) yoqilganmi' })
  notifications_enabled: boolean;

  @ApiProperty({ description: '{education}, {days}' })
  subscription_template: string;

  @ApiProperty({ description: '{education}, {student}, {group}, {amount}' })
  debt_template: string;

  @ApiProperty({ description: '{education}, {student}, {group}, {date}' })
  absence_template: string;

  @ApiProperty()
  updated_at: Date;
}

export class UpdateSmsSettingsDto {
  @ApiPropertyOptional({ enum: SMS_DRIVERS })
  @IsOptional()
  @IsIn(SMS_DRIVERS)
  driver?: SmsDriver;

  @ApiPropertyOptional({ example: 'info@edums.uz', nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsEmail()
  @MaxLength(255)
  eskiz_email?: string | null;

  @ApiPropertyOptional({
    description: 'Yuborilmasa yoki bosh bolsa — eski parol saqlanib qoladi',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  eskiz_password?: string;

  @ApiPropertyOptional({ example: '4546' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  eskiz_from?: string;

  @ApiPropertyOptional({
    description: 'Yuborilmasa yoki bosh bolsa — eski DevSMS token saqlanib qoladi',
  })
  @IsOptional()
  @IsString()
  devsms_token?: string;

  @ApiPropertyOptional({ example: '4546' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  devsms_from?: string;

  @ApiPropertyOptional({
    description: 'Telegram Bot Token (botfather bergan). Bosh qoldirilsa avvalgisi saqlanadi.',
  })
  @IsOptional()
  @IsString()
  telegram_bot_token?: string;

  @ApiPropertyOptional({ description: 'Telegram bot xizmatini yoqish/ochirish' })
  @IsOptional()
  @IsBoolean()
  telegram_enabled?: boolean;

  @ApiPropertyOptional({
    enum: NOTIFICATION_CHANNELS,
    description: 'Xabarlar kanali ustuvorligi',
  })
  @IsOptional()
  @IsIn(NOTIFICATION_CHANNELS)
  notification_channel?: NotificationChannel;

  @ApiPropertyOptional({ example: 'EDUMS: tasdiqlash kodi {code}' })
  @IsOptional()
  @IsString()
  @Contains('{code}', { message: 'template must contain {code}' })
  @MaxLength(500)
  template?: string;

  @ApiPropertyOptional({ description: 'Avtomatik xabarlarning umumiy kaliti' })
  @IsOptional()
  @IsBoolean()
  notifications_enabled?: boolean;

  @ApiPropertyOptional({ description: '{education}, {days}' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  subscription_template?: string;

  @ApiPropertyOptional({ description: '{education}, {student}, {group}, {amount}' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  debt_template?: string;

  @ApiPropertyOptional({ description: '{education}, {student}, {group}, {date}' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  absence_template?: string;
}

export class SendTestSmsDto {
  @ApiProperty({ example: '+998901234567' })
  @Matches(UZBEK_MOBILE_PHONE_REGEX, {
    message: 'phone_number must be a valid Uzbek mobile number (+998XXXXXXXXX)',
  })
  phone_number: string;
}
