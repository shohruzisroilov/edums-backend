import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { Brackets, DataSource, EntityManager, In, IsNull, Repository } from 'typeorm';
import { BranchesService } from '../../branches/services/branches.service';
import { PaginatedResult, paginated, resolveOrder } from '../../common/dtos/pagination.dto';
import { ActorAccess } from '../../common/types/auth.types';
import { businessDate } from '../../common/utils/dates';
import { isForeignKeyViolation } from '../../common/utils/db_errors';
import { closeOpenEnrollments, seesAll } from '../../groups/services/groups.service';
import { studentBalances } from '../../payments/services/balances.service';
import { PermissionKey } from '../../permissions/permissions.catalog';
import {
  CreateStudentDto,
  ListStudentsDto,
  StudentResponseDto,
  UpdateStudentDto,
} from '../dtos/student.dto';
import { EnrollmentEntity } from '../entities/enrollment.entity';
import { StudentEntity, StudentStatus } from '../entities/student.entity';

/** A student who has been in one of :user_id's groups — the *_own scope. */
const TAUGHT_BY_USER = `EXISTS (
  SELECT 1 FROM group_students gs
  JOIN groups g ON g.id = gs.group_id
  WHERE gs.student_id = student.id AND g.teacher_id = :user_id
)`;

@Injectable()
export class StudentsService {
  constructor(
    @InjectRepository(StudentEntity)
    private readonly student_repository: Repository<StudentEntity>,
    @InjectRepository(EnrollmentEntity)
    private readonly enrollment_repository: Repository<EnrollmentEntity>,
    private readonly branches_service: BranchesService,
    @InjectDataSource() private readonly data_source: DataSource,
  ) {}

  /**
   * `with_balance` — only for someone who may see payments: a teacher looks
   * students up too, but what they owe is not theirs to see.
   */
  async findAll(
    query: ListStudentsDto,
    access: ActorAccess,
    { with_balance = false }: { with_balance?: boolean } = {},
  ): Promise<PaginatedResult<StudentResponseDto>> {
    const education_id = access.education_id;
    const qb = this.student_repository
      .createQueryBuilder('student')
      .leftJoinAndSelect('student.branch', 'branch')
      .where('student.education_id = :education_id', { education_id });

    if (!seesAll(access, ['students.view'])) {
      qb.andWhere(TAUGHT_BY_USER, { user_id: access.user_id });
    }

    if (query.search) {
      qb.andWhere(
        new Brackets((w) =>
          w
            .where("student.first_name || ' ' || student.last_name ILIKE :search")
            .orWhere("student.last_name || ' ' || student.first_name ILIKE :search")
            .orWhere('student.phone_number ILIKE :search')
            .orWhere('student.parent_phone ILIKE :search'),
        ),
        { search: `%${query.search}%` },
      );
    }
    if (query.branch_id) {
      qb.andWhere('student.branch_id = :branch_id', { branch_id: query.branch_id });
    }
    if (query.status) qb.andWhere('student.status = :status', { status: query.status });
    if (query.group_id) {
      qb.andWhere(
        `EXISTS (SELECT 1 FROM group_students gs WHERE gs.student_id = student.id
           AND gs.group_id = :group_id AND gs.left_at IS NULL)`,
        { group_id: query.group_id },
      );
    }

    const order = resolveOrder(query, 'ASC');
    switch (query.sort_by) {
      case 'first_name':
        qb.orderBy('student.first_name', order).addOrderBy('student.last_name', order);
        break;
      case 'name':
      case 'last_name':
        qb.orderBy('student.last_name', order).addOrderBy('student.first_name', order);
        break;
      case 'created_at':
        qb.orderBy('student.created_at', order);
        break;
      case 'status':
        qb.orderBy('student.status', order).addOrderBy('student.last_name', 'ASC');
        break;
      case 'birth_date':
        qb.orderBy('student.birth_date', order, 'NULLS LAST');
        break;
      default:
        qb.orderBy('student.last_name', 'ASC').addOrderBy('student.first_name', 'ASC');
        break;
    }

    const [students, count] = await qb
      .take(query.limit)
      .skip(query.offset)
      .getManyAndCount();

    const ids = students.map((student) => student.id);
    const [groups, balances] = await Promise.all([
      this.currentGroups(ids),
      with_balance ? studentBalances(this.data_source, education_id, ids) : null,
    ]);

    return paginated(
      students.map((student) => ({
        ...toResponse(student, groups.get(student.id) ?? []),
        // Never in a group — nothing charged, nothing owed.
        ...(balances && { balance: balances.get(student.id) ?? 0 }),
      })),
      count,
      query,
    );
  }

  async findOne(id: string, access: ActorAccess): Promise<StudentResponseDto> {
    const student = await this.findEntity(id, access);
    const groups = await this.currentGroups([student.id]);

    return toResponse(student, groups.get(student.id) ?? []);
  }

  /**
   * Another education's student is a 404: confirming it exists would leak it.
   * So is one never taught by the caller, unless they hold one of `see_all`.
   */
  async findEntity(
    id: string,
    access: ActorAccess,
    see_all: PermissionKey[] = ['students.view'],
  ): Promise<StudentEntity> {
    const qb = this.student_repository
      .createQueryBuilder('student')
      .leftJoinAndSelect('student.branch', 'branch')
      .where('student.id = :id', { id })
      .andWhere('student.education_id = :education_id', { education_id: access.education_id });

    if (!seesAll(access, see_all)) {
      qb.andWhere(TAUGHT_BY_USER, { user_id: access.user_id });
    }

    const student = await qb.getOne();

    if (!student) {
      throw new NotFoundException(`Student with id ${id} not found`);
    }

    return student;
  }

  /** A student something new may be attached to — a group, say. */
  async findUsable(id: string, education_id: string, manager?: EntityManager) {
    const repository = manager?.getRepository(StudentEntity) ?? this.student_repository;
    const student = await repository.findOne({ where: { id, education_id } });

    if (!student || student.status !== StudentStatus.ACTIVE) {
      throw new BadRequestException('Oquvchi topilmadi yoki arxivda');
    }

    return student;
  }

  /** `manager` lets a lead's conversion create the student in its own transaction. */
  async create(
    dto: CreateStudentDto,
    access: ActorAccess,
    manager?: EntityManager,
  ): Promise<StudentEntity> {
    const targetStatus = dto.status ?? StudentStatus.ACTIVE;
    if (targetStatus === StudentStatus.ACTIVE) {
      await this.assertWithinStudentLimit(access, manager);
    }

    await this.branches_service.findUsable(dto.branch_id, access.education_id);

    const repository = manager?.getRepository(StudentEntity) ?? this.student_repository;
    const student = repository.create({
      education_id: access.education_id,
      branch_id: dto.branch_id,
      first_name: dto.first_name,
      last_name: dto.last_name,
      phone_number: dto.phone_number ?? null,
      parent_name: dto.parent_name ?? null,
      parent_phone: dto.parent_phone ?? null,
      birth_date: dto.birth_date ?? null,
      note: dto.note ?? null,
      status: targetStatus,
    });

    assertReachable(student);

    return repository.save(student);
  }

  async update(
    id: string,
    dto: UpdateStudentDto,
    access: ActorAccess,
  ): Promise<StudentResponseDto> {
    const student = await this.findEntity(id, {
      education_id: access.education_id,
      is_owner: true,
    } as ActorAccess);
    const archiving =
      dto.status === StudentStatus.ARCHIVED && student.status !== StudentStatus.ARCHIVED;

    if (dto.status === StudentStatus.ACTIVE && student.status !== StudentStatus.ACTIVE) {
      await this.assertWithinStudentLimit(access);
    }

    if (dto.branch_id !== undefined && dto.branch_id !== student.branch_id) {
      await this.branches_service.findUsable(dto.branch_id, access.education_id);
    }

    if (dto.branch_id !== undefined) student.branch_id = dto.branch_id;
    if (dto.first_name !== undefined) student.first_name = dto.first_name;
    if (dto.last_name !== undefined) student.last_name = dto.last_name;
    if (dto.phone_number !== undefined) student.phone_number = dto.phone_number;
    if (dto.parent_name !== undefined) student.parent_name = dto.parent_name;
    if (dto.parent_phone !== undefined) student.parent_phone = dto.parent_phone;
    if (dto.birth_date !== undefined) student.birth_date = dto.birth_date;
    if (dto.note !== undefined) student.note = dto.note;
    if (dto.status !== undefined) student.status = dto.status;

    assertReachable(student);

    await this.data_source.transaction(async (manager) => {
      // update(), not save(): the loaded branch would win over a changed branch_id.
      await manager.update(StudentEntity, student.id, {
        branch_id: student.branch_id,
        first_name: student.first_name,
        last_name: student.last_name,
        phone_number: student.phone_number,
        parent_name: student.parent_name,
        parent_phone: student.parent_phone,
        birth_date: student.birth_date,
        note: student.note,
        status: student.status,
      });

      // An archived student has left: their groups stop billing them today.
      // Coming back later is a new enrolment, as with leaving a group.
      if (archiving) {
        await closeOpenEnrollments(manager, { student_id: student.id }, businessDate());
      }
    });

    return this.findOne(id, { education_id: access.education_id, is_owner: true } as ActorAccess);
  }

  /**
   * The tariff's cap on active students. Only adding or reactivating one is refused:
   * an existing student is never locked out.
   */
  private async assertWithinStudentLimit(
    access: ActorAccess,
    manager?: EntityManager,
  ): Promise<void> {
    const limit = access.subscription.max_students;

    if (limit === null || limit === undefined) {
      return;
    }

    const repository = manager?.getRepository(StudentEntity) ?? this.student_repository;
    const active = await repository.count({
      where: { education_id: access.education_id, status: StudentStatus.ACTIVE },
    });

    if (active >= limit) {
      throw new ForbiddenException(
        `Tarif limiti: ko'pi bilan ${limit} ta faol o'quvchi. Kattaroq tarifga o'ting`,
      );
    }
  }

  /** A student with any history is refused by the database; archive them instead. */
  async remove(id: string, education_id: string): Promise<StudentEntity> {
    const student = await this.findEntity(id, { education_id, is_owner: true } as ActorAccess);

    try {
      await this.student_repository.delete({ id: student.id });
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        throw new ConflictException(
          'Oquvchining guruh, tolov yoki davomat tarixi bor — uni ochirib bolmaydi, arxivlang',
        );
      }
      throw error;
    }

    return student;
  }

  /** The groups each student is in right now, by student id. */
  private async currentGroups(
    student_ids: string[],
  ): Promise<Map<string, { id: string; name: string }[]>> {
    const result = new Map<string, { id: string; name: string }[]>();

    if (!student_ids.length) {
      return result;
    }

    const enrollments = await this.enrollment_repository.find({
      where: { student_id: In(student_ids), left_at: IsNull() },
      relations: { group: true },
      order: { joined_at: 'ASC' },
    });

    for (const enrollment of enrollments) {
      const list = result.get(enrollment.student_id) ?? [];
      list.push({ id: enrollment.group.id, name: enrollment.group.name });
      result.set(enrollment.student_id, list);
    }

    return result;
  }
}

/** The centre has to be able to call someone: the student or a parent. */
function assertReachable(student: StudentEntity): void {
  if (!student.phone_number && !student.parent_phone) {
    throw new BadRequestException('Oquvchi yoki ota-ona telefonidan kamida bittasi kerak');
  }
}

function toResponse(
  student: StudentEntity,
  groups: { id: string; name: string }[],
): StudentResponseDto {
  return {
    id: student.id,
    branch: { id: student.branch.id, name: student.branch.name },
    first_name: student.first_name,
    last_name: student.last_name,
    phone_number: student.phone_number,
    parent_name: student.parent_name,
    parent_phone: student.parent_phone,
    birth_date: student.birth_date,
    note: student.note,
    status: student.status,
    groups,
    created_at: student.created_at,
    updated_at: student.updated_at,
  };
}
