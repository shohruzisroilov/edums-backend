import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { PaginationDto } from '../../common/dtos/pagination.dto';
import { PHONE_NUMBER_REGEX } from '../../common/constants';
import { StudentStatus } from '../entities/student.entity';

export class CreateStudentDto {
  @ApiProperty({ example: 'Sardor' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  first_name: string;

  @ApiProperty({ example: 'Rahimov' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  last_name: string;

  @ApiProperty({ example: '+998901234570' })
  @Matches(PHONE_NUMBER_REGEX, { message: 'phone_number must match +998XXXXXXXXX' })
  phone_number: string;

  @ApiPropertyOptional({ example: '2008-04-15', description: 'YYYY-MM-DD' })
  @IsOptional()
  @IsDateString()
  birth_date?: string;

  @ApiPropertyOptional({ example: 'Toshkent, Yunusobod 12' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  address?: string;

  @ApiPropertyOptional({ example: 'Rahimov Bekzod' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  parent_name?: string;

  @ApiPropertyOptional({ example: '+998901234571' })
  @IsOptional()
  @Matches(PHONE_NUMBER_REGEX, { message: 'parent_phone must match +998XXXXXXXXX' })
  parent_phone?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'POST /api/uploads qaytargan yozuv id si; null yuborilsa uziladi',
  })
  @IsOptional()
  @IsUUID()
  avatar_id?: string | null;

  @ApiPropertyOptional({ enum: StudentStatus, default: StudentStatus.ACTIVE })
  @IsOptional()
  @IsEnum(StudentStatus)
  status?: StudentStatus;

  /**
   * A student is enrolled into a group, and the group is what says which
   * branch they study at — so there is no branch field here to disagree with
   * it. The group is checked against the branches the actor covers, which is
   * what stops anyone enrolling into a branch that is not theirs.
   */
  @ApiProperty({
    format: 'uuid',
    description: 'Oquvchi qoshiladigan guruh; filial shu guruhdan aniqlanadi',
  })
  @IsUUID()
  group_id: string;
}

/**
 * group_id stays editable: moving a student between groups is ordinary work.
 * The service refuses a group in another branch — that is a transfer, not an
 * edit, and it would silently move the student out of their branch.
 */
export class UpdateStudentDto extends PartialType(CreateStudentDto) {}

export class ListStudentsDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Ism, familiya yoki telefon boyicha qidiruv' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: StudentStatus })
  @IsOptional()
  @IsEnum(StudentStatus)
  status?: StudentStatus;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Bitta filial boyicha filter — faqat hisob qamraydigan filiallardan biri bolishi mumkin',
  })
  @IsOptional()
  @IsUUID()
  education_center_id?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Bitta guruh boyicha filter' })
  @IsOptional()
  @IsUUID()
  group_id?: string;

  @ApiPropertyOptional({ description: 'Tugilgan sana shu sanadan keyin' })
  @IsOptional()
  @IsDateString()
  @Transform(({ value }) => value || undefined)
  birth_date_from?: string;
}
