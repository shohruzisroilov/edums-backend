import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class PaginationDto {
  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 200 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit: number = 20;

  @ApiPropertyOptional({ default: 0, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset: number = 0;

  @ApiPropertyOptional({
    description: 'Saralash maydoni (masalan, name, created_at, amount, status)',
  })
  @IsOptional()
  @IsString()
  sort_by?: string;

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'asc' })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.toLowerCase() : value))
  @IsIn(['asc', 'desc'])
  order?: 'asc' | 'desc';

  @ApiPropertyOptional({ enum: ['asc', 'desc'] })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.toLowerCase() : value))
  @IsIn(['asc', 'desc'])
  sort_order?: 'asc' | 'desc';
}

export function resolveOrder(
  dto: { order?: string; sort_order?: string },
  defaultOrder: 'ASC' | 'DESC' = 'ASC',
): 'ASC' | 'DESC' {
  const value = dto.order ?? dto.sort_order;
  if (!value) return defaultOrder;
  return value.toLowerCase() === 'desc' ? 'DESC' : 'ASC';
}

export interface PaginatedResult<T> {
  success: true;
  data: T[];
  count: number;
  limit: number;
  offset: number;
}

export function paginated<T>(
  data: T[],
  count: number,
  { limit, offset }: PaginationDto,
): PaginatedResult<T> {
  return { success: true, data, count, limit, offset };
}
