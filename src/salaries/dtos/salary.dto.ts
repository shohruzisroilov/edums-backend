import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { DATE_REGEX, MONTH_REGEX } from '../../common/constants';
import { trimToNull } from '../../common/dtos/transforms';
import { SalaryRateType } from '../entities/salary_rate.entity';

export class SetSalaryRateDto {
  @ApiProperty({ enum: SalaryRateType })
  @IsEnum(SalaryRateType)
  type: SalaryRateType;

  @ApiProperty({
    example: 3000000,
    description: "fixed va per_student — so'm; percent — 0–100",
  })
  // The 0–100 bound for percent is checked in the service: @ValidateIf would
  // switch off every other check on this field too.
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  value: number;
}

export class SalaryMonthDto {
  @ApiPropertyOptional({ example: '2026-10', description: 'Berilmasa — joriy oy' })
  @IsOptional()
  @Matches(MONTH_REGEX, { message: 'month must be YYYY-MM' })
  month?: string;
}

export class ListSalaryPayoutsDto extends SalaryMonthDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  user_id?: string;
}

export class CreateSalaryPayoutDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  user_id: string;

  @ApiProperty({ example: '2026-10', description: 'Qaysi oy uchun' })
  @Matches(MONTH_REGEX, { message: 'month must be YYYY-MM' })
  month: string;

  @ApiProperty({ example: 3000000 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  amount: number;

  @ApiPropertyOptional({ example: '2026-11-01', description: 'Berilmasa — bugun' })
  @IsOptional()
  @Matches(DATE_REGEX, { message: 'paid_at must be YYYY-MM-DD' })
  paid_at?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Transform(trimToNull)
  @IsString()
  @MaxLength(500)
  note?: string | null;
}

class PersonDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  first_name: string;

  @ApiProperty()
  last_name: string;
}

class RateDto {
  @ApiProperty({ enum: SalaryRateType })
  type: SalaryRateType;

  @ApiProperty({ example: 30 })
  value: number;
}

export class SalarySheetRowDto {
  @ApiProperty({ type: PersonDto })
  user: PersonDto;

  @ApiProperty({ type: RateDto, nullable: true })
  rate: RateDto | null;

  @ApiProperty({ example: 3, description: 'Faol guruhlari' })
  groups_count: number;

  @ApiProperty({ example: 42, description: 'Oy davomida guruhlarida oqiganlar' })
  students_count: number;

  @ApiProperty({ example: 16000000, description: 'Guruhlaridan shu oy tushgan tolovlar' })
  revenue: number;

  @ApiProperty({ example: 4800000, description: 'Stavka boyicha hisoblangan' })
  accrued: number;

  @ApiProperty({ example: 2000000 })
  paid: number;

  @ApiProperty({ example: 2800000, description: 'accrued − paid' })
  balance: number;
}

export class SalarySheetDto {
  @ApiProperty({ example: '2026-10' })
  month: string;

  @ApiProperty({ type: [SalarySheetRowDto] })
  rows: SalarySheetRowDto[];

  @ApiProperty({ example: { accrued: 12000000, paid: 8000000, balance: 4000000 } })
  totals: { accrued: number; paid: number; balance: number };
}

export class SalaryPayoutResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ type: PersonDto })
  user: PersonDto;

  @ApiProperty({ example: '2026-10' })
  month: string;

  @ApiProperty({ example: 3000000 })
  amount: number;

  @ApiProperty({ example: '2026-11-01' })
  paid_at: string;

  @ApiProperty({ nullable: true })
  note: string | null;

  @ApiProperty({ type: PersonDto, nullable: true })
  created_by: PersonDto | null;

  @ApiProperty()
  created_at: Date;
}
