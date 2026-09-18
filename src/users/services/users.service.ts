import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Brackets, In, Not, Repository, SelectQueryBuilder } from 'typeorm';
import { PaginatedResult, paginated } from '../../common/dtos/pagination.dto';
import {
  ADMINISTRATOR_MANAGES,
  SUPER_ADMIN_ROLE,
  UserRole,
} from '../../common/enums/user_role.enum';
import { ActorScope, AuthTokenPayload } from '../../common/types/auth.types';
import { EducationCenterEntity } from '../../education_centers/entities/education_center.entity';
import { EducationEntity } from '../../educations/entities/education.entity';
import { UploadEntity } from '../../uploads/entities/upload.entity';
import { UploadsService } from '../../uploads/services/uploads.service';
import { UserEntity } from '../entities/user.entity';
import { CreateOwnerDto } from '../dtos/create_owner.dto';
import { CreateUserDto } from '../dtos/create_user.dto';
import { ListUsersDto } from '../dtos/list_users.dto';
import { UpdateUserDto } from '../dtos/update_user.dto';

const SALT_ROUNDS = 10;

/** Everything a staff account needs apart from where it belongs. */
type StaffProfileDto = Omit<CreateUserDto, 'role' | 'education_id' | 'education_center_ids'>;

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly user_repository: Repository<UserEntity>,
    // Repositories rather than the owning services: both of those modules
    // already depend on this one, so injecting them back would close a cycle.
    @InjectRepository(EducationEntity)
    private readonly education_repository: Repository<EducationEntity>,
    @InjectRepository(EducationCenterEntity)
    private readonly center_repository: Repository<EducationCenterEntity>,
    private readonly uploads_service: UploadsService,
  ) {}

  async findAll(query: ListUsersDto): Promise<PaginatedResult<UserEntity>> {
    return this.paginate(this.buildQuery(query), query);
  }

  /**
   * The staff an owner or administrator may look at. An owner sees the whole
   * organisation; an administrator sees the roles below them in the branches
   * they run. Anything wider belongs to the super admin endpoints.
   */
  async findAllForActor(
    query: ListUsersDto,
    actor: AuthTokenPayload,
  ): Promise<PaginatedResult<UserEntity>> {
    const qb = this.buildQuery(query);

    await this.applyStaffScope(qb, actor);

    return this.paginate(qb, query);
  }

  private buildQuery(query: ListUsersDto): SelectQueryBuilder<UserEntity> {
    const qb = this.user_repository
      .createQueryBuilder('user')
      // eager relations do not apply to QueryBuilder, so join explicitly.
      .leftJoinAndSelect('user.avatar', 'avatar')
      .leftJoinAndSelect('user.education_centers', 'education_centers');

    if (query.search) {
      qb.andWhere(
        new Brackets((w) =>
          w
            .where('user.first_name ILIKE :search')
            .orWhere('user.last_name ILIKE :search')
            .orWhere('user.phone_number ILIKE :search'),
        ),
        { search: `%${query.search}%` },
      );
    }
    if (query.role) {
      qb.andWhere('user.role = :role', { role: query.role });
    }
    if (query.education_id) {
      qb.andWhere('user.education_id = :education_id', { education_id: query.education_id });
    }
    if (query.education_center_id) {
      // A separate alias from the selected join: filtering on the selected one
      // would also trim the branch list shown for each matching user.
      qb.innerJoin('user.education_centers', 'filter_center', 'filter_center.id = :center_id', {
        center_id: query.education_center_id,
      });
    }
    if (query.is_active !== undefined) {
      qb.andWhere('user.is_active = :is_active', { is_active: query.is_active });
    }

    return qb;
  }

  private async paginate(
    qb: SelectQueryBuilder<UserEntity>,
    query: ListUsersDto,
  ): Promise<PaginatedResult<UserEntity>> {
    const [data, count] = await qb
      .orderBy('user.created_at', 'DESC')
      .take(query.limit)
      .skip(query.offset)
      .getManyAndCount();

    return paginated(data, count, query);
  }

  async findOne(id: string): Promise<UserEntity> {
    const user = await this.user_repository.findOne({
      where: { id },
      relations: { education: true, education_centers: true },
    });

    if (!user) {
      throw new NotFoundException(`User with id ${id} not found`);
    }

    return user;
  }

  /**
   * Login lookup. `password` is `select: false`, so it has to be requested
   * explicitly — this is the only place that reads it.
   */
  findForAuth(phone_number: string): Promise<UserEntity | null> {
    return (
      this.user_repository
        .createQueryBuilder('user')
        .addSelect('user.password')
        // eager relations do not apply to QueryBuilder, so the login response
        // would otherwise carry no avatar and no branch list.
        .leftJoinAndSelect('user.avatar', 'avatar')
        .leftJoinAndSelect('user.education_centers', 'education_centers')
        .where('user.phone_number = :phone_number', { phone_number })
        .getOne()
    );
  }

  /**
   * The branches a staff account is responsible for. Empty for an owner,
   * whose scope is the whole education rather than a list of branches.
   *
   * Read from the database rather than from the token: revoking a branch has
   * to take effect at once, not whenever the token happens to expire.
   */
  async findCenterIds(user_id: string): Promise<string[]> {
    const centers = await this.center_repository.find({
      where: { staff: { id: user_id } },
      select: { id: true },
    });

    return centers.map((center) => center.id);
  }

  /**
   * How wide this actor reaches. Every module that has to isolate tenants
   * asks here rather than reading the token, so the rule lives in one place
   * and a branch taken away from someone applies at once.
   */
  async resolveScope(actor: AuthTokenPayload): Promise<ActorScope> {
    if (actor.type === SUPER_ADMIN_ROLE) {
      return { kind: 'all' };
    }

    if (!actor.education_id) {
      throw new ForbiddenException('Hisob hech qaysi talim tashkilotiga biriktirilmagan');
    }

    if (actor.role === UserRole.OWNER) {
      return { kind: 'education', education_id: actor.education_id };
    }

    return {
      kind: 'branches',
      education_id: actor.education_id,
      center_ids: await this.assertHasBranches(actor),
    };
  }

  /**
   * Internal: every entry point below decides the role and the placement
   * itself, so nothing outside this service gets to pick them from a request
   * body.
   */
  private async create(dto: CreateUserDto): Promise<UserEntity> {
    await this.assertPhoneIsFree(dto.phone_number);

    if (dto.avatar_id) {
      await this.uploads_service.assertExists(dto.avatar_id);
    }

    const { education_id, centers } = await this.resolvePlacement(dto);

    const user = this.user_repository.create({
      ...dto,
      education_id,
      education_centers: centers,
      avatar_id: dto.avatar_id ?? null,
      password: await bcrypt.hash(dto.password, SALT_ROUNDS),
    });

    const saved = await this.user_repository.save(user);

    return this.withoutPassword(saved);
  }

  /**
   * The only account the super admin creates directly, through /api/users.
   * Neither the role nor a branch list is part of the request: an owner is
   * always an owner, and always covers the whole education rather than any
   * one branch of it.
   */
  createOwner(dto: CreateOwnerDto): Promise<UserEntity> {
    return this.createForEducation(dto, dto.education_id, UserRole.OWNER);
  }

  /**
   * Used by the educations module for an owner: the account spans every
   * branch the organisation has, so none is attached.
   */
  createForEducation(
    dto: StaffProfileDto,
    education_id: string,
    role: UserRole,
  ): Promise<UserEntity> {
    return this.create({ ...dto, role, education_id });
  }

  /**
   * Used by the education centers module for branch staff. The education is
   * derived from the branch, so the two can never disagree.
   */
  createForCenter(
    dto: StaffProfileDto,
    education_center_id: string,
    role: UserRole,
  ): Promise<UserEntity> {
    return this.create({ ...dto, role, education_center_ids: [education_center_id] });
  }

  /** Makes an existing branch account responsible for one more branch. */
  async attachCenter(user_id: string, center: EducationCenterEntity): Promise<UserEntity> {
    const user = await this.findOne(user_id);

    if (user.role === UserRole.OWNER) {
      throw new BadRequestException('Owner filialga biriktirilmaydi — u barchasini qamraydi');
    }
    if (user.education_id !== center.education_id) {
      throw new BadRequestException('Xodim boshqa tashkilotga tegishli');
    }

    if (!user.education_centers.some((existing) => existing.id === center.id)) {
      await this.user_repository
        .createQueryBuilder()
        .relation(UserEntity, 'education_centers')
        .of(user_id)
        .add(center.id);
    }

    return this.findOne(user_id);
  }

  /** Removes a branch from an account, refusing to leave it with none. */
  async detachCenter(user_id: string, center_id: string): Promise<UserEntity> {
    const user = await this.findOne(user_id);

    if (!user.education_centers.some((center) => center.id === center_id)) {
      throw new NotFoundException('Xodim bu filialga biriktirilmagan');
    }
    if (user.education_centers.length === 1) {
      // An account with no branches can reach nothing, which reads as a bug
      // rather than as a deliberate state. Deleting the account says it.
      throw new BadRequestException(
        'Bu xodimning yagona filiali — uzish orniga hisobni ochirish kerak',
      );
    }

    await this.user_repository
      .createQueryBuilder()
      .relation(UserEntity, 'education_centers')
      .of(user_id)
      .remove(center_id);

    return this.findOne(user_id);
  }

  async update(id: string, dto: UpdateUserDto): Promise<UserEntity> {
    const user = await this.findOne(id);

    if (dto.phone_number && dto.phone_number !== user.phone_number) {
      await this.assertPhoneIsFree(dto.phone_number, id);
    }
    if (dto.avatar_id) {
      await this.uploads_service.assertExists(dto.avatar_id);
    }

    Object.assign(user, dto);

    // `avatar` is eager, so it is already loaded — and on save TypeORM lets the
    // loaded relation object win over the FK column. Setting only avatar_id
    // (to null, say) would therefore be silently undone; both have to move.
    if ('avatar_id' in dto) {
      user.avatar = dto.avatar_id ? ({ id: dto.avatar_id } as UploadEntity) : null;
    }

    if (dto.password) {
      user.password = await bcrypt.hash(dto.password, SALT_ROUNDS);
    }

    await this.user_repository.save(user);

    // Re-read so the response carries the full avatar row, not the id stub.
    return this.findOne(id);
  }

  async remove(id: string): Promise<void> {
    const user = await this.findOne(id);
    await this.user_repository.softRemove(user);
  }

  /** Reads one staff account, refusing the ones the actor may not manage. */
  async findOneForActor(id: string, actor: AuthTokenPayload): Promise<UserEntity> {
    const user = await this.findOne(id);

    await this.assertManageable(user, actor);

    return user;
  }

  async removeForActor(id: string, actor: AuthTokenPayload): Promise<void> {
    const user = await this.findOneForActor(id, actor);

    await this.user_repository.softRemove(user);
  }

  /**
   * Sets a new password. There is no reading counterpart on purpose: the
   * stored value is a bcrypt hash and is never selected, so a password can be
   * replaced but never shown.
   */
  async resetPassword(id: string, password: string, actor: AuthTokenPayload): Promise<UserEntity> {
    const user = await this.findOneForActor(id, actor);

    user.password = await bcrypt.hash(password, SALT_ROUNDS);

    await this.user_repository.save(user);

    return this.findOne(id);
  }

  /** Narrows a staff listing to what the actor is allowed to see. */
  private async applyStaffScope(
    qb: SelectQueryBuilder<UserEntity>,
    actor: AuthTokenPayload,
  ): Promise<void> {
    if (actor.type === SUPER_ADMIN_ROLE) {
      return;
    }

    if (!actor.education_id) {
      throw new ForbiddenException('Hisob hech qaysi talim tashkilotiga biriktirilmagan');
    }

    qb.andWhere('user.education_id = :scope_education_id', {
      scope_education_id: actor.education_id,
    });

    if (actor.role === UserRole.OWNER) {
      return;
    }

    if (actor.role !== UserRole.ADMINISTRATOR) {
      throw new ForbiddenException('Bu amal uchun ruxsat yoq');
    }

    const center_ids = await this.assertHasBranches(actor);

    // Anyone working in a branch the administrator runs, even if they also
    // work elsewhere: seeing a colleague is not the same as being able to
    // change their account, which assertManageable judges more strictly.
    qb.innerJoin('user.education_centers', 'scope_center', 'scope_center.id IN (:...scope_ids)', {
      scope_ids: center_ids,
    }).andWhere('user.role IN (:...manageable)', { manageable: [...ADMINISTRATOR_MANAGES] });
  }

  /**
   * Whether the actor may change or remove this account.
   *
   * Owners are left out of both roles deliberately: an owner is created and
   * removed through the super admin endpoints, so no one inside the
   * organisation can delete the organisation out from under itself.
   */
  private async assertManageable(user: UserEntity, actor: AuthTokenPayload): Promise<void> {
    if (actor.type === SUPER_ADMIN_ROLE) {
      return;
    }

    // 404 rather than 403 for anything outside the actor's organisation:
    // confirming the row exists would leak that another one has this account.
    const not_found = new NotFoundException(`User with id ${user.id} not found`);

    if (!actor.education_id || user.education_id !== actor.education_id) {
      throw not_found;
    }

    if (actor.role === UserRole.OWNER) {
      if (user.role === UserRole.OWNER) {
        throw new ForbiddenException('Owner hisobini faqat super admin boshqaradi');
      }
      return;
    }

    if (actor.role !== UserRole.ADMINISTRATOR) {
      throw new ForbiddenException('Bu amal uchun ruxsat yoq');
    }

    if (!(ADMINISTRATOR_MANAGES as readonly UserRole[]).includes(user.role)) {
      throw new ForbiddenException('Administrator faqat teacher hisoblarini boshqaradi');
    }

    const [actor_centers, user_centers] = await Promise.all([
      this.assertHasBranches(actor),
      this.findCenterIds(user.id),
    ]);

    if (!user_centers.length || !user_centers.every((id) => actor_centers.includes(id))) {
      // Subset, not overlap: a teacher who also works in a branch this
      // administrator does not run would otherwise be removed out of that
      // branch too.
      throw new ForbiddenException(
        'Bu xodim administrator yuritmaydigan filialda ham ishlaydi — uni owner boshqaradi',
      );
    }
  }

  private async assertHasBranches(actor: AuthTokenPayload): Promise<string[]> {
    const center_ids = await this.findCenterIds(actor.id);

    if (!center_ids.length) {
      throw new ForbiddenException('Hisob hech qaysi filialga biriktirilmagan');
    }

    return center_ids;
  }

  async countByRole(): Promise<Record<string, number>> {
    const rows: Array<{ role: string; count: string }> = await this.user_repository
      .createQueryBuilder('user')
      .select('user.role', 'role')
      .addSelect('COUNT(*)', 'count')
      .groupBy('user.role')
      .getRawMany();

    // Every role appears in the response, including the ones with no users,
    // so the dashboard does not have to guess which keys are missing.
    const totals = Object.fromEntries(Object.values(UserRole).map((role) => [role, 0]));
    for (const row of rows) {
      totals[row.role] = Number(row.count);
    }

    return totals;
  }

  /**
   * Where the account belongs. An owner is attached to the education itself;
   * a branch role is attached to one or more branches, and the education is
   * read off those branches rather than trusted from the request.
   */
  private async resolvePlacement(
    dto: CreateUserDto,
  ): Promise<{ education_id: string; centers: EducationCenterEntity[] }> {
    if (dto.role === UserRole.OWNER) {
      if (dto.education_center_ids?.length) {
        throw new BadRequestException('Owner filialga biriktirilmaydi — u barchasini qamraydi');
      }
      if (!dto.education_id) {
        throw new BadRequestException('owner uchun education_id yuborilishi shart');
      }

      const exists = await this.education_repository.exists({ where: { id: dto.education_id } });

      if (!exists) {
        throw new NotFoundException(`Education with id ${dto.education_id} not found`);
      }

      return { education_id: dto.education_id, centers: [] };
    }

    const requested_ids = dto.education_center_ids ?? [];

    if (!requested_ids.length) {
      throw new BadRequestException(
        'administrator va teacher uchun education_center_ids yuborilishi shart',
      );
    }

    const unique_ids = [...new Set(requested_ids)];
    const centers = await this.center_repository.find({ where: { id: In(unique_ids) } });

    if (centers.length !== unique_ids.length) {
      const found = new Set(centers.map((center) => center.id));
      const missing = unique_ids.filter((id) => !found.has(id));

      throw new NotFoundException(`Education center with id ${missing[0]} not found`);
    }

    // One account cannot straddle two organisations: its education_id, and
    // therefore its whole tenant scope, would be ambiguous.
    const education_ids = new Set(centers.map((center) => center.education_id));

    if (education_ids.size > 1) {
      throw new BadRequestException('Barcha filiallar bitta tashkilotga tegishli bolishi kerak');
    }

    const [education_id] = [...education_ids];

    if (dto.education_id && dto.education_id !== education_id) {
      throw new BadRequestException('education_id filiallarning tashkilotiga mos kelmaydi');
    }

    return { education_id, centers };
  }

  private async assertPhoneIsFree(phone_number: string, exclude_id?: string): Promise<void> {
    const existing = await this.user_repository.findOne({
      where: exclude_id ? { phone_number, id: Not(exclude_id) } : { phone_number },
      withDeleted: true,
    });

    if (existing) {
      throw new ConflictException('A user with this phone number already exists');
    }
  }

  /** `select: false` only applies to reads; a saved instance still holds it. */
  private withoutPassword(user: UserEntity): UserEntity {
    delete (user as Partial<UserEntity>).password;
    return user;
  }
}
