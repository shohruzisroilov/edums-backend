import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { TariffEntity } from '../entities/tariff.entity';
import { CreateTariffDto, UpdateTariffDto } from '../dtos/tariff.dto';
import { yearlyPrice } from '../utils/yearly';

@Injectable()
export class TariffsService implements OnApplicationBootstrap {
  constructor(
    @InjectRepository(TariffEntity)
    private readonly tariff_repository: Repository<TariffEntity>,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const count = await this.tariff_repository.count();
    if (count === 0) {
      await this.tariff_repository.save([
        this.tariff_repository.create({
          name: "Boshlang'ich",
          description: "Kichik o'quv markazlari uchun: 100 tagacha o'quvchi",
          price: 290000,
          duration_days: 30,
          max_students: 100,
          yearly_discount_percent: 15,
          is_active: true,
          sort_order: 1,
        }),
        this.tariff_repository.create({
          name: 'Standart',
          description: "O'rta hajmdagi o'quv markazlari uchun: 300 tagacha o'quvchi",
          price: 590000,
          duration_days: 30,
          max_students: 300,
          yearly_discount_percent: 15,
          is_active: true,
          sort_order: 2,
        }),
        this.tariff_repository.create({
          name: 'Pro',
          description: "Yirik va ko'p filialli markazlar uchun: 5000 tagacha o'quvchi",
          price: 990000,
          duration_days: 30,
          max_students: 5000,
          yearly_discount_percent: 15,
          is_active: true,
          sort_order: 3,
        }),
        this.tariff_repository.create({
          name: 'Korporativ',
          description:
            "5000+ o'quvchisi bor yirik tarmoqli markazlar uchun: cheksiz o'quvchilar va barcha modullar",
          price: 1890000,
          duration_days: 30,
          max_students: null,
          yearly_discount_percent: 15,
          is_active: true,
          sort_order: 4,
        }),
      ]);
    } else {
      const corporate = await this.tariff_repository.findOne({ where: { name: 'Korporativ' } });
      if (!corporate) {
        await this.tariff_repository.save(
          this.tariff_repository.create({
            name: 'Korporativ',
            description:
              "5000+ o'quvchisi bor yirik tarmoqli markazlar uchun: cheksiz o'quvchilar va barcha modullar",
            price: 1890000,
            duration_days: 30,
            max_students: null,
            yearly_discount_percent: 15,
            is_active: true,
            sort_order: 4,
          }),
        );
      }
    }
  }

  /** Everything, for the super admin. */
  async findAll(): Promise<TariffEntity[]> {
    const tariffs = await this.tariff_repository.find({
      order: { sort_order: 'ASC', price: 'ASC' },
    });

    return tariffs.map(withYearlyPrice);
  }

  /** What a customer may pick: the landing page and the billing page. */
  async findActive(): Promise<TariffEntity[]> {
    const tariffs = await this.tariff_repository.find({
      where: { is_active: true },
      order: { sort_order: 'ASC', price: 'ASC' },
    });

    return tariffs.map(withYearlyPrice);
  }

  async findOne(id: string): Promise<TariffEntity> {
    const tariff = await this.tariff_repository.findOne({ where: { id } });

    if (!tariff) {
      throw new NotFoundException(`Tariff with id ${id} not found`);
    }

    return withYearlyPrice(tariff);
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

    const saved = await this.tariff_repository.save(
      this.tariff_repository.create({
        ...dto,
        description: dto.description ?? null,
        max_students: dto.max_students ?? dto.max_users ?? null,
        yearly_discount_percent: dto.yearly_discount_percent ?? null,
      }),
    );

    return withYearlyPrice(saved);
  }

  async update(id: string, dto: UpdateTariffDto): Promise<TariffEntity> {
    const tariff = await this.findOne(id);

    if (dto.name && dto.name !== tariff.name) {
      await this.assertNameIsFree(dto.name, id);
    }

    Object.assign(tariff, {
      ...dto,
      ...(dto.max_students !== undefined
        ? { max_students: dto.max_students }
        : dto.max_users !== undefined
          ? { max_students: dto.max_users }
          : {}),
    });

    return withYearlyPrice(await this.tariff_repository.save(tariff));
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

/** The tariff as the API shows it: with what a year costs. */
function withYearlyPrice(tariff: TariffEntity): TariffEntity {
  tariff.yearly_price = yearlyPrice(tariff);

  return tariff;
}
