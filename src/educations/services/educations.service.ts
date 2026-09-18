import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, In, Not, Repository } from 'typeorm';
import { PaginatedResult, paginated } from '../../common/dtos/pagination.dto';
import { UserRole } from '../../common/enums/user_role.enum';
import { TariffsService } from '../../tariffs/services/tariffs.service';
import { UploadEntity } from '../../uploads/entities/upload.entity';
import { UploadsService } from '../../uploads/services/uploads.service';
import { UserEntity } from '../../users/entities/user.entity';
import { UserService } from '../../users/services/users.service';
import { EducationEntity } from '../entities/education.entity';
import {
  EducationSubscriptionEntity,
  SubscriptionStatus,
} from '../entities/education_subscription.entity';
import { CreateEducationDto } from '../dtos/create_education.dto';
import { CreateEducationOwnerDto } from '../dtos/create_education_owner.dto';
import { ListEducationsDto } from '../dtos/list_educations.dto';
import { UpdateEducationDto } from '../dtos/update_education.dto';

@Injectable()
export class EducationsService {
  constructor(
    @InjectRepository(EducationEntity)
    private readonly education_repository: Repository<EducationEntity>,
    @InjectRepository(EducationSubscriptionEntity)
    private readonly subscription_repository: Repository<EducationSubscriptionEntity>,
    private readonly tariffs_service: TariffsService,
    private readonly user_service: UserService,
    private readonly uploads_service: UploadsService,
  ) {}

  async findAll(query: ListEducationsDto): Promise<PaginatedResult<EducationEntity>> {
    const qb = this.education_repository
      .createQueryBuilder('education')
      // eager relations do not apply to QueryBuilder, so join explicitly.
      .leftJoinAndSelect('education.logo', 'logo')
      .leftJoinAndSelect('education.centers', 'centers');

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
    if (query.tariff_id) {
      // The tariff of an organisation is the one on its current subscription,
      // so the filter reaches through that rather than a column here.
      qb.innerJoin(
        'education.subscriptions',
        'tariff_filter',
        'tariff_filter.status = :active AND tariff_filter.tariff_id = :tariff_id',
        { active: SubscriptionStatus.ACTIVE, tariff_id: query.tariff_id },
      );
    }

    const [data, count] = await qb
      .orderBy('education.created_at', 'DESC')
      .take(query.limit)
      .skip(query.offset)
      .getManyAndCount();

    await this.attachCurrentSubscriptions(data);

    return paginated(data, count, query);
  }

  async findOne(id: string): Promise<EducationEntity> {
    const education = await this.education_repository.findOne({
      where: { id },
      relations: { logo: true, centers: true },
    });

    if (!education) {
      throw new NotFoundException(`Education with id ${id} not found`);
    }

    await this.attachCurrentSubscriptions([education]);

    return education;
  }

  /** Existence check for callers that do not need the row itself. */
  async assertExists(id: string): Promise<void> {
    const exists = await this.education_repository.exists({ where: { id } });

    if (!exists) {
      throw new NotFoundException(`Education with id ${id} not found`);
    }
  }

  /** Every subscription period the organisation has ever had, newest first. */
  async findSubscriptions(id: string): Promise<EducationSubscriptionEntity[]> {
    await this.assertExists(id);

    return this.subscription_repository.find({
      where: { education_id: id },
      order: { starts_at: 'DESC' },
    });
  }

  async create(dto: CreateEducationDto): Promise<EducationEntity> {
    await this.assertPhoneIsFree(dto.phone_number);

    if (dto.logo_id) {
      await this.uploads_service.assertExists(dto.logo_id);
    }

    const education = this.education_repository.create({
      ...dto,
      logo_id: dto.logo_id ?? null,
    });

    const saved = await this.education_repository.save(education);

    // Through the same path as PATCH /:id/tariff, so an organisation created
    // with a tariff gets a real subscription period rather than a bare id.
    if (dto.tariff_id) {
      await this.openSubscription(saved.id, dto.tariff_id);
    }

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

    // See UserService.update: a loaded relation overrides the FK column.
    if ('logo_id' in dto) {
      education.logo = dto.logo_id ? ({ id: dto.logo_id } as UploadEntity) : null;
    }

    await this.education_repository.save(education);

    return this.findOne(id);
  }

  /**
   * Soft delete cascades in application terms only — the centers, staff and
   * students stay in their tables but are unreachable through the education,
   * which keeps audit history intact.
   */
  async remove(id: string): Promise<void> {
    const education = await this.findOne(id);
    await this.education_repository.softRemove(education);
  }

  /**
   * Moves the organisation onto a tariff, or off one entirely with null.
   *
   * The running period is closed and a fresh one opened rather than edited in
   * place, so the answer to what they were paying in March never changes.
   */
  async assignTariff(id: string, tariff_id: string | null): Promise<EducationEntity> {
    await this.assertExists(id);

    if (tariff_id) {
      await this.openSubscription(id, tariff_id);
    } else {
      await this.closeCurrentSubscription(id, SubscriptionStatus.CANCELLED);
    }

    return this.findOne(id);
  }

  /**
   * The owner is attached to the education, not to a branch: the role itself
   * covers every branch the organisation has, now and in the future.
   */
  async createOwner(id: string, dto: CreateEducationOwnerDto): Promise<UserEntity> {
    await this.assertExists(id);

    return this.user_service.createForEducation(dto, id, UserRole.OWNER);
  }

  async findOwners(id: string): Promise<UserEntity[]> {
    await this.assertExists(id);

    const { data } = await this.user_service.findAll({
      education_id: id,
      role: UserRole.OWNER,
      limit: 200,
      offset: 0,
    });

    return data;
  }

  /**
   * Starts a new period on the given tariff, closing whatever was running.
   * The tariff terms are copied in: a later edit to the tariff must not
   * change what this period was sold for.
   */
  private async openSubscription(
    education_id: string,
    tariff_id: string,
  ): Promise<EducationSubscriptionEntity> {
    const tariff = await this.tariffs_service.findOne(tariff_id);

    if (!tariff.is_active) {
      throw new BadRequestException('Cannot assign an inactive tariff');
    }

    await this.closeCurrentSubscription(education_id, SubscriptionStatus.REPLACED);

    const starts_at = new Date();
    const ends_at = new Date(starts_at);
    ends_at.setDate(ends_at.getDate() + tariff.duration_days);

    return this.subscription_repository.save(
      this.subscription_repository.create({
        education_id,
        tariff_id: tariff.id,
        tariff_name: tariff.name,
        price: tariff.price,
        duration_days: tariff.duration_days,
        max_students: tariff.max_students,
        max_teachers: tariff.max_teachers,
        starts_at,
        ends_at,
        status: SubscriptionStatus.ACTIVE,
      }),
    );
  }

  /** Ends the running period now, recording why it stopped. */
  private async closeCurrentSubscription(
    education_id: string,
    reason: SubscriptionStatus.REPLACED | SubscriptionStatus.CANCELLED,
  ): Promise<void> {
    const current = await this.subscription_repository.findOne({
      where: { education_id, status: SubscriptionStatus.ACTIVE },
    });

    if (!current) {
      return;
    }

    current.status = reason;
    // Not left at its original value: the period really did stop here, and a
    // future ends_at would keep it looking valid in every report.
    current.ends_at = new Date();

    await this.subscription_repository.save(current);
  }

  /**
   * Fills in `current_subscription` for a page of rows in one query rather
   * than one per education.
   */
  private async attachCurrentSubscriptions(educations: EducationEntity[]): Promise<void> {
    if (!educations.length) {
      return;
    }

    const subscriptions = await this.subscription_repository.find({
      where: {
        education_id: In(educations.map((education) => education.id)),
        status: SubscriptionStatus.ACTIVE,
      },
    });

    const by_education = new Map(
      subscriptions.map((subscription) => [subscription.education_id, subscription]),
    );

    for (const education of educations) {
      education.current_subscription = by_education.get(education.id) ?? null;
    }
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
