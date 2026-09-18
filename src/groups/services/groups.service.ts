import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository, SelectQueryBuilder } from 'typeorm';
import { PaginatedResult, paginated } from '../../common/dtos/pagination.dto';
import { UserRole } from '../../common/enums/user_role.enum';
import { ActorScope, AuthTokenPayload } from '../../common/types/auth.types';
import { CoursesService } from '../../courses/services/courses.service';
import { EducationCenterEntity } from '../../education_centers/entities/education_center.entity';
import { UserEntity } from '../../users/entities/user.entity';
import { UserService } from '../../users/services/users.service';
import { GroupEntity } from '../entities/group.entity';
import { CreateGroupDto, ListGroupsDto, UpdateGroupDto } from '../dtos/group.dto';

@Injectable()
export class GroupsService {
  constructor(
    @InjectRepository(GroupEntity)
    private readonly group_repository: Repository<GroupEntity>,
    @InjectRepository(EducationCenterEntity)
    private readonly center_repository: Repository<EducationCenterEntity>,
    @InjectRepository(UserEntity)
    private readonly user_repository: Repository<UserEntity>,
    private readonly courses_service: CoursesService,
    private readonly user_service: UserService,
  ) {}

  async findAll(
    query: ListGroupsDto,
    actor: AuthTokenPayload,
  ): Promise<PaginatedResult<GroupEntity>> {
    const qb = this.group_repository
      .createQueryBuilder('group')
      .leftJoinAndSelect('group.course', 'course')
      .leftJoinAndSelect('group.teacher', 'teacher')
      .leftJoinAndSelect('group.education_center', 'education_center');

    await this.applyScope(qb, query.education_center_id, actor);

    if (query.search) {
      qb.andWhere('group.name ILIKE :search', { search: `%${query.search}%` });
    }
    if (query.status) {
      qb.andWhere('group.status = :status', { status: query.status });
    }
    if (query.course_id) {
      qb.andWhere('group.course_id = :course_id', { course_id: query.course_id });
    }
    if (query.teacher_id) {
      qb.andWhere('group.teacher_id = :teacher_id', { teacher_id: query.teacher_id });
    }
    if (query.weekday) {
      // The column is an enum array, so containment rather than equality.
      qb.andWhere(':weekday = ANY(group.weekdays)', { weekday: query.weekday });
    }

    const [data, count] = await qb
      .orderBy('group.created_at', 'DESC')
      .take(query.limit)
      .skip(query.offset)
      .getManyAndCount();

    return paginated(data, count, query);
  }

  async findOne(id: string, actor: AuthTokenPayload): Promise<GroupEntity> {
    const group = await this.group_repository.findOne({
      where: { id },
      relations: { course: true, teacher: true, education_center: true },
    });

    if (!group) {
      throw new NotFoundException(`Group with id ${id} not found`);
    }

    await this.assertVisible(group, actor);

    return group;
  }

  async create(dto: CreateGroupDto, actor: AuthTokenPayload): Promise<GroupEntity> {
    const scope = await this.user_service.resolveScope(actor);
    const education_center_id = await this.resolveWriteCenter(dto.education_center_id, scope);
    const center = await this.loadCenter(education_center_id);

    this.assertTimesMakeSense(dto.start_time, dto.end_time);
    await this.assertNameIsFree(dto.name, education_center_id);
    await this.courses_service.findForEducation(dto.course_id, center.education_id);

    if (dto.teacher_id) {
      await this.assertTeacherWorksHere(dto.teacher_id, education_center_id);
    }

    const group = this.group_repository.create({
      ...dto,
      education_center_id,
      teacher_id: dto.teacher_id ?? null,
    });

    const saved = await this.group_repository.save(group);

    return this.findOne(saved.id, actor);
  }

  async update(id: string, dto: UpdateGroupDto, actor: AuthTokenPayload): Promise<GroupEntity> {
    const group = await this.findOne(id, actor);

    const start_time = dto.start_time ?? group.start_time;
    const end_time = dto.end_time ?? group.end_time;
    this.assertTimesMakeSense(start_time, end_time);

    if (dto.name && dto.name !== group.name) {
      await this.assertNameIsFree(dto.name, group.education_center_id, id);
    }
    if (dto.course_id) {
      await this.courses_service.findForEducation(
        dto.course_id,
        (await this.loadCenter(group.education_center_id)).education_id,
      );
    }
    if (dto.teacher_id) {
      await this.assertTeacherWorksHere(dto.teacher_id, group.education_center_id);
    }

    Object.assign(group, dto);

    // See UserService.update: a loaded relation overrides the FK column, so
    // detaching a teacher has to move both.
    if ('teacher_id' in dto) {
      group.teacher = dto.teacher_id ? ({ id: dto.teacher_id } as UserEntity) : null;
    }

    await this.group_repository.save(group);

    return this.findOne(id, actor);
  }

  async remove(id: string, actor: AuthTokenPayload): Promise<void> {
    const group = await this.findOne(id, actor);
    await this.group_repository.softRemove(group);
  }

  /**
   * Loads a group for the students module, which enrols into it. Returns the
   * branch the student therefore belongs to.
   */
  async findForActor(id: string, actor: AuthTokenPayload): Promise<GroupEntity> {
    return this.findOne(id, actor);
  }

  /** Narrows a list query to the branches the actor covers. */
  private async applyScope(
    qb: SelectQueryBuilder<GroupEntity>,
    requested: string | undefined,
    actor: AuthTokenPayload,
  ): Promise<void> {
    const scope = await this.user_service.resolveScope(actor);

    if (scope.kind === 'all') {
      if (requested) {
        qb.andWhere('group.education_center_id = :center_id', { center_id: requested });
      }
      return;
    }

    if (scope.kind === 'education') {
      qb.andWhere('education_center.education_id = :education_id', {
        education_id: scope.education_id,
      });

      if (requested) {
        qb.andWhere('group.education_center_id = :center_id', { center_id: requested });
      }
      return;
    }

    qb.andWhere('group.education_center_id IN (:...center_ids)', {
      center_ids: scope.center_ids,
    });

    // A teacher sees the groups they teach and nothing else — not even the
    // names of their colleagues' groups in the same branch.
    if (actor.role === UserRole.TEACHER) {
      qb.andWhere('group.teacher_id = :own_teacher_id', { own_teacher_id: actor.id });
    }

    if (requested) {
      if (!scope.center_ids.includes(requested)) {
        throw new ForbiddenException('Bu filial hisobga biriktirilmagan');
      }
      qb.andWhere('group.education_center_id = :center_id', { center_id: requested });
    }
  }

  /** Which branch a new group opens in. */
  private async resolveWriteCenter(
    requested: string | undefined,
    scope: ActorScope,
  ): Promise<string> {
    if (scope.kind === 'all' || scope.kind === 'education') {
      if (!requested) {
        // An owner whose organisation has exactly one branch is in the same
        // position as an administrator who covers exactly one: there is only
        // one place the group can open in. A super admin has no organisation
        // to narrow by, so for them the target stays explicit.
        if (scope.kind === 'education') {
          return this.resolveOnlyCenter(scope.education_id);
        }

        throw new BadRequestException('education_center_id yuborilishi shart');
      }

      const center = await this.loadCenter(requested);

      if (scope.kind === 'education' && center.education_id !== scope.education_id) {
        throw new ForbiddenException('Boshqa tashkilot filialida guruh ochib bolmaydi');
      }

      return requested;
    }

    if (!requested) {
      if (scope.center_ids.length === 1) {
        return scope.center_ids[0];
      }
      throw new BadRequestException(
        'education_center_id yuborilishi shart — hisob bir nechta filialga biriktirilgan',
      );
    }

    if (!scope.center_ids.includes(requested)) {
      throw new ForbiddenException('Bu filialda guruh ochib bolmaydi');
    }

    return requested;
  }

  /**
   * The organisation's branch when it has exactly one. Anything else has to
   * be named: guessing between branches would open the group in the wrong
   * one, and there is nothing to guess at when there are none yet.
   */
  private async resolveOnlyCenter(education_id: string): Promise<string> {
    // Two is enough to tell "exactly one" from "more than one".
    const centers = await this.center_repository.find({
      where: { education_id },
      select: { id: true },
      take: 2,
    });

    if (!centers.length) {
      throw new BadRequestException('Tashkilotda filial yoq — avval filial ochilishi kerak');
    }
    if (centers.length > 1) {
      throw new BadRequestException(
        'education_center_id yuborilishi shart — tashkilotda bir nechta filial bor',
      );
    }

    return centers[0].id;
  }

  private async assertVisible(group: GroupEntity, actor: AuthTokenPayload): Promise<void> {
    const scope = await this.user_service.resolveScope(actor);

    if (scope.kind === 'all') {
      return;
    }

    // 404 rather than 403: confirming the row exists would leak that another
    // organisation has a group with this id.
    const not_found = new NotFoundException(`Group with id ${group.id} not found`);

    if (scope.kind === 'education') {
      const center = group.education_center ?? (await this.loadCenter(group.education_center_id));

      if (center.education_id !== scope.education_id) {
        throw not_found;
      }
      return;
    }

    if (!scope.center_ids.includes(group.education_center_id)) {
      throw not_found;
    }

    // Same 404 for a colleague's group as for one in another organisation:
    // a teacher is not told that it exists.
    if (actor.role === UserRole.TEACHER && group.teacher_id !== actor.id) {
      throw not_found;
    }
  }

  private async loadCenter(id: string): Promise<EducationCenterEntity> {
    const center = await this.center_repository.findOne({ where: { id } });

    if (!center) {
      throw new NotFoundException(`Education center with id ${id} not found`);
    }

    return center;
  }

  /**
   * A group is taught by someone who actually works in that branch, and who
   * is a teacher — otherwise the schedule would name an administrator as the tutor.
   */
  private async assertTeacherWorksHere(
    teacher_id: string,
    education_center_id: string,
  ): Promise<void> {
    const teacher = await this.user_repository.findOne({
      where: { id: teacher_id, education_centers: { id: education_center_id } },
    });

    if (!teacher) {
      throw new BadRequestException('Bu xodim shu filialga biriktirilmagan');
    }
    if (teacher.role !== UserRole.TEACHER) {
      throw new BadRequestException('Guruhga faqat teacher biriktiriladi');
    }
  }

  private assertTimesMakeSense(start_time: string, end_time: string): void {
    if (end_time <= start_time) {
      // String comparison is enough: both are zero-padded HH:MM on 24 hours.
      throw new BadRequestException('end_time start_time dan keyin bolishi kerak');
    }
  }

  private async assertNameIsFree(
    name: string,
    education_center_id: string,
    exclude_id?: string,
  ): Promise<void> {
    const existing = await this.group_repository.findOne({
      where: exclude_id
        ? { name, education_center_id, id: Not(exclude_id) }
        : { name, education_center_id },
      withDeleted: true,
    });

    if (existing) {
      throw new ConflictException('Bu filialda shu nomli guruh allaqachon bor');
    }
  }
}
