import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { UZBEK_MOBILE_PHONE_REGEX } from '../../common/constants';
import { trim } from '../../common/dtos/transforms';
import { SubscriptionStatusDto } from '../../subscriptions/dtos/subscription.dto';

export class LoginDto {
  @ApiProperty({ example: '+998901234568', description: 'Login identifikatori' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  phone_number: string;

  @ApiProperty({ example: 'Str0ngP@ssw0rd' })
  @IsString()
  @IsNotEmpty()
  password: string;
}

class AuthEducationDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'EDU Group' })
  name: string;

  @ApiProperty({ example: '/uploads/a1/b2/a1b2c3d4e5f6.png', nullable: true })
  logo_url: string | null;
}

class AuthRoleDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Administrator' })
  name: string;

  @ApiProperty({ example: false })
  is_system: boolean;
}

export class AuthUserDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Ali' })
  first_name: string;

  @ApiProperty({ example: 'Valiyev' })
  last_name: string;

  @ApiProperty({ example: '+998901234568' })
  phone_number: string;

  @ApiProperty({ type: AuthEducationDto })
  education: AuthEducationDto;

  @ApiProperty({ type: [AuthRoleDto] })
  roles: AuthRoleDto[];

  @ApiProperty({ example: false, description: 'Owner roliga ega — barcha ruxsatlar' })
  is_owner: boolean;

  @ApiProperty({
    type: [String],
    example: ['users.view', 'users.create'],
    description: 'Barcha rollardagi ruxsatlar birlashmasi. Interfeys shunga qarab quriladi.',
  })
  permissions: string[];

  @ApiProperty({
    type: SubscriptionStatusDto,
    description: 'active: false bolsa, faqat profil va /billing ochiq',
  })
  subscription: SubscriptionStatusDto;

  @ApiProperty({ format: 'uuid', nullable: true })
  avatar_id: string | null;

  @ApiProperty({ example: '/uploads/a1/b2/a1b2c3d4e5f6.png', nullable: true })
  avatar_url: string | null;
}

export class LoginResponseDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  token: string;

  @ApiProperty({ type: AuthUserDto })
  user: AuthUserDto;
}

/** Phone is absent on purpose: it is the login, changed only by an admin. */
export class UpdateOwnProfileDto {
  @ApiPropertyOptional({ example: 'Ali' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  first_name?: string;

  @ApiPropertyOptional({ example: 'Valiyev' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  last_name?: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true, description: 'null — rasmni uzish' })
  @IsOptional()
  @IsUUID()
  avatar_id?: string | null;
}

export class PasswordChangedResponseDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ example: 'Password changed' })
  message: string;

  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    description: 'Yangi token — eski tokenlar (boshqa qurilmalardagi sessiyalar) endi ishlamaydi',
  })
  token: string;
}

export class ChangeOwnPasswordDto {
  @ApiProperty({ example: 'Str0ngP@ssw0rd' })
  @IsString()
  @IsNotEmpty()
  current_password: string;

  @ApiProperty({ example: 'N3wStr0ngP@ss', minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  new_password: string;
}

export class SendRegistrationCodeDto {
  @ApiProperty({ example: '+998901234568' })
  @Matches(UZBEK_MOBILE_PHONE_REGEX, {
    message: 'phone_number must be a valid Uzbek mobile number (+998XXXXXXXXX)',
  })
  phone_number: string;

  @ApiPropertyOptional({ enum: ['sms', 'telegram'], default: 'sms' })
  @IsOptional()
  @IsIn(['sms', 'telegram'])
  channel?: 'sms' | 'telegram';
}

export class SendCodeResponseDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ example: 300, description: 'Kod necha soniya amal qiladi' })
  expires_in: number;

  @ApiProperty({ example: 60, description: 'Qayta yuborish uchun necha soniya kutish kerak' })
  resend_in: number;

  @ApiProperty({
    example: 4,
    description: 'Kod uzunligi (hozir doim 4)',
  })
  code_length: number;

  @ApiPropertyOptional({ enum: ['sms', 'telegram'], example: 'sms' })
  channel?: 'sms' | 'telegram';

  @ApiPropertyOptional({ description: 'Raqam Telegram botga ulanganmi' })
  is_telegram_linked?: boolean;

  @ApiPropertyOptional({ example: 'edums_bot' })
  bot_username?: string | null;
}

export class SendPasswordResetCodeDto {
  @ApiProperty({ example: '+998901234568', description: 'Login telefoni' })
  @Matches(UZBEK_MOBILE_PHONE_REGEX, {
    message: 'phone_number must be a valid Uzbek mobile number (+998XXXXXXXXX)',
  })
  phone_number: string;

  @ApiPropertyOptional({ enum: ['sms', 'telegram'], default: 'sms' })
  @IsOptional()
  @IsIn(['sms', 'telegram'])
  channel?: 'sms' | 'telegram';
}

export class ResetForgottenPasswordDto {
  @ApiProperty({ example: '+998901234568' })
  @Matches(UZBEK_MOBILE_PHONE_REGEX, {
    message: 'phone_number must be a valid Uzbek mobile number (+998XXXXXXXXX)',
  })
  phone_number: string;

  @ApiProperty({ example: '1234', description: 'SMS dagi 4 xonali kod' })
  @IsString()
  @Matches(/^\d{4}$/, { message: 'code must be 4 digits' })
  code: string;

  @ApiProperty({ example: 'N3wStr0ngP@ss', minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  new_password: string;
}

/** Self-service sign-up: a new education with its first user, on a free trial. */
export class RegisterDto {
  @ApiProperty({ example: 'EDU Group', description: "O'quv markaz nomi" })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  education_name: string;

  @ApiProperty({ example: 'Ali' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  first_name: string;

  @ApiProperty({ example: 'Valiyev' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  last_name: string;

  @ApiProperty({ example: '+998901234568', description: 'Login; SMS kod shu raqamga yuborilgan' })
  @Matches(UZBEK_MOBILE_PHONE_REGEX, {
    message: 'phone_number must be a valid Uzbek mobile number (+998XXXXXXXXX)',
  })
  phone_number: string;

  @ApiProperty({ example: 'Str0ngP@ssw0rd', minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password: string;

  @ApiProperty({
    example: '1234',
    description: 'SMS dagi 4 xonali kod (test raqami uchun: 0000)',
  })
  @IsString()
  @Matches(/^\d{4}$/, { message: 'code must be 4 digits' })
  code: string;
}
