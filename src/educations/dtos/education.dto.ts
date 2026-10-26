import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { PHONE_NUMBER_REGEX } from '../../common/constants';
import { PaginationDto } from '../../common/dtos/pagination.dto';
import { UserProfileDto } from '../../users/dtos/user.dto';
import { EducationStatus } from '../entities/education.entity';
import { NULL_IS_A_VALUE } from '../../common/dtos/partial';

export class CreateEducationDto {
  @ApiProperty({ example: 'EDU Group' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name: string;

  @ApiProperty({ example: '+998901112233' })
  @Matches(PHONE_NUMBER_REGEX, { message: 'phone_number must match +998XXXXXXXXX' })
  phone_number: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'POST /api/uploads qaytargan yozuv id si; null yuborilsa uziladi',
  })
  @IsOptional()
  @IsUUID()
  logo_id?: string | null;

  @ApiPropertyOptional({ enum: EducationStatus, default: EducationStatus.ACTIVE })
  @IsOptional()
  @IsEnum(EducationStatus)
  status?: EducationStatus;
}

export class UpdateEducationDto extends PartialType(CreateEducationDto, NULL_IS_A_VALUE) {}

export class ListEducationsDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Nomi yoki telefon bo‘yicha qidiruv' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: EducationStatus })
  @IsOptional()
  @IsEnum(EducationStatus)
  status?: EducationStatus;
}

/**
 * The education's first user. The education comes from the route and the
 * Owner role is attached automatically, so neither is part of the body.
 */
export class CreateEducationOwnerDto extends OmitType(UserProfileDto, ['avatar_id'] as const) {}

export class UpdateEducationOwnerDto extends PartialType(
  OmitType(UserProfileDto, ['avatar_id', 'password'] as const),
  NULL_IS_A_VALUE,
) {
  @ApiPropertyOptional({ description: 'false — foydalanuvchi tizimga kira olmaydi' })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}
