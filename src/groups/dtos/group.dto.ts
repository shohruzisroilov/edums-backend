import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { DATE_REGEX, TIME_REGEX } from '../../common/constants';
import { PaginationDto } from '../../common/dtos/pagination.dto';
import { trim } from '../../common/dtos/transforms';
import { GroupStatus } from '../entities/group.entity';
import { NULL_IS_A_VALUE } from '../../common/dtos/partial';

export class CreateGroupDto {
  @ApiProperty({ example: 'IELTS-1 (Du-Chor-Ju 14:00)' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name: string;

  @ApiProperty({ format: 'uuid', description: 'Faol kurs' })
  @IsUUID()
  course_id: string;

  @ApiProperty({ format: 'uuid', description: 'Faol filial' })
  @IsUUID()
  branch_id: string;

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    description: 'Markazning faol foydalanuvchisi',
  })
  @IsOptional()
  @IsUUID()
  teacher_id?: string | null;

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    description: 'Guruh filialidagi faol xona',
  })
  @IsOptional()
  @IsUUID()
  room_id?: string | null;

  @ApiPropertyOptional({ example: 400000, description: 'Oylik narx; berilmasa — kurs narxi' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  price?: number;

  @ApiProperty({ example: '2026-10-01' })
  @Matches(DATE_REGEX, { message: 'start_date must be YYYY-MM-DD' })
  start_date: string;

  @ApiPropertyOptional({ example: '2026-12-31', nullable: true })
  @IsOptional()
  @Matches(DATE_REGEX, { message: 'end_date must be YYYY-MM-DD' })
  end_date?: string | null;

  @ApiProperty({ example: [1, 3, 5], description: 'Hafta kunlari: 1 — dushanba … 7 — yakshanba' })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(7)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(7, { each: true })
  lesson_days: number[];

  @ApiProperty({ example: '14:00' })
  @Matches(TIME_REGEX, { message: 'lesson_start must be HH:MM' })
  lesson_start: string;

  @ApiProperty({ example: '15:30' })
  @Matches(TIME_REGEX, { message: 'lesson_end must be HH:MM' })
  lesson_end: string;

  @ApiPropertyOptional({ enum: GroupStatus, default: GroupStatus.ACTIVE })
  @IsOptional()
  @IsEnum(GroupStatus)
  status?: GroupStatus;
}

export class UpdateGroupDto extends PartialType(CreateGroupDto, NULL_IS_A_VALUE) {}

export class ListGroupsDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Nomi boyicha qidiruv' })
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
  course_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  teacher_id?: string;

  @ApiPropertyOptional({ enum: GroupStatus })
  @IsOptional()
  @IsEnum(GroupStatus)
  status?: GroupStatus;
}

export class ScheduleQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  branch_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  teacher_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  room_id?: string;
}

class GroupRefDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  name: string;
}

class GroupRoomDto extends GroupRefDto {
  @ApiProperty({
    example: 14,
    nullable: true,
    description: 'Xona sigimi — guruh tolganini korsatish uchun',
  })
  capacity: number | null;
}

class GroupTeacherDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  first_name: string;

  @ApiProperty()
  last_name: string;
}

export class GroupResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ type: GroupRefDto })
  course: GroupRefDto;

  @ApiProperty({ type: GroupRefDto })
  branch: GroupRefDto;

  @ApiProperty({ type: GroupTeacherDto, nullable: true })
  teacher: GroupTeacherDto | null;

  @ApiProperty({ type: GroupRoomDto, nullable: true })
  room: GroupRoomDto | null;

  @ApiProperty({ example: 400000 })
  price: number;

  @ApiProperty({ example: '2026-10-01' })
  start_date: string;

  @ApiProperty({ example: '2026-12-31', nullable: true })
  end_date: string | null;

  @ApiProperty({ example: [1, 3, 5] })
  lesson_days: number[];

  @ApiProperty({ example: '14:00' })
  lesson_start: string;

  @ApiProperty({ example: '15:30' })
  lesson_end: string;

  @ApiProperty({ enum: GroupStatus })
  status: GroupStatus;

  @ApiProperty({ example: 12, description: 'Hozir oqiyotgan oquvchilar soni' })
  students_count: number;

  @ApiProperty()
  created_at: Date;

  @ApiProperty()
  updated_at: Date;
}
