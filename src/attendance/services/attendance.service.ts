import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Repository } from 'typeorm';
import { ActorAccess } from '../../common/types/auth.types';
import {
  businessDate,
  businessMonth,
  isoWeekday,
  monthEnd,
  monthStart,
} from '../../common/utils/dates';
import { GroupEntity } from '../../groups/entities/group.entity';
import { GroupsService, seesAll } from '../../groups/services/groups.service';
import { EnrollmentEntity } from '../../students/entities/enrollment.entity';
import { StudentsService } from '../../students/services/students.service';
import {
  GroupAttendanceDto,
  GroupAttendanceRowDto,
  MarkAttendanceDto,
  StudentAttendanceDto,
} from '../dtos/attendance.dto';
import { AttendanceEntity, AttendanceStatus } from '../entities/attendance.entity';

/** The group's lesson days within the month, inside its start and end dates. */
export function lessonDates(group: GroupEntity, month: string): string[] {
  const last = Number(monthEnd(month).slice(8));
  const dates: string[] = [];

  for (let day = 1; day <= last; day += 1) {
    const date = `${month}-${String(day).padStart(2, '0')}`;

    if (
      group.lesson_days.includes(isoWeekday(date)) &&
      date >= group.start_date &&
      (!group.end_date || date <= group.end_date)
    ) {
      dates.push(date);
    }
  }

  return dates;
}

@Injectable()
export class AttendanceService {
  constructor(
    @InjectRepository(AttendanceEntity)
    private readonly attendance_repository: Repository<AttendanceEntity>,
    @InjectRepository(EnrollmentEntity)
    private readonly enrollment_repository: Repository<EnrollmentEntity>,
    private readonly groups_service: GroupsService,
    private readonly students_service: StudentsService,
  ) {}

  /** The month's register: lesson dates across, the month's students down. */
  async getGroupMonth(
    group_id: string,
    month: string = businessMonth(),
    access: ActorAccess,
  ): Promise<GroupAttendanceDto> {
    const group = await this.groups_service.findEntity(group_id, access, ['attendance.view']);
    const from = monthStart(month);
    const to = monthEnd(month);

    const [enrollments, records] = await Promise.all([
      this.enrollment_repository
        .createQueryBuilder('gs')
        .innerJoinAndSelect('gs.student', 'student')
        .where('gs.group_id = :group_id', { group_id })
        .andWhere('gs.joined_at <= :to', { to })
        .andWhere('(gs.left_at IS NULL OR gs.left_at >= :from)', { from })
        .orderBy('student.last_name', 'ASC')
        .addOrderBy('student.first_name', 'ASC')
        .getMany(),
      this.attendance_repository.find({
        where: { group_id, date: Between(from, to) },
        order: { date: 'ASC', lesson_order: 'ASC' },
      }),
    ]);

    // Two stays in one month are still one row; the stays say on which days
    // the student can be marked (mark() refuses the others).
    const rows = new Map<string, GroupAttendanceRowDto>();
    for (const { student, joined_at, left_at } of enrollments) {
      const row = rows.get(student.id) ?? {
        student: {
          id: student.id,
          first_name: student.first_name,
          last_name: student.last_name,
        },
        stays: [],
        records: {},
      };
      row.stays.push({ joined_at, left_at });
      rows.set(student.id, row);
    }
    for (const record of records) {
      const row = rows.get(record.student_id);
      if (row) {
        if (!row.records[record.date]) {
          row.records[record.date] = [];
        }
        row.records[record.date].push({ status: record.status, order: record.lesson_order });
      }
    }

    return { month, lesson_dates: lessonDates(group, month), students: [...rows.values()] };
  }

  /**
   * Marks (or re-marks) one day. Not in the future, not before the group
   * started, and only students who were in the group on that day.
   */
  async mark(
    group_id: string,
    dto: MarkAttendanceDto,
    access: ActorAccess,
  ): Promise<{ saved: number; group: GroupEntity; absent_student_ids: string[] }> {
    // attendance.mark_own reaches only the groups the caller teaches.
    const group = await this.groups_service.findEntity(group_id, access, ['attendance.mark']);

    if (dto.date > businessDate()) {
      throw new BadRequestException('Kelajakdagi sanaga davomat qoyib bolmaydi');
    }
    if (dto.date < group.start_date || (group.end_date && dto.date > group.end_date)) {
      throw new BadRequestException('Bu sana guruh muddatidan tashqarida');
    }

    const student_ids = [...new Set(dto.records.map((record) => record.student_id))];
    if (student_ids.length !== dto.records.length) {
      throw new BadRequestException('Bir oquvchi bir marta belgilanadi');
    }

    const present_on_day = await this.enrollment_repository
      .createQueryBuilder('gs')
      .select('gs.student_id', 'student_id')
      .where('gs.group_id = :group_id', { group_id })
      .andWhere('gs.student_id IN (:...student_ids)', { student_ids })
      .andWhere('gs.joined_at <= :date', { date: dto.date })
      .andWhere('(gs.left_at IS NULL OR gs.left_at >= :date)', { date: dto.date })
      .getRawMany<{ student_id: string }>();

    const allowed = new Set(present_on_day.map((row) => row.student_id));
    if (student_ids.some((id) => !allowed.has(id))) {
      throw new BadRequestException('Oquvchilardan biri shu kuni guruhda bolmagan');
    }

    await this.attendance_repository.upsert(
      dto.records.map((record) => ({
        education_id: access.education_id,
        group_id,
        student_id: record.student_id,
        date: dto.date,
        lesson_order: dto.lesson_order ?? 1,
        status: record.status,
        marked_by_id: access.user_id,
      })),
      ['group_id', 'student_id', 'date', 'lesson_order'],
    );

    return {
      saved: dto.records.length,
      group,
      absent_student_ids: dto.records
        .filter((record) => record.status === AttendanceStatus.ABSENT)
        .map((record) => record.student_id),
    };
  }

  /** A student's month across their groups, with the counts per status. */
  async getStudentMonth(
    student_id: string,
    month: string = businessMonth(),
    access: ActorAccess,
  ): Promise<StudentAttendanceDto> {
    // Whoever may see the student gets an answer — with attendance.view_own,
    // holding only the marks of their own groups.
    await this.students_service.findEntity(student_id, access, [
      'students.view',
      'attendance.view',
    ]);

    // attendance.view_own: only the marks of the caller's own groups.
    const own_only = !seesAll(access, ['attendance.view']);
    const records = await this.attendance_repository.find({
      where: {
        student_id,
        date: Between(monthStart(month), monthEnd(month)),
        ...(own_only && { group: { teacher_id: access.user_id } }),
      },
      relations: { group: true },
      order: { date: 'ASC', lesson_order: 'ASC' },
    });

    const summary: Record<AttendanceStatus, number> = {
      present: 0,
      absent: 0,
      late: 0,
      excused: 0,
    };
    for (const record of records) summary[record.status] += 1;

    return {
      month,
      records: records.map((record) => ({
        date: record.date,
        group: { id: record.group.id, name: record.group.name },
        status: record.status,
      })),
      summary,
    };
  }
}
