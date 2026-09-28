import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, Not, Repository } from 'typeorm';
import { TariffEntity } from '../entities/tariff.entity';
import { CreateTariffDto, UpdateTariffDto } from '../dtos/tariff.dto';
import { SubscriptionEntity } from '../../subscriptions/entities/subscription.entity';

@Injectable()
export class TariffsService implements OnApplicationBootstrap {
  constructor(
    @InjectRepository(TariffEntity)
    private readonly tariff_repository: Repository<TariffEntity>,
    @InjectRepository(SubscriptionEntity)
    private readonly subscription_repository: Repository<SubscriptionEntity>,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const count = await this.tariff_repository.count();
    if (count === 0) {
      await this.tariff_repository.save([
        this.tariff_repository.create({
          name: "Boshlang'ich",
          description: "Kichik o'quv markazlari uchun: 100 tagacha o'quvchi",
          price: 190000,
          duration_days: 30,
          max_students: 100,
          is_active: true,
          sort_order: 1,
        }),
        this.tariff_repository.create({
          name: 'Standart',
          description: "O'rta hajmdagi o'quv markazlari uchun: 300 tagacha o'quvchi",
          price: 390000,
          duration_days: 30,
          max_students: 300,
          is_active: true,
          sort_order: 2,
        }),
        this.tariff_repository.create({
          name: 'Pro',
          description: "Yirik va ko'p filialli markazlar uchun: cheksiz o'quvchilar va filiallar",
          price: 690000,
          duration_days: 30,
          max_students: null,
          is_active: true,
          sort_order: 3,
        }),
      ]);
    }
  }

  /** Everything, for the super admin. */
  findAll(): Promise<TariffEntity[]> {
    return this.tariff_repository.find({ order: { sort_order: 'ASC', price: 'ASC' } });
  }

  /** What a customer may pick: the landing page and the billing page. */
  findActive(): Promise<TariffEntity[]> {
    return this.tariff_repository.find({
      where: { is_active: true },
      order: { sort_order: 'ASC', price: 'ASC' },
    });
  }

  async findOne(id: string): Promise<TariffEntity> {
    const tariff = await this.tariff_repository.findOne({ where: { id } });

    if (!tariff) {
      throw new NotFoundException(`Tariff with id ${id} not found`);
    }

    return tariff;
  }

  /** A tariff a customer may buy right now. */
  async findPurchasable(id: string): Promise<TariffEntity> {
    const tariff = await this.tariff_repository.findOne({ where: { id } });

    if (!tariff || !tariff.is_active) {
      throw new BadRequestException('Bu tarif hozir sotilmaydi');
    }

    return tariff;
  }

  async create(dto: CreateTariffDto): Promise<TariffEntity> {
    await this.assertNameIsFree(dto.name);

    return this.tariff_repository.save(
      this.tariff_repository.create({
        ...dto,
        description: dto.description ?? null,
        max_students: dto.max_students ?? dto.max_users ?? null,
      }),
    );
  }

  async update(id: string, dto: UpdateTariffDto): Promise<TariffEntity> {
    const tariff = await this.findOne(id);

    if (dto.name && dto.name !== tariff.name) {
      await this.assertNameIsFree(dto.name, id);
    }

    const newMaxStudents =
      dto.max_students !== undefined
        ? dto.max_students
        : dto.max_users !== undefined
          ? dto.max_users
          : undefined;

    Object.assign(tariff, {
      ...dto,
      ...(newMaxStudents !== undefined ? { max_students: newMaxStudents } : {}),
    });

    const saved = await this.tariff_repository.save(tariff);

    // Sync max_students to all active subscriptions tied to this tariff
    // so the new limit applies immediately, not only to future purchases.
    if (newMaxStudents !== undefined) {
      await this.subscription_repository.update(
        { tariff_id: id, ends_at: MoreThan(new Date()) },
        {
          max_students: newMaxStudents ?? null,
          tariff_name: saved.name,
        },
      );
    }

    return saved;
  }

  /**
   * Hard delete is safe: subscriptions and payment requests keep their own
   * copy of the terms and only lose the link (ON DELETE SET NULL).
   */
  async remove(id: string): Promise<void> {
    const tariff = await this.findOne(id);
    await this.tariff_repository.remove(tariff);
  }

  private async assertNameIsFree(name: string, exclude_id?: string): Promise<void> {
    const exists = await this.tariff_repository.exists({
      where: exclude_id ? { name, id: Not(exclude_id) } : { name },
    });

    if (exists) {
      throw new ConflictException('Bu nomdagi tarif allaqachon mavjud');
    }
  }
}
