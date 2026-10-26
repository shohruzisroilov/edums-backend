import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Not, Repository } from 'typeorm';
import { BranchesService } from '../../branches/services/branches.service';
import { PaginatedResult, paginated, resolveOrder } from '../../common/dtos/pagination.dto';
import { RolesService } from '../../roles/services/roles.service';
import { SubscriptionEntity } from '../../subscriptions/entities/subscription.entity';
import { SubscriptionsService } from '../../subscriptions/services/subscriptions.service';
import { UploadEntity } from '../../uploads/entities/upload.entity';
import { UploadsService } from '../../uploads/services/uploads.service';
import { UserEntity } from '../../users/entities/user.entity';
import { UsersService } from '../../users/services/users.service';
import { EducationEntity } from '../entities/education.entity';
import {
  CreateEducationDto,
  CreateEducationOwnerDto,
  ListEducationsDto,
  UpdateEducationDto,
  UpdateEducationOwnerDto,
} from '../dtos/education.dto';
import { purgeEducationData } from '../utils/purge-education.util';

@Injectable()
export class EducationsService {
  constructor(
    @InjectRepository(EducationEntity)
    private readonly education_repository: Repository<EducationEntity>,
    private readonly roles_service: RolesService,
    private readonly subscriptions_service: SubscriptionsService,
    private readonly users_service: UsersService,
    private readonly uploads_service: UploadsService,
    private readonly branches_service: BranchesService,
  ) {}

  async findAll(query: ListEducationsDto): Promise<PaginatedResult<EducationEntity>> {
    const qb = this.education_repository
      .createQueryBuilder('education')
      // eager relations do not apply to QueryBuilder, so join explicitly.
      .leftJoinAndSelect('education.logo', 'logo');

    if (query.search) {
      qb.andWhere(
        new Brackets((w) =>
          w.where('education.name ILIKE :search').orWhere('education.phone_number ILIKE :search'),
        ),
        { search: `%${query.search}%` },
      );
    }
    if (query.status) {
      qb.andWhere('education.status = :status', { status: query.status });
    }

    const order = resolveOrder(query, 'DESC');
    switch (query.sort_by) {
      case 'name':
        qb.orderBy('education.name', order);
        break;
      case 'status':
        qb.orderBy('education.status', order);
        break;
      case 'created_at':
      default:
        qb.orderBy('education.created_at', order);
        break;
    }

    const [data, count] = await qb
      .take(query.limit)
      .skip(query.offset)
      .getManyAndCount();

    const statuses = await this.subscriptions_service.getStatuses(data.map((row) => row.id));
    for (const education of data) {
      education.subscription = statuses.get(education.id);
    }

    return paginated(data, count, query);
  }

  async findOne(id: string): Promise<EducationEntity> {
    const education = await this.education_repository.findOne({ where: { id } });

    if (!education) {
      throw new NotFoundException(`Education with id ${id} not found`);
    }

    education.subscription = await this.subscriptions_service.getStatus(id);

    return education;
  }

  async findSubscriptions(id: string): Promise<SubscriptionEntity[]> {
    await this.findOne(id);

    return this.subscriptions_service.findHistory(id);
  }

  /**
   * The education, its Owner role, its trial and its first branch are written
   * in one transaction: an education without that role could never be given a
   * first user, and one without a period could never be used.
   */
  async create(dto: CreateEducationDto): Promise<EducationEntity> {
    await this.assertPhoneIsFree(dto.phone_number);

    if (dto.logo_id) {
      await this.uploads_service.assertExists(dto.logo_id);
    }

    const saved = await this.education_repository.manager.transaction(async (manager) => {
      const education = await manager.save(
        manager.create(EducationEntity, { ...dto, logo_id: dto.logo_id ?? null }),
      );

      await this.roles_service.createOwnerRole(manager, education.id);
      // Same start as a self-registered education: the trial, then a tariff.
      await this.subscriptions_service.startTrial(manager, education.id);
      await this.branches_service.createDefault(manager, education.id);

      return education;
    });

    return this.findOne(saved.id);
  }

  async update(id: string, dto: UpdateEducationDto): Promise<EducationEntity> {
    const education = await this.findOne(id);

    if (dto.phone_number && dto.phone_number !== education.phone_number) {
      await this.assertPhoneIsFree(dto.phone_number, id);
    }
    if (dto.logo_id) {
      await this.uploads_service.assertExists(dto.logo_id);
    }

    Object.assign(education, dto);

    // See UsersService.setAvatar: a loaded relation overrides the FK column.
    if ('logo_id' in dto) {
      education.logo = dto.logo_id ? ({ id: dto.logo_id } as UploadEntity) : null;
    }

    await this.education_repository.save(education);

    return this.findOne(id);
  }

  /**
   * Remove an education. Cascades to users, branches, rooms, groups, etc. and frees
   * its phone number so it can be re-registered if needed.
   */
  async remove(id: string): Promise<void> {
    const education = await this.findOne(id);
    await this.education_repository.manager.transaction(async (manager) => {
      await purgeEducationData(manager, education.id);
    });
  }

  async findOwners(id: string): Promise<UserEntity[]> {
    await this.findOne(id);

    return this.users_service.findOwners(id);
  }

  async createOwner(id: string, dto: CreateEducationOwnerDto): Promise<UserEntity> {
    await this.findOne(id);

    return this.users_service.createOwner(id, dto);
  }

  async resetOwnerPassword(id: string, user_id: string, password: string): Promise<UserEntity> {
    await this.findOne(id);

    return this.users_service.resetOwnerPassword(id, user_id, password);
  }

  async updateOwner(
    id: string,
    user_id: string,
    dto: UpdateEducationOwnerDto,
  ): Promise<UserEntity> {
    await this.findOne(id);

    return this.users_service.updateOwner(id, user_id, dto);
  }

  async deleteOwner(id: string, user_id: string): Promise<UserEntity> {
    await this.findOne(id);

    return this.users_service.deleteOwner(id, user_id);
  }

  private async assertPhoneIsFree(phone_number: string, exclude_id?: string): Promise<void> {
    const existing = await this.education_repository.findOne({
      where: exclude_id ? { phone_number, id: Not(exclude_id) } : { phone_number },
      withDeleted: true,
    });

    if (existing) {
      throw new ConflictException('An education with this phone number already exists');
    }
  }
}
