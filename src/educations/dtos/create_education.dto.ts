import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { PHONE_NUMBER_REGEX } from '../../common/constants';
import { EducationStatus } from '../entities/education.entity';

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

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  tariff_id?: string;
}
