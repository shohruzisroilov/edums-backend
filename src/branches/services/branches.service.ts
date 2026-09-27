import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { isForeignKeyViolation } from '../../common/utils/db_errors';
import { CreateBranchDto, UpdateBranchDto } from '../dtos/branch.dto';
import { BranchEntity, DEFAULT_BRANCH_NAME } from '../entities/branch.entity';
import { RoomEntity } from '../../rooms/entities/room.entity';

@Injectable()
export class BranchesService {
  constructor(
    @InjectRepository(BranchEntity)
    private readonly branch_repository: Repository<BranchEntity>,
  ) {}

  /** Active ones first, then in the order the education opened them. */
  findAll(education_id: string): Promise<BranchEntity[]> {
    return this.branch_repository.find({
      where: { education_id },
      order: { is_active: 'DESC', created_at: 'ASC' },
    });
  }

  /** Another education's branch is a 404: confirming it exists would leak it. */
  async findOne(id: string, education_id: string): Promise<BranchEntity> {
    const branch = await this.branch_repository.findOne({ where: { id, education_id } });

    if (!branch) {
      throw new NotFoundException(`Branch with id ${id} not found`);
    }

    return branch;
  }

  /**
   * For modules that attach something new to a branch: it must be one of the
   * education's and still active. 400 rather than 404 — the branch is a field
   * of the request, not the resource being addressed.
   */
  async findUsable(id: string, education_id: string): Promise<BranchEntity> {
    const branch = await this.branch_repository.findOne({ where: { id, education_id } });

    if (!branch || !branch.is_active) {
      throw new BadRequestException('Filial topilmadi yoki nofaol');
    }

    return branch;
  }

  async create(dto: CreateBranchDto, education_id: string): Promise<BranchEntity> {
    await this.assertNameIsFree(dto.name, education_id);

    return this.branch_repository.save(
      this.branch_repository.create({
        education_id,
        name: dto.name,
        address: dto.address ?? null,
        phone_number: dto.phone_number ?? null,
        is_active: dto.is_active ?? true,
      }),
    );
  }

  async update(id: string, dto: UpdateBranchDto, education_id: string): Promise<BranchEntity> {
    const branch = await this.findOne(id, education_id);

    if (dto.name !== undefined && dto.name.toLowerCase() !== branch.name.toLowerCase()) {
      await this.assertNameIsFree(dto.name, education_id, id);
    }

    if (dto.name !== undefined) branch.name = dto.name;
    if (dto.address !== undefined) branch.address = dto.address;
    if (dto.phone_number !== undefined) branch.phone_number = dto.phone_number;
    if (dto.is_active !== undefined) branch.is_active = dto.is_active;

    return this.branch_repository.save(branch);
  }

  /**
   * The last branch stays: without one, nothing could be opened any more.
   * A branch that groups or students still point to is refused by its
   * foreign keys; it can be deactivated instead.
   */
  async remove(id: string, education_id: string): Promise<BranchEntity> {
    const branch = await this.findOne(id, education_id);

    if ((await this.branch_repository.count({ where: { education_id } })) <= 1) {
      throw new ConflictException('Markazda kamida bitta filial qolishi kerak');
    }

    try {
      await this.branch_repository.delete({ id: branch.id });
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        throw new ConflictException(
          'Filialga guruh, xona yoki oquvchilar biriktirilgan — uni ochirib bolmaydi, nofaol qiling',
        );
      }
      throw error;
    }

    return branch;
  }

  /**
   * Opens the education's first branch. Takes the caller's EntityManager so
   * it lands in the same transaction as the education itself.
   */
  async createDefault(manager: EntityManager, education_id: string): Promise<BranchEntity> {
    const repository = manager.getRepository(BranchEntity);

    const branch = await repository.save(
      repository.create({ education_id, name: DEFAULT_BRANCH_NAME }),
    );

    const roomRepository = manager.getRepository(RoomEntity);
    await roomRepository.save(
      roomRepository.create({
        education_id,
        branch_id: branch.id,
        name: '101-xona',
        capacity: 20,
        is_active: true,
      }),
    );

    return branch;
  }

  private async assertNameIsFree(
    name: string,
    education_id: string,
    exclude_id?: string,
  ): Promise<void> {
    const qb = this.branch_repository
      .createQueryBuilder('branch')
      .where('branch.education_id = :education_id', { education_id })
      .andWhere('LOWER(branch.name) = LOWER(:name)', { name });

    if (exclude_id) {
      qb.andWhere('branch.id != :exclude_id', { exclude_id });
    }

    if (await qb.getExists()) {
      throw new ConflictException('Bu nomdagi filial allaqachon mavjud');
    }
  }
}
