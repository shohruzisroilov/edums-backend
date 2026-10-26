import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Brackets, Not, Repository } from 'typeorm';
import { AccessService } from '../../access/services/access.service';
import { PaginatedResult, paginated, resolveOrder } from '../../common/dtos/pagination.dto';
import { ActorAccess } from '../../common/types/auth.types';
import { RoleEntity } from '../../roles/entities/role.entity';
import { RolesService } from '../../roles/services/roles.service';
import { UploadEntity } from '../../uploads/entities/upload.entity';
import { UploadsService } from '../../uploads/services/uploads.service';
import { UserEntity } from '../entities/user.entity';
import { CreateUserDto, ListUsersDto, UpdateUserDto, UserProfileDto } from '../dtos/user.dto';

const SALT_ROUNDS = 10;

/** What an account may change about itself through /auth/me. */
export type OwnProfileChanges = Partial<Pick<UserEntity, 'first_name' | 'last_name' | 'avatar_id'>>;

export type UpdateEducationOwnerInput = Partial<
  Pick<UserEntity, 'first_name' | 'last_name' | 'phone_number' | 'is_active'>
>;

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly user_repository: Repository<UserEntity>,
    private readonly roles_service: RolesService,
    private readonly uploads_service: UploadsService,
  ) {}

  /* ── Inside an education (/users) ──────────────────────────────────────── */

  async findAll(query: ListUsersDto, access: ActorAccess): Promise<PaginatedResult<UserEntity>> {
    const qb = this.user_repository
      .createQueryBuilder('user')
      // eager relations do not apply to QueryBuilder, so join explicitly.
      .leftJoinAndSelect('user.avatar', 'avatar')
      .leftJoinAndSelect('user.roles', 'role')
      .where('user.education_id = :education_id', { education_id: access.education_id });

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
    if (query.role_id) {
      // A separate alias from the selected join: filtering on the selected one
      // would also trim the other roles shown for each matching user.
      qb.innerJoin('user.roles', 'filter_role', 'filter_role.id = :role_id', {
        role_id: query.role_id,
      });
    }
    if (query.is_active !== undefined) {
      qb.andWhere('user.is_active = :is_active', { is_active: query.is_active });
    }

    const order = resolveOrder(query, 'DESC');
    switch (query.sort_by) {
      case 'first_name':
        qb.orderBy('user.first_name', order).addOrderBy('user.last_name', order);
        break;
      case 'name':
      case 'last_name':
        qb.orderBy('user.last_name', order).addOrderBy('user.first_name', order);
        break;
      case 'is_active':
      case 'status':
        qb.orderBy('user.is_active', order).addOrderBy('user.last_name', 'ASC');
        break;
      case 'created_at':
      default:
        qb.orderBy('user.created_at', order);
        break;
    }

    const [data, count] = await qb
      .take(query.limit)
      .skip(query.offset)
      .getManyAndCount();

    return paginated(data, count, query);
  }

  /** One account of the education. Another education's account is a 404. */
  async findOne(id: string, education_id: string): Promise<UserEntity> {
    const user = await this.user_repository.findOne({
      where: { id, education_id },
      relations: { roles: true },
    });

    if (!user) {
      throw new NotFoundException(`User with id ${id} not found`);
    }

    return user;
  }

  async create(dto: CreateUserDto, access: ActorAccess): Promise<UserEntity> {
    const roles = await this.roles_service.findAssignable(dto.role_ids, access);

    return this.insert(dto, access.education_id, roles);
  }

  async update(id: string, dto: UpdateUserDto, access: ActorAccess): Promise<UserEntity> {
    const user = await this.findManaged(id, access);
    const is_self = user.id === access.user_id;

    const next_roles = dto.role_ids
      ? await this.resolveRoleChange(user, dto.role_ids, access, is_self)
      : user.roles;
    const next_active = dto.is_active ?? user.is_active;

    if (is_self && next_active !== user.is_active) {
      throw new ForbiddenException('Ozingizni faolsizlantira olmaysiz');
    }

    if (dto.phone_number && dto.phone_number !== user.phone_number) {
      await this.assertPhoneIsFree(dto.phone_number, id);
    }
    if (dto.avatar_id) {
      await this.uploads_service.assertExists(dto.avatar_id);
    }

    // Losing the last active owner would leave the education with nobody who
    // can hand the Owner role to anyone again.
    const stays_owner = AccessService.hasOwnerRole(next_roles) && next_active;
    if (AccessService.hasOwnerRole(user.roles) && user.is_active && !stays_owner) {
      await this.assertAnotherActiveOwner(user);
    }

    if (dto.first_name !== undefined) user.first_name = dto.first_name;
    if (dto.last_name !== undefined) user.last_name = dto.last_name;
    if (dto.phone_number !== undefined) user.phone_number = dto.phone_number;
    if ('avatar_id' in dto) this.setAvatar(user, dto.avatar_id ?? null);
    user.is_active = next_active;
    user.roles = next_roles;

    await this.user_repository.save(user);

    return this.findOne(id, access.education_id);
  }

  /**
   * Sets a new password for someone else. There is no reading counterpart on
   * purpose: the stored value is a bcrypt hash and is never selected.
   */
  async resetPassword(id: string, password: string, access: ActorAccess): Promise<UserEntity> {
    const user = await this.findManaged(id, access);

    if (user.id === access.user_id) {
      throw new ForbiddenException('Oz parolingizni profil orqali ozgartiring');
    }

    await this.user_repository.update(user.id, {
      password: await bcrypt.hash(password, SALT_ROUNDS),
      // Sessions opened with the old password end.
      password_changed_at: new Date(),
    });

    return this.findOne(id, access.education_id);
  }

  async remove(id: string, access: ActorAccess): Promise<UserEntity> {
    const user = await this.findManaged(id, access);

    if (user.id === access.user_id) {
      throw new ForbiddenException('Ozingizni ochira olmaysiz');
    }
    if (AccessService.hasOwnerRole(user.roles) && user.is_active) {
      await this.assertAnotherActiveOwner(user);
    }

    await this.user_repository.softRemove(user);

    return user;
  }

  /**
   * Active accounts of the education, names only — for pickers such as a
   * group's teacher. No phone numbers: whoever picks a teacher needs no more.
   */
  findOptions(
    education_id: string,
  ): Promise<Pick<UserEntity, 'id' | 'first_name' | 'last_name'>[]> {
    return this.user_repository.find({
      select: { id: true, first_name: true, last_name: true },
      where: { education_id, is_active: true },
      order: { last_name: 'ASC', first_name: 'ASC' },
      // `avatar` is eager; a picker has no use for it.
      loadEagerRelations: false,
    });
  }

  /** For modules that attach an account to something (a group's teacher). */
  async findActiveMember(id: string, education_id: string): Promise<UserEntity> {
    const user = await this.user_repository.findOne({
      where: { id, education_id, is_active: true },
      loadEagerRelations: false,
    });

    if (!user) {
      throw new BadRequestException('Foydalanuvchi topilmadi yoki faol emas');
    }

    return user;
  }

  /* ── Super admin (/educations/:id/owners) ──────────────────────────────── */

  async createOwner(
    education_id: string,
    dto: Omit<UserProfileDto, 'avatar_id'>,
  ): Promise<UserEntity> {
    const owner_role = await this.roles_service.findOwnerRole(education_id);

    return this.insert(dto, education_id, [owner_role]);
  }

  findOwners(education_id: string): Promise<UserEntity[]> {
    return this.user_repository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.avatar', 'avatar')
      .leftJoinAndSelect('user.roles', 'role')
      .innerJoin('user.roles', 'owner_role', 'owner_role.is_system = true')
      .where('user.education_id = :education_id', { education_id })
      .orderBy('user.created_at', 'ASC')
      .getMany();
  }

  async resetOwnerPassword(
    education_id: string,
    user_id: string,
    password: string,
  ): Promise<UserEntity> {
    const user = await this.findOne(user_id, education_id);

    // The super admin reaches owners only; everyone else is the education's
    // own business.
    if (!AccessService.hasOwnerRole(user.roles)) {
      throw new NotFoundException(`Owner with id ${user_id} not found`);
    }

    await this.user_repository.update(user.id, {
      password: await bcrypt.hash(password, SALT_ROUNDS),
      // Sessions opened with the old password end.
      password_changed_at: new Date(),
    });

    return this.findOne(user_id, education_id);
  }

  async updateOwner(
    education_id: string,
    user_id: string,
    dto: UpdateEducationOwnerInput,
  ): Promise<UserEntity> {
    const user = await this.findOne(user_id, education_id);

    if (!AccessService.hasOwnerRole(user.roles)) {
      throw new NotFoundException(`Owner with id ${user_id} not found`);
    }

    const next_active = dto.is_active ?? user.is_active;

    if (dto.phone_number && dto.phone_number !== user.phone_number) {
      await this.assertPhoneIsFree(dto.phone_number, user_id);
    }

    // Losing the last active owner would leave the education with nobody who
    // can hand the Owner role to anyone again.
    if (user.is_active && !next_active) {
      await this.assertAnotherActiveOwner(user);
    }

    if (dto.first_name !== undefined) user.first_name = dto.first_name;
    if (dto.last_name !== undefined) user.last_name = dto.last_name;
    if (dto.phone_number !== undefined) user.phone_number = dto.phone_number;
    user.is_active = next_active;

    await this.user_repository.save(user);

    return this.findOne(user_id, education_id);
  }

  async deleteOwner(education_id: string, user_id: string): Promise<UserEntity> {
    const user = await this.findOne(user_id, education_id);

    if (!AccessService.hasOwnerRole(user.roles)) {
      throw new NotFoundException(`Owner with id ${user_id} not found`);
    }

    await this.assertAnotherActiveOwner(user);

    await this.user_repository.softRemove(user);

    return user;
  }

  /* ── The account itself (/auth) ────────────────────────────────────────── */

  /**
   * Login lookup. `password` is `select: false`, so it has to be requested
   * explicitly — this and changeOwnPassword are the only places that read it.
   */
  findForAuth(phone_number: string): Promise<UserEntity | null> {
    return this.user_repository
      .createQueryBuilder('user')
      .addSelect('user.password')
      .where('user.phone_number = :phone_number', { phone_number })
      .getOne();
  }

  /** Everything /auth/me reports: the education and each role's permissions. */
  async findOwnProfile(id: string): Promise<UserEntity> {
    const user = await this.user_repository.findOne({
      where: { id },
      relations: { education: true, roles: { permissions: true } },
    });

    if (!user) {
      throw new NotFoundException(`User with id ${id} not found`);
    }

    return user;
  }

  async updateOwnProfile(id: string, changes: OwnProfileChanges): Promise<UserEntity> {
    const user = await this.findOwnProfile(id);

    if (changes.avatar_id) {
      await this.uploads_service.assertExists(changes.avatar_id);
    }

    if (changes.first_name !== undefined) user.first_name = changes.first_name;
    if (changes.last_name !== undefined) user.last_name = changes.last_name;
    if ('avatar_id' in changes) this.setAvatar(user, changes.avatar_id ?? null);

    await this.user_repository.save(user);

    return this.findOwnProfile(id);
  }

  async changeOwnPassword(id: string, current: string, next: string): Promise<void> {
    const user = await this.user_repository
      .createQueryBuilder('user')
      .addSelect('user.password')
      .where('user.id = :id', { id })
      .getOne();

    // 400, not 401: a wrong current password must not log the user out.
    if (!user || !(await bcrypt.compare(current, user.password))) {
      throw new BadRequestException('Joriy parol notogri');
    }

    await this.user_repository.update(id, {
      password: await bcrypt.hash(next, SALT_ROUNDS),
      password_changed_at: new Date(),
    });
  }

  /** For a reset the caller has already authorised (an SMS code to the login phone). */
  async setPassword(id: string, password: string): Promise<void> {
    await this.user_repository.update(id, {
      password: await bcrypt.hash(password, SALT_ROUNDS),
      password_changed_at: new Date(),
    });
  }

  /* ── Internals ─────────────────────────────────────────────────────────── */

  private async insert(
    dto: Omit<UserProfileDto, 'avatar_id'> & { avatar_id?: string | null },
    education_id: string,
    roles: RoleEntity[],
  ): Promise<UserEntity> {
    await this.assertPhoneIsFree(dto.phone_number);

    if (dto.avatar_id) {
      await this.uploads_service.assertExists(dto.avatar_id);
    }

    const saved = await this.user_repository.save(
      this.user_repository.create({
        first_name: dto.first_name,
        last_name: dto.last_name,
        phone_number: dto.phone_number,
        password: await bcrypt.hash(dto.password, SALT_ROUNDS),
        avatar_id: dto.avatar_id ?? null,
        education_id,
        roles,
      }),
    );

    return this.findOne(saved.id, education_id);
  }

  /**
   * Loads an account the actor is about to change, refusing the ones they may
   * not touch. Roles come with their permissions, which the check needs.
   */
  private async findManaged(id: string, access: ActorAccess): Promise<UserEntity> {
    const user = await this.user_repository.findOne({
      where: { id, education_id: access.education_id },
      relations: { roles: { permissions: true } },
    });

    if (!user) {
      throw new NotFoundException(`User with id ${id} not found`);
    }

    this.assertCanManage(user, access);

    return user;
  }

  /**
   * Nobody manages someone who can do more than they can: otherwise a user
   * with users.update could reset an owner's password and log in as them.
   */
  private assertCanManage(user: UserEntity, access: ActorAccess): void {
    if (access.is_owner) {
      return;
    }

    if (AccessService.hasOwnerRole(user.roles)) {
      throw new ForbiddenException('Owner hisobini faqat owner boshqaradi');
    }

    if (!AccessService.covers(access, AccessService.permissionsOf(user.roles))) {
      throw new ForbiddenException('Bu foydalanuvchining ruxsatlari sizdagidan keng');
    }
  }

  /**
   * The roles the account will have after the change. An account may not
   * change its own roles — resending the same set is fine, so a form that
   * always submits every field still works on one's own row.
   */
  private async resolveRoleChange(
    user: UserEntity,
    role_ids: string[],
    access: ActorAccess,
    is_self: boolean,
  ): Promise<RoleEntity[]> {
    if (is_self) {
      const current = new Set(user.roles.map((role) => role.id));
      const requested = new Set(role_ids);
      const unchanged =
        current.size === requested.size && [...requested].every((id) => current.has(id));

      if (!unchanged) {
        throw new ForbiddenException('Oz rollaringizni ozgartira olmaysiz');
      }

      return user.roles;
    }

    return this.roles_service.findAssignable(role_ids, access);
  }

  private async assertAnotherActiveOwner(user: UserEntity): Promise<void> {
    const exists = await this.user_repository
      .createQueryBuilder('user')
      .innerJoin('user.roles', 'role', 'role.is_system = true')
      .where('user.education_id = :education_id', { education_id: user.education_id })
      .andWhere('user.is_active = true')
      .andWhere('user.id != :id', { id: user.id })
      .getExists();

    if (!exists) {
      throw new ForbiddenException('Markazda kamida bitta faol owner qolishi kerak');
    }
  }

  /** Deleted accounts do not hold their number (see the partial unique index). */
  private async assertPhoneIsFree(phone_number: string, exclude_id?: string): Promise<void> {
    const existing = await this.user_repository.findOne({
      where: exclude_id ? { phone_number, id: Not(exclude_id) } : { phone_number },
    });

    if (existing) {
      throw new ConflictException('A user with this phone number already exists');
    }
  }

  /**
   * `avatar` is eager, so it is already loaded — and on save TypeORM lets the
   * loaded relation object win over the FK column. Setting only avatar_id
   * (to null, say) would therefore be silently undone; both have to move.
   */
  private setAvatar(user: UserEntity, avatar_id: string | null): void {
    user.avatar_id = avatar_id;
    user.avatar = avatar_id ? ({ id: avatar_id } as UploadEntity) : null;
  }
}
