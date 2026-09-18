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
import { EducationCenterStatus } from '../entities/education_center.entity';

export class CreateEducationCenterDto {
  @ApiProperty({ example: 'Chilonzor filiali' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name: string;

  @ApiProperty({ example: '+998901112233' })
  @Matches(PHONE_NUMBER_REGEX, { message: 'phone_number must match +998XXXXXXXXX' })
  phone_number: string;

  @ApiPropertyOptional({ example: 'Toshkent, Chilonzor 5' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  address?: string;

  @ApiPropertyOptional({ example: '09:00 - 20:00' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  working_hours?: string;

  @ApiPropertyOptional({ enum: EducationCenterStatus, default: EducationCenterStatus.ACTIVE })
  @IsOptional()
  @IsEnum(EducationCenterStatus)
  status?: EducationCenterStatus;

  /**
   * Only a super admin may send this. A center admin's education comes from
   * the token, so it is never client-controlled — otherwise one organisation
   * could open a branch inside another.
   */
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Faqat super admin uchun; center admin uchun tokendan olinadi',
  })
  @IsOptional()
  @IsUUID()
  education_id?: string;
}
