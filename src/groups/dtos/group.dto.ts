import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import {
  ArrayNotEmpty,
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { PaginationDto } from '../../common/dtos/pagination.dto';
import { GroupStatus, Weekday } from '../entities/group.entity';

/** HH:MM, 24-hour. Postgres stores it as `time`, so seconds are not required. */
export const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export class CreateGroupDto {
  @ApiProperty({ example: 'IELTS-7 kechki' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name: string;

  @ApiProperty({ format: 'uuid', description: 'Tashkilotning kurslaridan biri' })
  @IsUUID()
  course_id: string;

  @ApiProperty({
    enum: Weekday,
    isArray: true,
    example: [Weekday.MONDAY, Weekday.WEDNESDAY, Weekday.FRIDAY],
    description: 'Kamida bitta kun',
  })
  @IsArray()
  @ArrayNotEmpty()
  @IsEnum(Weekday, { each: true })
  weekdays: Weekday[];

  @ApiProperty({ example: '14:00' })
  @Matches(TIME_REGEX, { message: 'start_time HH:MM formatida bolishi kerak' })
  start_time: string;

  @ApiProperty({ example: '16:00' })
  @Matches(TIME_REGEX, { message: 'end_time HH:MM formatida bolishi kerak' })
  end_time: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Shu filialdagi teacher' })
  @IsOptional()
  @IsUUID()
  teacher_id?: string | null;

  @ApiPropertyOptional({ example: 'Room 101' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  room?: string;

  @ApiPropertyOptional({ enum: GroupStatus, default: GroupStatus.ACTIVE })
  @IsOptional()
  @IsEnum(GroupStatus)
  status?: GroupStatus;

  /**
   * Required whenever the actor covers more than one branch. With exactly one
   * branch it is implied, and it is always checked against the branches the
   * actor really covers.
   */
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Bir nechta filiali bolsa majburiy, bitta bolsa avtomatik aniqlanadi',
  })
  @IsOptional()
  @IsUUID()
  education_center_id?: string;
}

/**
 * education_center_id is omitted: moving a group to another branch would move
 * its students with it, which is a transfer rather than an edit.
 */
export class UpdateGroupDto extends PartialType(
  OmitType(CreateGroupDto, ['education_center_id'] as const),
) {}

export class ListGroupsDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Guruh nomi boyicha qidiruv' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: GroupStatus })
  @IsOptional()
  @IsEnum(GroupStatus)
  status?: GroupStatus;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  course_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  teacher_id?: string;

  @ApiPropertyOptional({ enum: Weekday, description: 'Shu kuni darsi bor guruhlar' })
  @IsOptional()
  @IsEnum(Weekday)
  weekday?: Weekday;

  @ApiPropertyOptional({ format: 'uuid', description: 'Bitta filial boyicha filter' })
  @IsOptional()
  @IsUUID()
  education_center_id?: string;
}
