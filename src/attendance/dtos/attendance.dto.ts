import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsUUID,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { DATE_REGEX, MONTH_REGEX } from '../../common/constants';
import { AttendanceStatus } from '../entities/attendance.entity';

/** Lessons a group may hold on one day, each marked on its own. */
const MAX_LESSONS_PER_DAY = 10;

export class AttendanceRecordDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id: string;

  @ApiProperty({ enum: AttendanceStatus })
  @IsEnum(AttendanceStatus)
  status: AttendanceStatus;
}

export class MarkAttendanceDto {
  @ApiPropertyOptional({
    example: 1,
    minimum: 1,
    maximum: MAX_LESSONS_PER_DAY,
    description: 'Nechanchi dars (kuniga bittadan ortiq dars bo`lsa)',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_LESSONS_PER_DAY)
  lesson_order?: number;

  @ApiProperty({ example: '2026-10-05', description: 'Bugun yoki otgan kun' })
  @Matches(DATE_REGEX, { message: 'date must be YYYY-MM-DD' })
  date: string;

  @ApiProperty({ type: [AttendanceRecordDto] })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => AttendanceRecordDto)
  records: AttendanceRecordDto[];
}

export class AttendanceMonthDto {
  @ApiPropertyOptional({ example: '2026-10', description: 'Berilmasa — joriy oy' })
  @IsOptional()
  @Matches(MONTH_REGEX, { message: 'month must be YYYY-MM' })
  month?: string;
}

class PersonDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  first_name: string;

  @ApiProperty()
  last_name: string;
}

/** One stay of the student in the group that touches the month. */
export class AttendanceStayDto {
  @ApiProperty({ example: '2026-10-15' })
  joined_at: string;

  @ApiProperty({ example: null, nullable: true })
  left_at: string | null;
}

export class AttendanceLessonRecordDto {
  @ApiProperty({ enum: AttendanceStatus })
  status: AttendanceStatus;

  @ApiProperty({ example: 1 })
  order: number;
}

export class GroupAttendanceRowDto {
  @ApiProperty({ type: PersonDto })
  student: PersonDto;

  @ApiProperty({
    type: [AttendanceStayDto],
    description: 'Shu oyga tegadigan davrlari — belgi faqat shu kunlarga qoyiladi',
  })
  stays: AttendanceStayDto[];

  @ApiProperty({
    example: { '2026-10-05': [{ status: 'present', order: 1 }] },
    description: 'Sana → darslar ro`yxati',
  })
  records: Record<string, AttendanceLessonRecordDto[]>;
}

export class GroupAttendanceDto {
  @ApiProperty({ example: '2026-10' })
  month: string;

  @ApiProperty({
    example: ['2026-10-05', '2026-10-07'],
    description: 'Oydagi dars kunlari — guruh hafta kunlari va sanalari boyicha',
  })
  lesson_dates: string[];

  @ApiProperty({ type: [GroupAttendanceRowDto], description: 'Shu oyda guruhda bolganlar' })
  students: GroupAttendanceRowDto[];
}

class StudentAttendanceRecordDto {
  @ApiProperty({ example: '2026-10-05' })
  date: string;

  @ApiProperty()
  group: { id: string; name: string };

  @ApiProperty({ enum: AttendanceStatus })
  status: AttendanceStatus;
}

export class StudentAttendanceDto {
  @ApiProperty({ example: '2026-10' })
  month: string;

  @ApiProperty({ type: [StudentAttendanceRecordDto] })
  records: StudentAttendanceRecordDto[];

  @ApiProperty({ example: { present: 10, absent: 1, late: 2, excused: 0 } })
  summary: Record<AttendanceStatus, number>;
}
