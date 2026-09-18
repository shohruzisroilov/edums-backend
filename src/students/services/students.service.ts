import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Not, Repository, SelectQueryBuilder } from 'typeorm';
import { PaginatedResult, paginated } from '../../common/dtos/pagination.dto';
import { SUPER_ADMIN_ROLE, UserRole } from '../../common/enums/user_role.enum';
import { AuthTokenPayload } from '../../common/types/auth.types';
import { GroupsService } from '../../groups/services/groups.service';
import { UploadEntity } from '../../uploads/entities/upload.entity';
import { UploadsService } from '../../uploads/services/uploads.service';
import { UserService } from '../../users/services/users.service';
import { StudentEntity } from '../entities/student.entity';
import { CreateStudentDto, ListStudentsDto, UpdateStudentDto } from '../dtos/student.dto';

@Injectable()
export class StudentsService {
  constructor(
    @InjectRepository(StudentEntity)
    private readonly student_repository: Repository<StudentEntity>,
    // A student is enrolled into a group, so the group is what decides the
    // branch — and the groups service already knows which groups this actor
    // may reach.
    private readonly groups_service: GroupsService,
    // Branch membership lives on the user, and it is read per request rather
    // than taken from the token so a revoked branch applies immediately.
    private readonly user_service: UserService,
    private readonly uploads_service: UploadsService,
  ) {}

  async findAll(
    query: ListStudentsDto,
    actor: AuthTokenPayload,
  ): Promise<PaginatedResult<StudentEntity>> {
    const qb = this.student_repository
      .createQueryBuilder('student')
      // eager relations do not apply to QueryBuilder, so join explicitly.
      .leftJoinAndSelect('student.avatar', 'avatar');

    // Tenant isolation (TZ section 20): an owner reaches every branch of their
    // own organisation, a branch role reaches only the branches it is assigned
    // to, whatever they put in the query string. A super admin sees everything
    // unless they narrow it down themselves.
    await this.applyScope(qb, query.education_center_id, actor);

    if (query.search) {
      qb.andWhere(
        new Brackets((w) =>
          w
            .where('student.first_name ILIKE :search')
            .orWhere('student.last_name ILIKE :search')
            .orWhere('student.phone_number ILIKE :search'),
        ),
        { search: `%${query.search}%` },
      );
    }
    if (query.status) {
      qb.andWhere('student.status = :status', { status: query.status });
    }
    if (query.group_id) {
      qb.andWhere('student.group_id = :group_id', { group_id: query.group_id });
    }
    if (query.birth_date_from) {
      qb.andWhere('student.birth_date >= :birth_date_from', {
        birth_date_from: query.birth_date_from,
      });
    }

    const [data, count] = await qb
      .orderBy('student.created_at', 'DESC')
      .take(query.limit)
      .skip(query.offset)
      .getManyAndCount();

    return paginated(data, count, query);
  }

  async findOne(id: string, actor: AuthTokenPayload): Promise<StudentEntity> {
    const student = await this.student_repository.findOne({
      where: { id },
      // The branch carries the education, which is what an owner is checked
      // against; the group carries the teacher.
      relations: { education_center: true, group: true },
    });

    if (!student) {
      throw new NotFoundException(`Student with id ${id} not found`);
    }

    await this.assertVisible(student, actor);

    return student;
  }

  async create(dto: CreateStudentDto, actor: AuthTokenPayload): Promise<StudentEntity> {
    // Enrolment is the branch's own job, so a super admin has no branch to
    // write into. The route guard says the same; this keeps the rule true
    // even if the decorator is ever widened.
    if (actor.type === SUPER_ADMIN_ROLE) {
      throw new ForbiddenException('Super admin oquvchi qosha olmaydi');
    }

    // findOne on the groups service is the permission check: it 404s on any
    // group outside the branches this actor covers.
    const group = await this.groups_service.findForActor(dto.group_id, actor);
    const education_center_id = group.education_center_id;

    await this.assertPhoneIsFree(dto.phone_number, education_center_id);

    if (dto.avatar_id) {
      await this.uploads_service.assertExists(dto.avatar_id);
    }

    const student = this.student_repository.create({
      ...dto,
      education_center_id,
      created_by_id: actor.id,
    });

    return this.student_repository.save(student);
  }

  async update(id: string, dto: UpdateStudentDto, actor: AuthTokenPayload): Promise<StudentEntity> {
    const student = await this.findOne(id, actor);

    if (dto.phone_number && dto.phone_number !== student.phone_number) {
      await this.assertPhoneIsFree(dto.phone_number, student.education_center_id, id);
    }
    if (dto.avatar_id) {
      await this.uploads_service.assertExists(dto.avatar_id);
    }
    if (dto.group_id && dto.group_id !== student.group_id) {
      const group = await this.groups_service.findForActor(dto.group_id, actor);

      if (group.education_center_id !== student.education_center_id) {
        throw new BadRequestException(
          'Boshqa filial guruhiga kochirib bolmaydi — bu kochirish amali',
        );
      }
    }

    Object.assign(student, dto);

    // See UserService.update: a loaded eager relation overrides the FK column.
    if ('avatar_id' in dto) {
      student.avatar = dto.avatar_id ? ({ id: dto.avatar_id } as UploadEntity) : null;
    }

    await this.student_repository.save(student);

    return this.findOne(id, actor);
  }

  async remove(id: string, actor: AuthTokenPayload): Promise<void> {
    const student = await this.findOne(id, actor);
    await this.student_repository.softRemove(student);
  }

  /** Narrows a list query to the rows the actor is allowed to read. */
  private async applyScope(
    qb: SelectQueryBuilder<StudentEntity>,
    requested: string | undefined,
    actor: AuthTokenPayload,
  ): Promise<void> {
    if (actor.type === SUPER_ADMIN_ROLE) {
      if (requested) {
        qb.andWhere('student.education_center_id = :center_id', { center_id: requested });
      }
      return;
    }

    if (!actor.education_id) {
      throw new ForbiddenException('Hisob hech qaysi talim tashkilotiga biriktirilmagan');
    }

    if (actor.role === UserRole.OWNER) {
      // Every branch of their own organisation. The join is what enforces
      // that, so a requested branch outside it simply matches nothing.
      qb.innerJoin('student.education_center', 'scope_center').andWhere(
        'scope_center.education_id = :education_id',
        { education_id: actor.education_id },
      );

      if (requested) {
        qb.andWhere('student.education_center_id = :center_id', { center_id: requested });
      }
      return;
    }

    const center_ids = await this.assertHasBranches(actor);

    qb.andWhere('student.education_center_id IN (:...center_ids)', { center_ids });

    // A teacher only reaches the groups they teach, so they only reach those
    // students — otherwise the roster would give away the groups themselves.
    if (actor.role === UserRole.TEACHER) {
      qb.innerJoin('student.group', 'scope_group').andWhere(
        'scope_group.teacher_id = :own_teacher_id',
        { own_teacher_id: actor.id },
      );
    }

    if (requested) {
      if (!center_ids.includes(requested)) {
        throw new ForbiddenException('Bu filial hisobga biriktirilmagan');
      }
      qb.andWhere('student.education_center_id = :center_id', { center_id: requested });
    }
  }

  private async assertVisible(student: StudentEntity, actor: AuthTokenPayload): Promise<void> {
    if (actor.type === SUPER_ADMIN_ROLE) {
      return;
    }

    // 404 rather than 403: confirming the row exists would leak the fact that
    // another organisation has a student with this id.
    const not_found = new NotFoundException(`Student with id ${student.id} not found`);

    if (actor.role === UserRole.OWNER) {
      if (student.education_center?.education_id !== actor.education_id) {
        throw not_found;
      }
      return;
    }

    const center_ids = await this.assertHasBranches(actor);

    if (!center_ids.includes(student.education_center_id)) {
      throw not_found;
    }

    // Same 404 as for another branch: a teacher is not told that a student in
    // a colleague's group exists.
    if (actor.role === UserRole.TEACHER && student.group?.teacher_id !== actor.id) {
      throw not_found;
    }
  }

  /** The actor's branches, refusing an account that covers none. */
  private async assertHasBranches(actor: AuthTokenPayload): Promise<string[]> {
    const center_ids = await this.user_service.findCenterIds(actor.id);

    if (!center_ids.length) {
      throw new ForbiddenException('Hisob hech qaysi filialga biriktirilmagan');
    }

    return center_ids;
  }

  private async assertPhoneIsFree(
    phone_number: string,
    education_center_id: string,
    exclude_id?: string,
  ): Promise<void> {
    const existing = await this.student_repository.findOne({
      where: exclude_id
        ? { phone_number, education_center_id, id: Not(exclude_id) }
        : { phone_number, education_center_id },
      withDeleted: true,
    });

    if (existing) {
      throw new ConflictException('Bu filialda shu telefon raqamli oquvchi allaqachon bor');
    }
  }
}
