import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BranchesService } from '../../branches/services/branches.service';
import { isForeignKeyViolation } from '../../common/utils/db_errors';
import { CreateRoomDto, ListRoomsDto, UpdateRoomDto } from '../dtos/room.dto';
import { RoomEntity } from '../entities/room.entity';

@Injectable()
export class RoomsService {
  constructor(
    @InjectRepository(RoomEntity)
    private readonly room_repository: Repository<RoomEntity>,
    private readonly branches_service: BranchesService,
  ) {}

  async findAll(query: ListRoomsDto, education_id: string): Promise<RoomEntity[]> {
    await this.ensureDefaultRooms(education_id);
    return this.room_repository.find({
      where: query.branch_id ? { education_id, branch_id: query.branch_id } : { education_id },
      order: { is_active: 'DESC', name: 'ASC' },
    });
  }

  async ensureDefaultRooms(education_id: string): Promise<void> {
    const count = await this.room_repository.count({ where: { education_id } });
    if (count === 0) {
      const branches = await this.branches_service.findAll(education_id);
      if (branches.length > 0) {
        await this.room_repository.save([
          this.room_repository.create({
            education_id,
            branch_id: branches[0].id,
            name: '1-xona',
            capacity: 15,
            is_active: true,
          }),
          this.room_repository.create({
            education_id,
            branch_id: branches[0].id,
            name: '2-xona',
            capacity: 20,
            is_active: true,
          }),
        ]);
      }
    }
  }

  async findOne(id: string, education_id: string): Promise<RoomEntity> {
    const room = await this.room_repository.findOne({ where: { id, education_id } });

    if (!room) {
      throw new NotFoundException(`Room with id ${id} not found`);
    }

    return room;
  }

  /** A room a group of `branch_id` may be put into. */
  async findUsable(id: string, branch_id: string, education_id: string): Promise<RoomEntity> {
    const room = await this.room_repository.findOne({ where: { id, education_id } });

    if (!room || !room.is_active) {
      throw new BadRequestException('Xona topilmadi yoki nofaol');
    }
    if (room.branch_id !== branch_id) {
      throw new BadRequestException('Xona guruh filialida emas');
    }

    return room;
  }

  async create(dto: CreateRoomDto, education_id: string): Promise<RoomEntity> {
    await this.branches_service.findUsable(dto.branch_id, education_id);
    await this.assertNameIsFree(dto.name, dto.branch_id);

    return this.room_repository.save(
      this.room_repository.create({
        education_id,
        branch_id: dto.branch_id,
        name: dto.name,
        capacity: dto.capacity ?? null,
        is_active: dto.is_active ?? true,
      }),
    );
  }

  async update(id: string, dto: UpdateRoomDto, education_id: string): Promise<RoomEntity> {
    const room = await this.findOne(id, education_id);

    if (dto.name !== undefined && dto.name.toLowerCase() !== room.name.toLowerCase()) {
      await this.assertNameIsFree(dto.name, room.branch_id, id);
    }

    if (dto.name !== undefined) room.name = dto.name;
    if (dto.capacity !== undefined) room.capacity = dto.capacity;
    if (dto.is_active !== undefined) room.is_active = dto.is_active;

    return this.room_repository.save(room);
  }

  /** A room groups are scheduled in is refused by their foreign key. */
  async remove(id: string, education_id: string): Promise<RoomEntity> {
    const room = await this.findOne(id, education_id);

    try {
      await this.room_repository.delete({ id: room.id });
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        throw new ConflictException('Xonada guruhlar bor — uni ochirib bolmaydi, nofaol qiling');
      }
      throw error;
    }

    return room;
  }

  private async assertNameIsFree(
    name: string,
    branch_id: string,
    exclude_id?: string,
  ): Promise<void> {
    const qb = this.room_repository
      .createQueryBuilder('room')
      .where('room.branch_id = :branch_id', { branch_id })
      .andWhere('LOWER(room.name) = LOWER(:name)', { name });

    if (exclude_id) {
      qb.andWhere('room.id != :exclude_id', { exclude_id });
    }

    if (await qb.getExists()) {
      throw new ConflictException('Bu filialda shu nomdagi xona bor');
    }
  }
}
