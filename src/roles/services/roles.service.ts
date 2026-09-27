import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { AccessService } from '../../access/services/access.service';
import { ActorAccess } from '../../common/types/auth.types';
import { PermissionEntity } from '../../permissions/entities/permission.entity';
import { ALL_PERMISSIONS } from '../../permissions/permissions.catalog';
import { OWNER_ROLE_NAME, RoleEntity } from '../entities/role.entity';
import { CreateRoleDto, ListRolesDto, RoleResponseDto, UpdateRoleDto } from '../dtos/role.dto';

@Injectable()
export class RolesService {
  constructor(
    @InjectRepository(RoleEntity)
    private readonly role_repository: Repository<RoleEntity>,
  ) {}

  async findAll(query: ListRolesDto, access: ActorAccess): Promise<RoleResponseDto[]> {
    await this.ensureDefaultRolesExist(access.education_id);

    const qb = this.role_repository
      .createQueryBuilder('role')
      .leftJoinAndSelect('role.permissions', 'permission')
      .where('role.education_id = :education_id', { education_id: access.education_id });

    if (query.search) {
      qb.andWhere('role.name ILIKE :search', { search: `%${query.search}%` });
    }

    // Owner first, then in the order the education created them.
    const roles = await qb
      .orderBy('role.is_system', 'DESC')
      .addOrderBy('role.created_at', 'ASC')
      .getMany();

    const counts = await this.countUsers(roles.map((role) => role.id));

    return roles.map((role) => this.toResponse(role, counts.get(role.id) ?? 0));
  }

  async findOne(id: string, access: ActorAccess): Promise<RoleResponseDto> {
    const role = await this.findEntity(id, access.education_id);
    const counts = await this.countUsers([role.id]);

    return this.toResponse(role, counts.get(role.id) ?? 0);
  }

  async create(dto: CreateRoleDto, access: ActorAccess): Promise<RoleResponseDto> {
    this.assertCanGrant(dto.permissions, access);
    await this.assertNameIsFree(dto.name, access.education_id);

    const saved = await this.role_repository.save(
      this.role_repository.create({
        education_id: access.education_id,
        name: dto.name,
        description: dto.description ?? null,
        is_system: false,
        permissions: this.toPermissionRows(dto.permissions),
      }),
    );

    return this.findOne(saved.id, access);
  }

  async update(id: string, dto: UpdateRoleDto, access: ActorAccess): Promise<RoleResponseDto> {
    const role = await this.findEntity(id, access.education_id);

    this.assertEditable(role, access);

    if (dto.name !== undefined && dto.name.toLowerCase() !== role.name.toLowerCase()) {
      await this.assertNameIsFree(dto.name, access.education_id, role.id);
    }
    if (dto.name !== undefined) {
      role.name = dto.name;
    }
    if (dto.description !== undefined) {
      role.description = dto.description || null;
    }
    if (dto.permissions !== undefined) {
      this.assertCanGrant(dto.permissions, access);
      role.permissions = this.toPermissionRows(dto.permissions);
    }

    await this.role_repository.save(role);

    return this.findOne(role.id, access);
  }

  async remove(id: string, access: ActorAccess): Promise<RoleEntity> {
    const role = await this.findEntity(id, access.education_id);

    this.assertEditable(role, access);

    const users_count = (await this.countUsers([role.id])).get(role.id) ?? 0;

    // Refused rather than cascaded: silently stripping a role off people
    // would lock them out of things with nobody having decided that.
    if (users_count > 0) {
      throw new ConflictException(
        `Bu rol ${users_count} ta foydalanuvchiga biriktirilgan — avval ulardan olib tashlang`,
      );
    }

    const { id: role_id } = role;
    await this.role_repository.remove(role);

    // remove() clears the id on the entity it was given.
    return { ...role, id: role_id };
  }

  /**
   * Opens default roles (Owner, O'qituvchi, Administrator, Menejer) for a freshly created education.
   * Takes the caller's EntityManager so it lands in the same transaction as the education row.
   */
  async createOwnerRole(manager: EntityManager, education_id: string): Promise<RoleEntity> {
    const repository = manager.getRepository(RoleEntity);

    const owner_role = await repository.save(
      repository.create({
        education_id,
        name: OWNER_ROLE_NAME,
        description: null,
        is_system: true,
        permissions: [],
      }),
    );

    await this.createDefaultNonSystemRoles(manager, education_id);

    return owner_role;
  }

  /**
   * Ensures that standard default non-system roles (O'qituvchi, Administrator, Menejer)
   * exist for an education.
   */
  async ensureDefaultRolesExist(education_id: string): Promise<void> {
    const nonSystemCount = await this.role_repository.count({
      where: { education_id, is_system: false },
    });

    if (nonSystemCount === 0) {
      await this.createDefaultNonSystemRoles(this.role_repository.manager, education_id);
    }
  }

  private async createDefaultNonSystemRoles(manager: EntityManager, education_id: string): Promise<void> {
    const repository = manager.getRepository(RoleEntity);

    const default_roles = [
      {
        name: "O'qituvchi",
        description: "O'qituvchi uchun standart ruxsatlar (kurslar, guruhlar, o'quvchilar, davomat)",
        permissions: [
          'courses.view',
          'groups.view',
          'students.view',
          'attendance.view',
          'attendance.mark',
        ],
      },
      {
        name: 'Administrator',
        description: "Resepshn va administrator (lidlar, o'quvchilar, guruhlar va to'lovlarni qabul qilish)",
        permissions: [
          'leads.view',
          'leads.create',
          'leads.update',
          'students.view',
          'students.create',
          'students.update',
          'groups.view',
          'groups.create',
          'groups.update',
          'courses.view',
          'attendance.view',
          'attendance.mark',
          'payments.view',
          'payments.create',
        ],
      },
      {
        name: 'Menejer',
        description: "Bosh menejer (barcha operatsion boshqaruv, moliya, xodimlar, xarajatlar va hisobotlar)",
        permissions: [
          'users.view',
          'users.create',
          'users.update',
          'branches.view',
          'courses.view',
          'courses.create',
          'courses.update',
          'groups.view',
          'groups.create',
          'groups.update',
          'groups.delete',
          'students.view',
          'students.create',
          'students.update',
          'students.delete',
          'leads.view',
          'leads.create',
          'leads.update',
          'leads.delete',
          'payments.view',
          'payments.create',
          'payments.delete',
          'attendance.view',
          'attendance.mark',
          'reports.view',
          'expenses.view',
          'expenses.manage',
          'salaries.view',
          'salaries.manage',
          'audit.view',
        ],
      },
    ];

    for (const item of default_roles) {
      const exists = await repository.exists({
        where: { education_id, name: item.name },
      });

      if (!exists) {
        await repository.save(
          repository.create({
            education_id,
            name: item.name,
            description: item.description,
            is_system: false,
            permissions: this.toPermissionRows(item.permissions),
          }),
        );
      }
    }
  }

  async findOwnerRole(education_id: string): Promise<RoleEntity> {
    const role = await this.role_repository.findOne({ where: { education_id, is_system: true } });

    if (!role) {
      // Only reachable if the row was deleted by hand; every education gets
      // one in the same transaction that creates it.
      throw new NotFoundException('Markazning Owner roli topilmadi');
    }

    return role;
  }

  /**
   * The roles behind `role_ids`, checked for being assignable by `access`:
   * they must belong to the actor's education, the Owner role can only be
   * handed out by an owner, and no role may grant more than the actor has.
   */
  async findAssignable(role_ids: string[], access: ActorAccess): Promise<RoleEntity[]> {
    const unique_ids = [...new Set(role_ids)];
    const roles = await this.role_repository.find({
      where: { id: In(unique_ids), education_id: access.education_id },
      relations: { permissions: true },
    });

    if (roles.length !== unique_ids.length) {
      // Same answer for "no such role" and "another education's role", so
      // the endpoint cannot be used to probe other tenants.
      throw new BadRequestException('Rol topilmadi');
    }

    if (!access.is_owner) {
      if (AccessService.hasOwnerRole(roles)) {
        throw new ForbiddenException('Owner rolini faqat owner biriktiradi');
      }

      const granted = AccessService.permissionsOf(roles);

      if (!AccessService.covers(access, granted)) {
        throw new ForbiddenException('Sizda yoq ruxsatlarga ega rolni biriktira olmaysiz');
      }
    }

    return roles;
  }

  private async findEntity(id: string, education_id: string): Promise<RoleEntity> {
    const role = await this.role_repository.findOne({
      where: { id, education_id },
      relations: { permissions: true },
    });

    // 404 for another education's role too: confirming it exists would leak it.
    if (!role) {
      throw new NotFoundException(`Role with id ${id} not found`);
    }

    return role;
  }

  /**
   * The Owner role is fixed, and nobody may edit a role that grants more than
   * they hold themselves — otherwise a user with roles.update could strip a
   * role they are not allowed to hand out, or hand it more.
   */
  private assertEditable(role: RoleEntity, access: ActorAccess): void {
    if (role.is_system) {
      throw new ForbiddenException('Owner rolini ozgartirib yoki ochirib bolmaydi');
    }

    const current = role.permissions.map((permission) => permission.key);

    if (!AccessService.covers(access, current)) {
      throw new ForbiddenException('Bu rolda sizda yoq ruxsatlar bor');
    }
  }

  /** A user can only put on a role the permissions they hold themselves. */
  private assertCanGrant(permissions: string[], access: ActorAccess): void {
    if (!AccessService.covers(access, permissions)) {
      throw new ForbiddenException('Rolga faqat ozingizda bor ruxsatlarni bera olasiz');
    }
  }

  private async assertNameIsFree(
    name: string,
    education_id: string,
    exclude_id?: string,
  ): Promise<void> {
    const qb = this.role_repository
      .createQueryBuilder('role')
      .where('role.education_id = :education_id', { education_id })
      .andWhere('LOWER(role.name) = LOWER(:name)', { name });

    if (exclude_id) {
      qb.andWhere('role.id != :exclude_id', { exclude_id });
    }

    if (await qb.getExists()) {
      throw new ConflictException('Bu nomdagi rol allaqachon mavjud');
    }
  }

  /**
   * Users per role, counting only accounts that still exist: a soft-deleted
   * user keeps their user_roles rows, and should not block deleting the role.
   */
  private async countUsers(role_ids: string[]): Promise<Map<string, number>> {
    if (!role_ids.length) {
      return new Map();
    }

    const rows: Array<{ role_id: string; count: string }> = await this.role_repository.manager
      .createQueryBuilder()
      .select('user_role.role_id', 'role_id')
      .addSelect('COUNT(*)', 'count')
      .from('user_roles', 'user_role')
      .innerJoin('users', 'u', 'u.id = user_role.user_id AND u.deleted_at IS NULL')
      .where('user_role.role_id IN (:...role_ids)', { role_ids })
      .groupBy('user_role.role_id')
      .getRawMany();

    return new Map(rows.map((row) => [row.role_id, Number(row.count)]));
  }

  private toPermissionRows(permissions: string[]): PermissionEntity[] {
    return [...new Set(permissions)].map((key) => ({ key }) as PermissionEntity);
  }

  private toResponse(role: RoleEntity, users_count: number): RoleResponseDto {
    return {
      id: role.id,
      name: role.name,
      description: role.description,
      is_system: role.is_system,
      permissions: role.is_system
        ? [...ALL_PERMISSIONS]
        : role.permissions.map((permission) => permission.key),
      users_count,
      created_at: role.created_at,
      updated_at: role.updated_at,
    };
  }
}
