import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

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
