import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, EntityManager, Repository, SelectQueryBuilder } from 'typeorm';
import { BranchesService } from '../../branches/services/branches.service';
import { PaginatedResult, paginated, resolveOrder } from '../../common/dtos/pagination.dto';
import { businessDate } from '../../common/utils/dates';
import { isForeignKeyViolation } from '../../common/utils/db_errors';
import { ActorAccess } from '../../common/types/auth.types';
import { PermissionKey } from '../../permissions/permissions.catalog';
import { CoursesService } from '../../courses/services/courses.service';
import { RoomsService } from '../../rooms/services/rooms.service';
import { UsersService } from '../../users/services/users.service';
import {
  CreateGroupDto,
  GroupResponseDto,
  ListGroupsDto,
  ScheduleQueryDto,
  UpdateGroupDto,
} from '../dtos/group.dto';
import { GroupEntity, GroupStatus } from '../entities/group.entity';

@Injectable()
export class GroupsService {
  constructor(
    @InjectRepository(GroupEntity)
    private readonly group_repository: Repository<GroupEntity>,
    private readonly branches_service: BranchesService,
    private readonly courses_service: CoursesService,
    private readonly rooms_service: RoomsService,
    private readonly users_service: UsersService,
  ) {}

  async findAll(
    query: ListGroupsDto,
    access: ActorAccess,
  ): Promise<PaginatedResult<GroupResponseDto>> {
    const qb = this.baseQuery(access);

    if (query.search) {
      qb.andWhere('grp.name ILIKE :search', { search: `%${query.search}%` });
    }
    if (query.branch_id) qb.andWhere('grp.branch_id = :branch_id', { branch_id: query.branch_id });
    if (query.course_id) qb.andWhere('grp.course_id = :course_id', { course_id: query.course_id });
    if (query.teacher_id) {
      qb.andWhere('grp.teacher_id = :teacher_id', { teacher_id: query.teacher_id });
    }
    if (query.status) qb.andWhere('grp.status = :status', { status: query.status });

    const order = resolveOrder(query, 'ASC');
    switch (query.sort_by) {
      case 'name':
        qb.orderBy('grp.name', order);
        break;
      case 'status':
        qb.orderBy('grp.status', order).addOrderBy('grp.name', 'ASC');
        break;
      case 'lesson_start':
        qb.orderBy('grp.lesson_start', order).addOrderBy('grp.name', 'ASC');
        break;
      case 'price':
        qb.orderBy('grp.price', order).addOrderBy('grp.name', 'ASC');
        break;
      case 'start_date':
        qb.orderBy('grp.start_date', order, 'NULLS LAST');
        break;
      case 'course':
        qb.orderBy('course.name', order).addOrderBy('grp.name', 'ASC');
        break;
      case 'created_at':
        qb.orderBy('grp.created_at', order);
        break;
      default:
        // Active before finished, then alphabetically.
        qb.orderBy('grp.status', 'ASC').addOrderBy('grp.name', 'ASC');
        break;
    }

    const [groups, count] = await qb
      .take(query.limit)
      .skip(query.offset)
      .getManyAndCount();

    return paginated(await this.withCounts(groups), count, query);
  }

  /** The week: every active group, earliest lesson first. */
  async findSchedule(query: ScheduleQueryDto, access: ActorAccess): Promise<GroupResponseDto[]> {
    const qb = this.baseQuery(access).andWhere('grp.status = :status', {
      status: GroupStatus.ACTIVE,
    });

    if (query.branch_id) qb.andWhere('grp.branch_id = :branch_id', { branch_id: query.branch_id });
    if (query.teacher_id) {
      qb.andWhere('grp.teacher_id = :teacher_id', { teacher_id: query.teacher_id });
    }
    if (query.room_id) qb.andWhere('grp.room_id = :room_id', { room_id: query.room_id });

    const groups = await qb
      .orderBy('grp.lesson_start', 'ASC')
      .addOrderBy('grp.name', 'ASC')
      .getMany();

    return this.withCounts(groups);
  }

  async findOne(id: string, access: ActorAccess): Promise<GroupResponseDto> {
    const [group] = await this.withCounts([await this.findEntity(id, access)]);

    return group;
  }

  /**
   * Another education's group is a 404: confirming it exists would leak it.
   * So is a group the caller does not teach, unless they hold one of
   * `see_all` — the permission that reaches every group for the action.
   */
  async findEntity(
    id: string,
    access: ActorAccess,
    see_all: PermissionKey[] = ['groups.view'],
  ): Promise<GroupEntity> {
    const group = await this.baseQuery(access, see_all).andWhere('grp.id = :id', { id }).getOne();

    if (!group) {
      throw new NotFoundException(`Group with id ${id} not found`);
    }

    return group;
  }

  async create(dto: CreateGroupDto, education_id: string): Promise<GroupResponseDto> {
    const course = await this.courses_service.findUsable(dto.course_id, education_id);
    await this.branches_service.findUsable(dto.branch_id, education_id);

    const group = this.group_repository.create({
      education_id,
      name: dto.name,
      course_id: course.id,
      branch_id: dto.branch_id,
      teacher_id: dto.teacher_id ?? null,
      room_id: dto.room_id ?? null,
      price: dto.price ?? course.price,
      start_date: dto.start_date,
      end_date: dto.end_date ?? null,
      lesson_days: sortDays(dto.lesson_days),
      lesson_start: dto.lesson_start,
      lesson_end: dto.lesson_end,
      status: dto.status ?? GroupStatus.ACTIVE,
    });

    if (group.teacher_id) {
      await this.users_service.findActiveMember(group.teacher_id, education_id);
    }
    if (group.room_id) {
      await this.rooms_service.findUsable(group.room_id, group.branch_id, education_id);
    }

    await this.assertValid(group);
    const saved = await this.group_repository.save(group);

    // Pass a fake access for returning just the saved group, since it's an admin operation (owner/manage).
    // The controller checked groups.create. We only need education_id for baseQuery here.
    return this.findOne(saved.id, { education_id, is_owner: true } as ActorAccess);
  }

  /**
   * Only what changes is checked for being usable: a group may keep a
   * teacher, room, course or branch that has since been deactivated.
   */
  async update(id: string, dto: UpdateGroupDto, education_id: string): Promise<GroupResponseDto> {
    const group = await this.findEntity(id, { education_id, is_owner: true } as ActorAccess);
    const was_active = group.status === GroupStatus.ACTIVE;

    const branch_changed = dto.branch_id !== undefined && dto.branch_id !== group.branch_id;
    const room_changed = dto.room_id !== undefined && dto.room_id !== group.room_id;

    if (dto.course_id !== undefined && dto.course_id !== group.course_id) {
      await this.courses_service.findUsable(dto.course_id, education_id);
    }
    if (branch_changed) {
      await this.branches_service.findUsable(dto.branch_id, education_id);
    }
    if (dto.teacher_id && dto.teacher_id !== group.teacher_id) {
      await this.users_service.findActiveMember(dto.teacher_id, education_id);
    }

    if (dto.name !== undefined) group.name = dto.name;
    if (dto.course_id !== undefined) group.course_id = dto.course_id;
    if (dto.branch_id !== undefined) group.branch_id = dto.branch_id;
    if (dto.teacher_id !== undefined) group.teacher_id = dto.teacher_id;
    if (dto.room_id !== undefined) group.room_id = dto.room_id;
    if (dto.price !== undefined) group.price = dto.price;
    if (dto.start_date !== undefined) group.start_date = dto.start_date;
    if (dto.end_date !== undefined) group.end_date = dto.end_date;
    if (dto.lesson_days !== undefined) group.lesson_days = sortDays(dto.lesson_days);
    if (dto.lesson_start !== undefined) group.lesson_start = dto.lesson_start;
    if (dto.lesson_end !== undefined) group.lesson_end = dto.lesson_end;
    if (dto.status !== undefined) group.status = dto.status;

    // A room belongs to one branch: moving the group checks it again.
    if (group.room_id && (room_changed || branch_changed)) {
      await this.rooms_service.findUsable(group.room_id, group.branch_id, education_id);
    }

    await this.assertValid(group);

    const finishing = was_active && group.status === GroupStatus.FINISHED;

    await this.group_repository.manager.transaction(async (manager) => {
      // update(), not save(): the loaded relations would win over the changed
      // FK columns on save.
      await manager.update(GroupEntity, group.id, {
        name: group.name,
        course_id: group.course_id,
        branch_id: group.branch_id,
        teacher_id: group.teacher_id,
        room_id: group.room_id,
        price: group.price,
        start_date: group.start_date,
        end_date: group.end_date,
        lesson_days: group.lesson_days,
        lesson_start: group.lesson_start,
        lesson_end: group.lesson_end,
        status: group.status,
      });

      // A finished group bills nobody any more: its open stays end on the
      // group's last day, or today if it has none yet.
      if (finishing) {
        const today = businessDate();
        const until = group.end_date && group.end_date < today ? group.end_date : today;

        await closeOpenEnrollments(manager, { group_id: group.id }, until);
      }
    });

    return this.findOne(id, { education_id, is_owner: true } as ActorAccess);
  }

  /** A group with students (or their payments and attendance) is refused by the database. */
  async remove(id: string, education_id: string): Promise<GroupEntity> {
    const group = await this.findEntity(id, { education_id, is_owner: true } as ActorAccess);

    try {
      await this.group_repository.delete({ id: group.id });
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        throw new ConflictException(
          'Guruhda oquvchilar yoki tolovlar bor — uni ochirib bolmaydi, tugatilgan deb belgilang',
        );
      }
      throw error;
    }

    return group;
  }

  /** Responses with the number of students in each group now, in one query. */
  private async withCounts(groups: GroupEntity[]): Promise<GroupResponseDto[]> {
    const counts = new Map<string, number>();

    if (groups.length) {
      // Raw table: the enrolments belong to the students module, which
      // depends on this one and not the other way round.
      const rows: Array<{ group_id: string; count: string }> = await this.group_repository.manager
        .createQueryBuilder()
        .select('gs.group_id', 'group_id')
        .addSelect('COUNT(*)', 'count')
        .from('group_students', 'gs')
        .where('gs.group_id IN (:...ids)', { ids: groups.map((group) => group.id) })
        .andWhere('gs.left_at IS NULL')
        .groupBy('gs.group_id')
        .getRawMany();

      for (const row of rows) counts.set(row.group_id, Number(row.count));
    }

    return groups.map((group) => toResponse(group, counts.get(group.id) ?? 0));
  }

  private baseQuery(
    access: ActorAccess,
    see_all: PermissionKey[] = ['groups.view'],
  ): SelectQueryBuilder<GroupEntity> {
    const qb = this.group_repository
      // "group" is a reserved word in SQL, hence the alias.
      .createQueryBuilder('grp')
      .leftJoinAndSelect('grp.branch', 'branch')
      .leftJoinAndSelect('grp.course', 'course')
      .leftJoinAndSelect('grp.teacher', 'teacher')
      .leftJoinAndSelect('grp.room', 'room')
      .where('grp.education_id = :education_id', { education_id: access.education_id });

    if (!seesAll(access, see_all)) {
      qb.andWhere('grp.teacher_id = :user_id', { user_id: access.user_id });
    }

    return qb;
  }

  private async assertValid(group: GroupEntity): Promise<void> {
    if (group.lesson_end <= group.lesson_start) {
      throw new BadRequestException('Dars tugash vaqti boshlanishidan keyin bolishi kerak');
    }
    if (group.end_date && group.end_date < group.start_date) {
      throw new BadRequestException('Tugash sanasi boshlanish sanasidan oldin bolmasligi kerak');
    }

    await this.assertNoOverlap(group);
  }

  /**
   * A room, and a teacher, can be in one active group's lesson at a time:
   * weekdays, hours and date ranges must not all overlap.
   */
  private async assertNoOverlap(group: GroupEntity): Promise<void> {
    if (group.status !== GroupStatus.ACTIVE || (!group.room_id && !group.teacher_id)) {
      return;
    }

    const qb = this.group_repository
      .createQueryBuilder('other')
      .where('other.education_id = :education_id', { education_id: group.education_id })
      .andWhere('other.status = :active', { active: GroupStatus.ACTIVE })
      .andWhere('other.lesson_days && CAST(:days AS smallint[])', { days: group.lesson_days })
      .andWhere('other.lesson_start < :end AND other.lesson_end > :start', {
        start: group.lesson_start,
        end: group.lesson_end,
      })
      .andWhere('(other.end_date IS NULL OR other.end_date >= :start_date)', {
        start_date: group.start_date,
      })
      .andWhere(
        new Brackets((w) => {
          if (group.room_id) w.orWhere('other.room_id = :room_id', { room_id: group.room_id });
          if (group.teacher_id) {
            w.orWhere('other.teacher_id = :teacher_id', { teacher_id: group.teacher_id });
          }
        }),
      );

    if (group.end_date) {
      qb.andWhere('other.start_date <= :end_date', { end_date: group.end_date });
    }
    if (group.id) {
      qb.andWhere('other.id != :id', { id: group.id });
    }

    const clash = await qb.getOne();

    if (!clash) {
      return;
    }

    throw new ConflictException(
      group.room_id && clash.room_id === group.room_id
        ? `Xona band: shu vaqtda «${clash.name}» guruhining darsi bor`
        : `Oqituvchi band: shu vaqtda «${clash.name}» guruhida darsi bor`,
    );
  }
}

/**
 * Whether `access` reaches every record rather than only the caller's own
 * (the *_own permissions). The stand-in accesses built for internal lookups
 * carry `is_owner` and no permission set.
 */
export function seesAll(access: ActorAccess, see_all: PermissionKey[]): boolean {
  return (
    access.is_owner ||
    !access.permissions ||
    see_all.some((permission) => access.permissions.has(permission))
  );
}

function sortDays(days: number[]): number[] {
  return [...days].sort((a, b) => a - b);
}

/**
 * Ends every open stay matching `where` on `until` (YYYY-MM-DD) — or on the
 * day it began, for a stay that has not reached `until` yet. Raw table for the
 * same reason as in withCounts: enrolments belong to the students module.
 */
export async function closeOpenEnrollments(
  manager: EntityManager,
  where: { group_id: string } | { student_id: string },
  until: string,
): Promise<void> {
  const [column, value] =
    'group_id' in where ? ['group_id', where.group_id] : ['student_id', where.student_id];

  await manager.query(
    `UPDATE group_students
     SET left_at = GREATEST(joined_at, CAST($2 AS date)), updated_at = now()
     WHERE ${column} = $1 AND left_at IS NULL`,
    [value, until],
  );
}

function toResponse(group: GroupEntity, students_count: number): GroupResponseDto {
  return {
    id: group.id,
    name: group.name,
    course: { id: group.course.id, name: group.course.name },
    branch: { id: group.branch.id, name: group.branch.name },
    teacher: group.teacher
      ? {
          id: group.teacher.id,
          first_name: group.teacher.first_name,
          last_name: group.teacher.last_name,
        }
      : null,
    room: group.room
      ? { id: group.room.id, name: group.room.name, capacity: group.room.capacity }
      : null,
    price: group.price,
    start_date: group.start_date,
    end_date: group.end_date,
    lesson_days: group.lesson_days,
    lesson_start: group.lesson_start,
    lesson_end: group.lesson_end,
    status: group.status,
    students_count,
    created_at: group.created_at,
    updated_at: group.updated_at,
  };
}
