import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PHONE_NUMBER_REGEX } from '../../common/constants';
import { PaginationDto } from '../../common/dtos/pagination.dto';
import { trim } from '../../common/dtos/transforms';
import { NULL_IS_A_VALUE } from '../../common/dtos/partial';

/** Name, phone and picture — what every kind of account creation shares. */
export class UserProfileDto {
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

  @ApiProperty({ example: '+998901234568', description: 'Login identifikatori' })
  @Matches(PHONE_NUMBER_REGEX, { message: 'phone_number must match +998XXXXXXXXX' })
  phone_number: string;

  @ApiProperty({ example: 'Str0ngP@ssw0rd', minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password: string;

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    description: 'POST /api/uploads qaytargan yozuv id si; null yuborilsa uziladi',
  })
  @IsOptional()
  @IsUUID()
  avatar_id?: string | null;
}

export class CreateUserDto extends UserProfileDto {
  @ApiProperty({
    type: [String],
    format: 'uuid',
    description: 'Kamida bitta rol. Faqat shu markazning rollari.',
  })
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID(undefined, { each: true })
  role_ids: string[];
}

/**
 * The password has its own endpoint (PATCH /users/:id/password), so that an
 * ordinary profile edit can never change it by accident.
 */
export class UpdateUserDto extends PartialType(
  OmitType(CreateUserDto, ['password'] as const),
  NULL_IS_A_VALUE,
) {
  @ApiPropertyOptional({ description: 'false — foydalanuvchi tizimga kira olmaydi' })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

export class ListUsersDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Ism, familiya yoki telefon boyicha qidiruv' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Shu rolga ega foydalanuvchilar' })
  @IsOptional()
  @IsUUID()
  role_id?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean()
  is_active?: boolean;
}

/** An entry of GET /users/options. */
export class UserOptionDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Ali' })
  first_name: string;

  @ApiProperty({ example: 'Valiyev' })
  last_name: string;
}

/**
 * Setting a new password, not revealing the old one: passwords are stored as
 * bcrypt hashes and are never selected on read, so there is nothing to show.
 */
export class ResetPasswordDto {
  @ApiProperty({ example: 'N3wStr0ngP@ss', minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password: string;
}
