import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Not, Repository } from 'typeorm';
import { PaginatedResult, paginated } from '../../common/dtos/pagination.dto';
import { TariffEntity } from '../entities/tariff.entity';
import { CreateTariffDto } from '../dtos/create_tariff.dto';
import { ListTariffsDto } from '../dtos/list_tariffs.dto';
import { UpdateTariffDto } from '../dtos/update_tariff.dto';

@Injectable()
export class TariffsService {
  constructor(
    @InjectRepository(TariffEntity)
    private readonly tariff_repository: Repository<TariffEntity>,
  ) {}

  async findAll(query: ListTariffsDto): Promise<PaginatedResult<TariffEntity>> {
    const where: Record<string, unknown> = {};

    if (query.search) {
      where.name = ILike(`%${query.search}%`);
    }
    if (query.is_active !== undefined) {
      where.is_active = query.is_active;
    }

    const [data, count] = await this.tariff_repository.findAndCount({
      where,
      take: query.limit,
      skip: query.offset,
      order: { created_at: 'DESC' },
    });

    return paginated(data, count, query);
  }

  async findOne(id: string): Promise<TariffEntity> {
    const tariff = await this.tariff_repository.findOne({ where: { id } });

    if (!tariff) {
      throw new NotFoundException(`Tariff with id ${id} not found`);
    }

    return tariff;
  }

  async create(dto: CreateTariffDto): Promise<TariffEntity> {
    await this.assertNameIsFree(dto.name);

    return this.tariff_repository.save(this.tariff_repository.create(dto));
  }

  async update(id: string, dto: UpdateTariffDto): Promise<TariffEntity> {
    const tariff = await this.findOne(id);

    if (dto.name && dto.name !== tariff.name) {
      await this.assertNameIsFree(dto.name, id);
    }

    Object.assign(tariff, dto);

    return this.tariff_repository.save(tariff);
  }

  /**
   * Soft delete: education centers keep a foreign key to their tariff, so a
   * hard delete would either fail or orphan billing history.
   */
  async remove(id: string): Promise<void> {
    const tariff = await this.findOne(id);
    await this.tariff_repository.softRemove(tariff);
  }

  private async assertNameIsFree(name: string, exclude_id?: string): Promise<void> {
    const existing = await this.tariff_repository.findOne({
      where: exclude_id ? { name, id: Not(exclude_id) } : { name },
      withDeleted: true,
    });

    if (existing) {
      throw new ConflictException(`Tariff with name "${name}" already exists`);
    }
  }
}
