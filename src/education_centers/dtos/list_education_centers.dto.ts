import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { PaginationDto } from '../../common/dtos/pagination.dto';
import { EducationCenterStatus } from '../entities/education_center.entity';

export class ListEducationCentersDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Nomi yoki telefon bo‘yicha qidiruv' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: EducationCenterStatus })
  @IsOptional()
  @IsEnum(EducationCenterStatus)
  status?: EducationCenterStatus;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Faqat super admin uchun; center admin uchun tokendan olinadi',
  })
  @IsOptional()
  @IsUUID()
  education_id?: string;
}
