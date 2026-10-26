import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsNumber, IsOptional, IsUUID, Matches, Min } from 'class-validator';
import { DATE_REGEX } from '../../common/constants';

export class EnrollStudentDto {
  @ApiProperty({ format: 'uuid', description: 'Markazning faol oquvchisi' })
  @IsUUID()
  student_id: string;

  @ApiPropertyOptional({ example: '2026-10-01', description: 'Berilmasa — bugun' })
  @IsOptional()
  @Matches(DATE_REGEX, { message: 'joined_at must be YYYY-MM-DD' })
  joined_at?: string;

  @ApiPropertyOptional({
    example: 360000,
    description: 'Shu oquvchi uchun oylik narx (chegirma); berilmasa — guruh narxi',
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  monthly_price?: number;

  @ApiPropertyOptional({
    example: 240000,
    description: 'Birinchi oy uchun darsbay mutanosib narx (null bolsa — monthly_price olinadi)',
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  first_month_price?: number;
}

/** Leaving is setting `left_at`; there is no way back — rejoining opens a new stay. */
export class UpdateEnrollmentDto {
  @ApiPropertyOptional({ example: '2026-10-01' })
  @IsOptional()
  @Matches(DATE_REGEX, { message: 'joined_at must be YYYY-MM-DD' })
  joined_at?: string;

  @ApiPropertyOptional({ example: '2026-12-31', description: 'Guruhdan chiqqan kun' })
  @IsOptional()
  @Matches(DATE_REGEX, { message: 'left_at must be YYYY-MM-DD' })
  left_at?: string;

  @ApiPropertyOptional({ example: 360000 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  monthly_price?: number;

  @ApiPropertyOptional({ example: 240000, nullable: true })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  first_month_price?: number | null;
}

export class ListEnrollmentsDto {
  @ApiPropertyOptional({ description: 'true — chiqib ketganlar ham' })
  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean()
  include_left?: boolean;
}

class EnrollmentStudentDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  first_name: string;

  @ApiProperty()
  last_name: string;

  @ApiProperty({ nullable: true })
  phone_number: string | null;

  @ApiProperty({ nullable: true })
  parent_phone: string | null;
}

class EnrollmentGroupDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ example: 'active' })
  status: string;
}

export class EnrollmentResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ type: EnrollmentGroupDto })
  group: EnrollmentGroupDto;

  @ApiProperty({ type: EnrollmentStudentDto })
  student: EnrollmentStudentDto;

  @ApiProperty({ example: '2026-10-01' })
  joined_at: string;

  @ApiProperty({ example: null, nullable: true })
  left_at: string | null;

  @ApiProperty({ example: 400000 })
  monthly_price: number;

  @ApiProperty({ example: null, nullable: true })
  first_month_price: number | null;
}
