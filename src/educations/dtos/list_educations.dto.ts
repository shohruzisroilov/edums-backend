import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { PaginationDto } from '../../common/dtos/pagination.dto';
import { EducationStatus } from '../entities/education.entity';

export class ListEducationsDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Nomi yoki telefon bo‘yicha qidiruv' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: EducationStatus })
  @IsOptional()
  @IsEnum(EducationStatus)
  status?: EducationStatus;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  tariff_id?: string;
}
