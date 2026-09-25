import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsIn,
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
import { ExpenseCategory } from '../entities/expense.entity';

/** `salary` is not here: salary expenses are written by paying a salary. */
export const MANUAL_EXPENSE_CATEGORIES = Object.values(ExpenseCategory).filter(
  (category) => category !== ExpenseCategory.SALARY,
);

export class CreateExpenseDto {
  @ApiProperty({ enum: MANUAL_EXPENSE_CATEGORIES, description: 'Oylik — oyliklar sahifasidan' })
  @IsIn(MANUAL_EXPENSE_CATEGORIES)
  category: ExpenseCategory;

  @ApiProperty({ example: 5000000 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  amount: number;

  @ApiPropertyOptional({ example: '2026-10-01', description: 'Berilmasa — bugun' })
  @IsOptional()
  @Matches(DATE_REGEX, { message: 'spent_at must be YYYY-MM-DD' })
  spent_at?: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  branch_id?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Transform(trimToNull)
  @IsString()
  @MaxLength(500)
  note?: string | null;
}

export class ListExpensesDto extends PaginationDto {
  @ApiPropertyOptional({ enum: ExpenseCategory })
  @IsOptional()
  @IsEnum(ExpenseCategory)
  category?: ExpenseCategory;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  branch_id?: string;

  @ApiPropertyOptional({ example: '2026-10-01' })
  @IsOptional()
  @Matches(DATE_REGEX, { message: 'from must be YYYY-MM-DD' })
  from?: string;

  @ApiPropertyOptional({ example: '2026-10-31' })
  @IsOptional()
  @Matches(DATE_REGEX, { message: 'to must be YYYY-MM-DD' })
  to?: string;
}

export class ExpenseResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ enum: ExpenseCategory })
  category: ExpenseCategory;

  @ApiProperty({ example: 5000000 })
  amount: number;

  @ApiProperty({ example: '2026-10-01' })
  spent_at: string;

  @ApiProperty({ nullable: true })
  branch: { id: string; name: string } | null;

  @ApiProperty({ nullable: true })
  note: string | null;

  @ApiProperty({ description: 'Oylik tolovidan yaratilgan — alohida ochirilmaydi' })
  is_salary_payout: boolean;

  @ApiProperty({ nullable: true })
  created_by: { id: string; first_name: string; last_name: string } | null;

  @ApiProperty()
  created_at: Date;
}
