import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationDto } from '../../common/dtos/pagination.dto';
import { CourseStatus } from '../entities/course.entity';

export class CreateCourseDto {
  @ApiProperty({ example: 'IELTS' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name: string;

  @ApiPropertyOptional({ example: 'Umumiy IELTS tayyorgarligi' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: 6, description: 'Oyda' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(120)
  duration_months?: number;

  @ApiPropertyOptional({ example: 600000, description: 'Oylik narx' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  price?: number;

  @ApiPropertyOptional({ example: 'Intermediate' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  level?: string;

  @ApiPropertyOptional({ enum: CourseStatus, default: CourseStatus.ACTIVE })
  @IsOptional()
  @IsEnum(CourseStatus)
  status?: CourseStatus;

  /**
   * Only a super admin may send this. For staff the organisation comes from
   * the token, so a course can never be filed under someone else.
   */
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Faqat super admin uchun; xodimlar uchun tokendan olinadi',
  })
  @IsOptional()
  @IsUUID()
  education_id?: string;
}

export class UpdateCourseDto extends PartialType(
  OmitType(CreateCourseDto, ['education_id'] as const),
) {}

export class ListCoursesDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Nomi boyicha qidiruv' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: CourseStatus })
  @IsOptional()
  @IsEnum(CourseStatus)
  status?: CourseStatus;

  @ApiPropertyOptional({ format: 'uuid', description: 'Faqat super admin uchun' })
  @IsOptional()
  @IsUUID()
  education_id?: string;
}
