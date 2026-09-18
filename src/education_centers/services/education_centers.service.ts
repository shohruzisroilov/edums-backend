import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Not, Repository } from 'typeorm';
import { PaginatedResult, paginated } from '../../common/dtos/pagination.dto';
import {
  ADMINISTRATOR_MANAGES,
  SUPER_ADMIN_ROLE,
  UserRole,
} from '../../common/enums/user_role.enum';
import { AuthTokenPayload } from '../../common/types/auth.types';
import { EducationEntity } from '../../educations/entities/education.entity';
import { UserEntity } from '../../users/entities/user.entity';
import { UserService } from '../../users/services/users.service';
import { EducationCenterEntity } from '../entities/education_center.entity';
import { CreateCenterStaffDto } from '../dtos/create_center_staff.dto';
import { CreateEducationCenterDto } from '../dtos/create_education_center.dto';
import { ListEducationCentersDto } from '../dtos/list_education_centers.dto';
import { UpdateEducationCenterDto } from '../dtos/update_education_center.dto';

/** What a given actor is allowed to reach; one field or the other, never both. */
type CenterScope = { education_id?: string; center_ids?: string[] };

@Injectable()
export class EducationCentersService {
  constructor(
    @InjectRepository(EducationCenterEntity)
    private readonly center_repository: Repository<EducationCenterEntity>,
    // The repository rather than EducationsService: the educations module
    // already depends on this one through UserModule, and injecting the
    // service back would close the cycle.
    @InjectRepository(EducationEntity)
    private readonly education_repository: Repository<EducationEntity>,
    private readonly user_service: UserService,
  ) {}

  async findAll(
    query: ListEducationCentersDto,
    actor: AuthTokenPayload,
  ): Promise<PaginatedResult<EducationCenterEntity>> {
    const qb = this.center_repository
      .createQueryBuilder('center')
      .leftJoinAndSelect('center.education', 'education');

    // Tenant isolation (TZ section 20). An owner sees every branch of their
    // own organisation; a branch role sees only the branches it is assigned
    // to; a super admin sees everything unless they narrow it down.
    const scope = await this.resolveReadScope(query.education_id, actor);
    if (scope.education_id) {
      qb.andWhere('center.education_id = :education_id', { education_id: scope.education_id });
    }
    if (scope.center_ids) {
      qb.andWhere('center.id IN (:...center_ids)', { center_ids: scope.center_ids });
    }

    if (query.search) {
      qb.andWhere(
        new Brackets((w) =>
          w.where('center.name ILIKE :search').orWhere('center.phone_number ILIKE :search'),
        ),
        { search: `%${query.search}%` },
      );
    }
    if (query.status) {
      qb.andWhere('center.status = :status', { status: query.status });
    }

    const [data, count] = await qb
      .orderBy('center.created_at', 'DESC')
      .take(query.limit)
      .skip(query.offset)
      .getManyAndCount();

    return paginated(data, count, query);
  }

  async findOne(id: string, actor: AuthTokenPayload): Promise<EducationCenterEntity> {
    const center = await this.center_repository.findOne({
      where: { id },
      relations: { education: true },
    });

    if (!center) {
      throw new NotFoundException(`Education center with id ${id} not found`);
    }

    await this.assertVisible(center, actor);

    return center;
  }

  async create(
    dto: CreateEducationCenterDto,
    actor: AuthTokenPayload,
  ): Promise<EducationCenterEntity> {
    const education_id = this.resolveWriteEducation(dto.education_id, actor);

    await this.assertEducationExists(education_id);
    await this.assertPhoneIsFree(dto.phone_number, education_id);

    const center = this.center_repository.create({ ...dto, education_id });

    return this.center_repository.save(center);
  }

  async update(
    id: string,
    dto: UpdateEducationCenterDto,
    actor: AuthTokenPayload,
  ): Promise<EducationCenterEntity> {
    const center = await this.findOne(id, actor);

    if (dto.phone_number && dto.phone_number !== center.phone_number) {
      await this.assertPhoneIsFree(dto.phone_number, center.education_id, id);
    }

    Object.assign(center, dto);

    await this.center_repository.save(center);

    return this.findOne(id, actor);
  }

  /**
   * Soft delete cascades in application terms only: the staff and students of
   * the branch stay in their tables but are unreachable through it, which
   * keeps audit history intact.
   */
  async remove(id: string, actor: AuthTokenPayload): Promise<void> {
    const center = await this.findOne(id, actor);
    await this.center_repository.softRemove(center);
  }

  /**
   * Creates a branch account. The new staff member starts responsible for
   * this one branch; more are added with attachStaff.
   */
  async createStaff(
    id: string,
    dto: CreateCenterStaffDto,
    actor: AuthTokenPayload,
  ): Promise<UserEntity> {
    const center = await this.findOne(id, actor);

    // An administrator runs the branch and staffs it, but only below their
    // own level — appointing a peer would let the role clone itself, and that
    // stays with the owner.
    if (
      actor.role === UserRole.ADMINISTRATOR &&
      !(ADMINISTRATOR_MANAGES as readonly UserRole[]).includes(dto.role)
    ) {
      throw new ForbiddenException('Administrator faqat teacher qosha oladi');
    }

    const { role, ...profile } = dto;

    return this.user_service.createForCenter(profile, center.id, role);
  }

  /** Makes an existing staff member responsible for this branch as well. */
  async attachStaff(id: string, user_id: string, actor: AuthTokenPayload): Promise<UserEntity> {
    const center = await this.findOne(id, actor);

    return this.user_service.attachCenter(user_id, center);
  }

  async detachStaff(id: string, user_id: string, actor: AuthTokenPayload): Promise<UserEntity> {
    const center = await this.findOne(id, actor);

    return this.user_service.detachCenter(user_id, center.id);
  }

  async findStaff(id: string, actor: AuthTokenPayload): Promise<UserEntity[]> {
    await this.findOne(id, actor);

    const { data } = await this.user_service.findAll({
      education_center_id: id,
      limit: 200,
      offset: 0,
    });

    return data;
  }

  /** Which rows a list request may read; an empty object means everything. */
  private async resolveReadScope(
    requested: string | undefined,
    actor: AuthTokenPayload,
  ): Promise<CenterScope> {
    if (actor.type === SUPER_ADMIN_ROLE) {
      return { education_id: requested };
    }

    if (!actor.education_id) {
      throw new ForbiddenException('Hisob hech qaysi talim tashkilotiga biriktirilmagan');
    }
    if (requested && requested !== actor.education_id) {
      throw new ForbiddenException('Boshqa tashkilot filiallari korilmaydi');
    }

    if (actor.role === UserRole.OWNER) {
      return { education_id: actor.education_id };
    }

    const center_ids = await this.user_service.findCenterIds(actor.id);

    if (!center_ids.length) {
      throw new ForbiddenException('Hisob hech qaysi filialga biriktirilmagan');
    }

    return { center_ids };
  }

  /** Which education a new branch belongs to. Opening one is the owner's call. */
  private resolveWriteEducation(requested: string | undefined, actor: AuthTokenPayload): string {
    if (actor.type === SUPER_ADMIN_ROLE) {
      if (!requested) {
        throw new BadRequestException('education_id is required for super admin');
      }
      return requested;
    }

    if (actor.role !== UserRole.OWNER) {
      throw new ForbiddenException('Filial ochish va ozgartirish faqat owner huquqida');
    }
    if (!actor.education_id) {
      throw new ForbiddenException('Hisob hech qaysi talim tashkilotiga biriktirilmagan');
    }

    // Silently ignoring a mismatched id would let a caller believe the branch
    // went somewhere it did not, so this is rejected rather than overridden.
    if (requested && requested !== actor.education_id) {
      throw new ForbiddenException('Boshqa tashkilotga filial qoshib bolmaydi');
    }

    return actor.education_id;
  }

  private async assertVisible(
    center: EducationCenterEntity,
    actor: AuthTokenPayload,
  ): Promise<void> {
    if (actor.type === SUPER_ADMIN_ROLE) {
      return;
    }

    // 404 rather than 403 throughout: confirming the row exists would leak the
    // fact that another organisation has a branch with this id.
    if (center.education_id !== actor.education_id) {
      throw new NotFoundException(`Education center with id ${center.id} not found`);
    }

    if (actor.role === UserRole.OWNER) {
      return;
    }

    const center_ids = await this.user_service.findCenterIds(actor.id);

    if (!center_ids.includes(center.id)) {
      throw new NotFoundException(`Education center with id ${center.id} not found`);
    }
  }

  private async assertEducationExists(education_id: string): Promise<void> {
    const exists = await this.education_repository.exists({ where: { id: education_id } });

    if (!exists) {
      throw new NotFoundException(`Education with id ${education_id} not found`);
    }
  }

  private async assertPhoneIsFree(
    phone_number: string,
    education_id: string,
    exclude_id?: string,
  ): Promise<void> {
    const existing = await this.center_repository.findOne({
      where: exclude_id
        ? { phone_number, education_id, id: Not(exclude_id) }
        : { phone_number, education_id },
      withDeleted: true,
    });

    if (existing) {
      throw new ConflictException('Bu tashkilotda shu telefon raqamli filial allaqachon bor');
    }
  }
}
