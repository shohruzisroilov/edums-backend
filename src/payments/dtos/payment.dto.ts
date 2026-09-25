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
import { DATE_REGEX } from '../../common/constants';
import { PaginationDto } from '../../common/dtos/pagination.dto';
import { trimToNull } from '../../common/dtos/transforms';
import { PaymentMethod } from '../entities/student_payment.entity';

export class CreateStudentPaymentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id: string;

  @ApiProperty({ format: 'uuid', description: 'Oquvchi oqigan yoki oqiyotgan guruh' })
  @IsUUID()
  group_id: string;

  @ApiProperty({ example: 400000 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  amount: number;

  @ApiPropertyOptional({ enum: PaymentMethod, default: PaymentMethod.CASH })
  @IsOptional()
  @IsEnum(PaymentMethod)
  method?: PaymentMethod;

  @ApiPropertyOptional({ example: '2026-10-05', description: 'Berilmasa — bugun' })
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

export class ListStudentPaymentsDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Oquvchi ismi' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  student_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  group_id?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Oquvchi filiali' })
  @IsOptional()
  @IsUUID()
  branch_id?: string;

  @ApiPropertyOptional({ enum: PaymentMethod })
  @IsOptional()
  @IsEnum(PaymentMethod)
  method?: PaymentMethod;

  @ApiPropertyOptional({ example: '2026-10-01' })
  @IsOptional()
  @Matches(DATE_REGEX, { message: 'from must be YYYY-MM-DD' })
  from?: string;

  @ApiPropertyOptional({ example: '2026-10-31' })
  @IsOptional()
  @Matches(DATE_REGEX, { message: 'to must be YYYY-MM-DD' })
  to?: string;
}

export class ListDebtorsDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Oquvchi ismi yoki telefoni' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  branch_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  group_id?: string;
}

class PersonDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  first_name: string;

  @ApiProperty()
  last_name: string;
}

class RefDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  name: string;
}

export class StudentPaymentResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ type: PersonDto })
  student: PersonDto;

  @ApiProperty({ type: RefDto })
  group: RefDto;

  @ApiProperty({ example: 400000 })
  amount: number;

  @ApiProperty({ enum: PaymentMethod })
  method: PaymentMethod;

  @ApiProperty({ example: '2026-10-05' })
  paid_at: string;

  @ApiProperty({ nullable: true })
  note: string | null;

  @ApiProperty({ type: PersonDto, nullable: true })
  received_by: PersonDto | null;

  @ApiProperty()
  created_at: Date;
}

export class GroupBalanceDto {
  @ApiProperty({ type: RefDto })
  group: RefDto & { status: string };

  @ApiProperty({
    example: 400000,
    nullable: true,
    description: 'Ochiq davr narxi; chiqqan bolsa null',
  })
  monthly_price: number | null;

  @ApiProperty({ example: 1200000, description: 'Hisoblangan: davrlarning oylari × oylik narx' })
  charged: number;

  @ApiProperty({ example: 800000 })
  paid: number;

  @ApiProperty({ example: -400000, description: 'paid − charged; manfiy — qarz' })
  balance: number;
}

export class StudentBalanceDto {
  @ApiProperty({ type: [GroupBalanceDto] })
  groups: GroupBalanceDto[];

  @ApiProperty({ example: 1200000 })
  charged: number;

  @ApiProperty({ example: 800000 })
  paid: number;

  @ApiProperty({ example: -400000 })
  balance: number;
}

class DebtorStudentDto extends PersonDto {
  @ApiProperty({ nullable: true })
  phone_number: string | null;

  @ApiProperty({ nullable: true })
  parent_phone: string | null;
}

export class DebtorDto {
  @ApiProperty({ type: DebtorStudentDto })
  student: DebtorStudentDto;

  @ApiProperty({ type: RefDto })
  group: RefDto;

  @ApiProperty({ example: 400000, nullable: true })
  monthly_price: number | null;

  @ApiProperty({ example: 1200000 })
  charged: number;

  @ApiProperty({ example: 800000 })
  paid: number;

  @ApiProperty({ example: 400000, description: 'Qarz (musbat son)' })
  debt: number;
}
