import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { DATE_REGEX, PHONE_NUMBER_REGEX } from '../../common/constants';
import { PaginationDto } from '../../common/dtos/pagination.dto';
import { trim, trimToNull } from '../../common/dtos/transforms';
import { StudentStatus } from '../entities/student.entity';
import { NULL_IS_A_VALUE } from '../../common/dtos/partial';

export class CreateStudentDto {
  @ApiProperty({ format: 'uuid', description: 'Faol filial' })
  @IsUUID()
  branch_id: string;

  @ApiProperty({ example: 'Aziz' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  first_name: string;

  @ApiProperty({ example: 'Karimov' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  last_name: string;

  @ApiPropertyOptional({
    example: '+998901112233',
    nullable: true,
    description: 'Oquvchi yoki ota-ona telefonidan kamida bittasi shart',
  })
  @IsOptional()
  @Transform(trimToNull)
  @Matches(PHONE_NUMBER_REGEX, { message: 'phone_number must match +998XXXXXXXXX' })
  phone_number?: string | null;

  @ApiPropertyOptional({ example: 'Karimova Dilnoza', nullable: true })
  @IsOptional()
  @Transform(trimToNull)
  @IsString()
  @MaxLength(150)
  parent_name?: string | null;

  @ApiPropertyOptional({ example: '+998901112244', nullable: true })
  @IsOptional()
  @Transform(trimToNull)
  @Matches(PHONE_NUMBER_REGEX, { message: 'parent_phone must match +998XXXXXXXXX' })
  parent_phone?: string | null;

  @ApiPropertyOptional({ example: '2012-05-17', nullable: true })
  @IsOptional()
  @Transform(trimToNull)
  @Matches(DATE_REGEX, { message: 'birth_date must be YYYY-MM-DD' })
  birth_date?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Transform(trimToNull)
  @IsString()
  @MaxLength(2000)
  note?: string | null;

  @ApiPropertyOptional({ enum: StudentStatus, default: StudentStatus.ACTIVE })
  @IsOptional()
  @IsEnum(StudentStatus)
  status?: StudentStatus;
}

export class UpdateStudentDto extends PartialType(CreateStudentDto, NULL_IS_A_VALUE) {}

export class ListStudentsDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Ism, familiya, telefon yoki ota-ona telefoni' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  branch_id?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Shu guruhda hozir oqiyotganlar' })
  @IsOptional()
  @IsUUID()
  group_id?: string;

  @ApiPropertyOptional({ enum: StudentStatus })
  @IsOptional()
  @IsEnum(StudentStatus)
  status?: StudentStatus;
}

class RefDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  name: string;
}

export class StudentResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ type: RefDto })
  branch: RefDto;

  @ApiProperty()
  first_name: string;

  @ApiProperty()
  last_name: string;

  @ApiProperty({ nullable: true })
  phone_number: string | null;

  @ApiProperty({ nullable: true })
  parent_name: string | null;

  @ApiProperty({ nullable: true })
  parent_phone: string | null;

  @ApiProperty({ nullable: true })
  birth_date: string | null;

  @ApiProperty({ nullable: true })
  note: string | null;

  @ApiProperty({ enum: StudentStatus })
  status: StudentStatus;

  @ApiProperty({ type: [RefDto], description: 'Hozir oqiyotgan guruhlari' })
  groups: RefDto[];

  @ApiPropertyOptional({
    example: -400000,
    description:
      'Faqat royxatda va payments.view bolsa: tolangan − hisoblangan, barcha guruhlar ' +
      'boyicha. Manfiy — qarz.',
  })
  balance?: number;

  @ApiProperty()
  created_at: Date;

  @ApiProperty()
  updated_at: Date;
}
