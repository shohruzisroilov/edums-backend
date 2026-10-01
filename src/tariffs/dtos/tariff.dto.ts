import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { NULL_IS_A_VALUE } from '../../common/dtos/partial';

export class CreateTariffDto {
  @ApiProperty({ example: 'Standart' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional({ example: 'Kichik markazlar uchun', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string | null;

  @ApiProperty({ example: 300000 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  price: number;

  @ApiProperty({ example: 30 })
  @IsInt()
  @Min(1)
  @Max(3650)
  duration_days: number;

  @ApiPropertyOptional({ example: 100, nullable: true, description: 'null — cheksiz' })
  @IsOptional()
  @IsInt()
  @Min(1)
  max_students?: number | null;

  @ApiPropertyOptional({ example: null, nullable: true })
  @IsOptional()
  @IsInt()
  max_users?: number | null;

  @ApiPropertyOptional({
    example: 15,
    nullable: true,
    description: 'Yillik chegirma (%), 0–90; null — tarif yillik sotilmaydi',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(90)
  yearly_discount_percent?: number | null;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @IsInt()
  sort_order?: number;
}

export class UpdateTariffDto extends PartialType(CreateTariffDto, NULL_IS_A_VALUE) {}
