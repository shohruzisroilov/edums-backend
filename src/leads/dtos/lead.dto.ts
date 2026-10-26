import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { PHONE_NUMBER_REGEX } from '../../common/constants';
import { PaginationDto } from '../../common/dtos/pagination.dto';
import { trim, trimToNull } from '../../common/dtos/transforms';
import { LeadSource, LeadStatus } from '../entities/lead.entity';
import { NULL_IS_A_VALUE } from '../../common/dtos/partial';

/** `won` is left out: it is reached only by converting the lead into a student. */
export const EDITABLE_LEAD_STATUSES = [
  LeadStatus.NEW,
  LeadStatus.CONTACTED,
  LeadStatus.TRIAL,
  LeadStatus.LOST,
] as const;

export class CreateLeadDto {
  @ApiProperty({ example: 'Aziz' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  first_name: string;

  @ApiPropertyOptional({ example: 'Karimov', nullable: true })
  @IsOptional()
  @Transform(trimToNull)
  @IsString()
  @MaxLength(100)
  last_name?: string | null;

  @ApiProperty({ example: '+998901112233' })
  @Matches(PHONE_NUMBER_REGEX, { message: 'phone_number must match +998XXXXXXXXX' })
  phone_number: string;

  @ApiPropertyOptional({ enum: LeadSource, default: LeadSource.OTHER })
  @IsOptional()
  @IsEnum(LeadSource)
  source?: LeadSource;

  @ApiPropertyOptional({
    enum: EDITABLE_LEAD_STATUSES,
    default: LeadStatus.NEW,
    description: 'won — faqat /convert orqali',
  })
  @IsOptional()
  @IsIn(EDITABLE_LEAD_STATUSES, { message: 'status must be one of: new, contacted, trial, lost' })
  status?: LeadStatus;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  branch_id?: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true, description: 'Qiziqqan kursi' })
  @IsOptional()
  @IsUUID()
  course_id?: string | null;

  @ApiPropertyOptional({
    example: '2026-10-15',
    nullable: true,
    description: 'Keyingi qongiroq sanasi (YYYY-MM-DD)',
  })
  @IsOptional()
  @Transform(trimToNull)
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'next_call_date must be YYYY-MM-DD' })
  next_call_date?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Transform(trimToNull)
  @IsString()
  @MaxLength(2000)
  note?: string | null;
}

export class UpdateLeadDto extends PartialType(CreateLeadDto, NULL_IS_A_VALUE) {}

export class ListLeadsDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Ism yoki telefon' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: LeadStatus })
  @IsOptional()
  @IsEnum(LeadStatus)
  status?: LeadStatus;

  @ApiPropertyOptional({ enum: LeadSource })
  @IsOptional()
  @IsEnum(LeadSource)
  source?: LeadSource;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  branch_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  course_id?: string;
}

export class ConvertLeadDto {
  @ApiProperty({ format: 'uuid', description: 'Oquvchi filiali (faol)' })
  @IsUUID()
  branch_id: string;

  @ApiPropertyOptional({ example: 'Aziz', description: 'Berilmasa — lid ismi' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  first_name?: string;

  @ApiProperty({ example: 'Karimov' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  last_name: string;

  @ApiPropertyOptional({ example: '+998901112233', description: 'Berilmasa — lid telefoni' })
  @IsOptional()
  @Matches(PHONE_NUMBER_REGEX, { message: 'phone_number must match +998XXXXXXXXX' })
  phone_number?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Transform(trimToNull)
  @IsString()
  @MaxLength(150)
  parent_name?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Transform(trimToNull)
  @Matches(PHONE_NUMBER_REGEX, { message: 'parent_phone must match +998XXXXXXXXX' })
  parent_phone?: string | null;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Darhol shu guruhga qoshish (students.update ruxsati kerak)',
  })
  @IsOptional()
  @IsUUID()
  group_id?: string;

  @ApiPropertyOptional({ example: 360000, description: 'Guruhdagi oylik narx (chegirma)' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  monthly_price?: number;

  @ApiPropertyOptional({
    example: 240000,
    description: 'Birinchi oy uchun darsbay mutanosib narx (oy o‘rtasida qo‘shilganda)',
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  first_month_price?: number;
}

class RefDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  name: string;
}

class LeadStudentDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  first_name: string;

  @ApiProperty()
  last_name: string;
}

export class LeadResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  first_name: string;

  @ApiProperty({ nullable: true })
  last_name: string | null;

  @ApiProperty()
  phone_number: string;

  @ApiProperty({ enum: LeadSource })
  source: LeadSource;

  @ApiProperty({ enum: LeadStatus })
  status: LeadStatus;

  @ApiProperty({ type: RefDto, nullable: true })
  branch: RefDto | null;

  @ApiProperty({ type: RefDto, nullable: true })
  course: RefDto | null;

  @ApiProperty({ nullable: true })
  next_call_date: string | null;

  @ApiProperty({ nullable: true })
  note: string | null;

  @ApiProperty({ type: LeadStudentDto, nullable: true, description: 'Aylantirilgan oquvchi' })
  student: LeadStudentDto | null;

  @ApiProperty()
  created_at: Date;

  @ApiProperty()
  updated_at: Date;
}

export class LeadStatsDto {
  @ApiProperty({ example: 12 })
  new: number;

  @ApiProperty({ example: 5 })
  contacted: number;

  @ApiProperty({ example: 3 })
  trial: number;

  @ApiProperty({ example: 7 })
  won: number;

  @ApiProperty({ example: 2 })
  lost: number;
}
