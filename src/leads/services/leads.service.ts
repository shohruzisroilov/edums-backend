import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository, SelectQueryBuilder } from 'typeorm';
import { AccessService } from '../../access/services/access.service';
import { BranchEntity } from '../../branches/entities/branch.entity';
import { PaginatedResult, paginated, resolveOrder } from '../../common/dtos/pagination.dto';
import { ActorAccess } from '../../common/types/auth.types';
import { CourseEntity } from '../../courses/entities/course.entity';
import { EnrollmentsService } from '../../students/services/enrollments.service';
import { StudentsService } from '../../students/services/students.service';
import {
  ConvertLeadDto,
  CreateLeadDto,
  LeadResponseDto,
  LeadStatsDto,
  ListLeadsDto,
  UpdateLeadDto,
} from '../dtos/lead.dto';
import { LeadEntity, LeadStatus } from '../entities/lead.entity';

@Injectable()
export class LeadsService {
  constructor(
    @InjectRepository(LeadEntity)
    private readonly lead_repository: Repository<LeadEntity>,
    private readonly students_service: StudentsService,
    private readonly enrollments_service: EnrollmentsService,
  ) {}

  async findAll(
    query: ListLeadsDto,
    education_id: string,
  ): Promise<PaginatedResult<LeadResponseDto>> {
    const qb = this.baseQuery(education_id);

    if (query.search) {
      qb.andWhere(
        new Brackets((w) =>
          w
            .where("lead.first_name || ' ' || COALESCE(lead.last_name, '') ILIKE :search")
            .orWhere('lead.phone_number ILIKE :search'),
        ),
        { search: `%${query.search}%` },
      );
    }
    if (query.status) qb.andWhere('lead.status = :status', { status: query.status });
    if (query.source) qb.andWhere('lead.source = :source', { source: query.source });
    if (query.branch_id) qb.andWhere('lead.branch_id = :branch_id', { branch_id: query.branch_id });
    if (query.course_id) qb.andWhere('lead.course_id = :course_id', { course_id: query.course_id });

    const order = resolveOrder(query, 'DESC');
    switch (query.sort_by) {
      case 'name':
      case 'first_name':
        qb.orderBy('lead.first_name', order).addOrderBy('lead.last_name', order);
        break;
      case 'status':
        qb.orderBy('lead.status', order).addOrderBy('lead.created_at', 'DESC');
        break;
      case 'created_at':
      default:
        qb.orderBy('lead.created_at', order);
        break;
    }

    const [leads, count] = await qb
      .take(query.limit)
      .skip(query.offset)
      .getManyAndCount();

    return paginated(leads.map(toResponse), count, query);
  }

  /** How many leads sit at each step of the funnel. */
  async getStats(education_id: string): Promise<LeadStatsDto> {
    const rows: Array<{ status: LeadStatus; count: string }> = await this.lead_repository
      .createQueryBuilder('lead')
      .select('lead.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('lead.education_id = :education_id', { education_id })
      .groupBy('lead.status')
      .getRawMany();

    const stats: LeadStatsDto = { new: 0, contacted: 0, trial: 0, won: 0, lost: 0 };
    for (const row of rows) {
      stats[row.status] = Number(row.count);
    }

    return stats;
  }

  async findOne(id: string, education_id: string): Promise<LeadResponseDto> {
    return toResponse(await this.findEntity(id, education_id));
  }

  async create(dto: CreateLeadDto, education_id: string): Promise<LeadResponseDto> {
    const lead = this.lead_repository.create({
      education_id,
      first_name: dto.first_name,
      last_name: dto.last_name ?? null,
      phone_number: dto.phone_number,
      source: dto.source,
      status: dto.status,
      branch_id: dto.branch_id ?? null,
      course_id: dto.course_id ?? null,
      next_call_date: dto.next_call_date ?? null,
      note: dto.note ?? null,
    });

    await this.assertReferences(lead);
    const saved = await this.lead_repository.save(lead);

    return this.findOne(saved.id, education_id);
  }

  async update(id: string, dto: UpdateLeadDto, education_id: string): Promise<LeadResponseDto> {
    const lead = await this.findEntity(id, education_id);

    if (lead.status === LeadStatus.WON && dto.status !== undefined) {
      throw new BadRequestException('Oquvchiga aylantirilgan lid holatini ozgartirib bolmaydi');
    }

    if (dto.first_name !== undefined) lead.first_name = dto.first_name;
    if (dto.last_name !== undefined) lead.last_name = dto.last_name;
    if (dto.phone_number !== undefined) lead.phone_number = dto.phone_number;
    if (dto.source !== undefined) lead.source = dto.source;
    if (dto.status !== undefined) lead.status = dto.status;
    if (dto.branch_id !== undefined) lead.branch_id = dto.branch_id;
    if (dto.course_id !== undefined) lead.course_id = dto.course_id;
    if (dto.next_call_date !== undefined) lead.next_call_date = dto.next_call_date;
    if (dto.note !== undefined) lead.note = dto.note;

    await this.assertReferences(lead);
    await this.lead_repository.update(lead.id, {
      first_name: lead.first_name,
      last_name: lead.last_name,
      phone_number: lead.phone_number,
      source: lead.source,
      status: lead.status,
      branch_id: lead.branch_id,
      course_id: lead.course_id,
      next_call_date: lead.next_call_date,
      note: lead.note,
    });

    return this.findOne(id, education_id);
  }

  async remove(id: string, education_id: string): Promise<LeadEntity> {
    const lead = await this.findEntity(id, education_id);
    await this.lead_repository.delete({ id: lead.id });

    return lead;
  }

  /**
   * Opens a student from the lead and, if asked, puts them in a group — all
   * or nothing, in one transaction. Putting someone in a group needs
   * students.update on top of what the endpoint already requires.
   */
  async convert(id: string, dto: ConvertLeadDto, access: ActorAccess): Promise<LeadResponseDto> {
    const lead = await this.findEntity(id, access.education_id);

    if (lead.status === LeadStatus.WON) {
      throw new ConflictException('Lid allaqachon oquvchiga aylantirilgan');
    }
    if (dto.group_id && !AccessService.covers(access, ['students.update'])) {
      throw new ForbiddenException('Guruhga qoshish uchun students.update ruxsati kerak');
    }

    await this.lead_repository.manager.transaction(async (manager) => {
      // Row lock: a double click must not open two students from one lead.
      const locked = await manager.findOne(LeadEntity, {
        where: { id: lead.id },
        lock: { mode: 'pessimistic_write' },
      });
      if (locked?.status === LeadStatus.WON) {
        throw new ConflictException('Lid allaqachon oquvchiga aylantirilgan');
      }

      const student = await this.students_service.create(
        {
          branch_id: dto.branch_id,
          first_name: dto.first_name ?? lead.first_name,
          last_name: dto.last_name,
          phone_number: dto.phone_number ?? lead.phone_number,
          parent_name: dto.parent_name ?? null,
          parent_phone: dto.parent_phone ?? null,
          note: lead.note,
        },
        access,
        manager,
      );

      if (dto.group_id) {
        await this.enrollments_service.enroll(
          dto.group_id,
          {
            student_id: student.id,
            monthly_price: dto.monthly_price,
            first_month_price: dto.first_month_price,
          },
          access,
          manager,
        );
      }

      await manager.update(LeadEntity, lead.id, {
        status: LeadStatus.WON,
        student_id: student.id,
      });
    });

    return this.findOne(id, access.education_id);
  }

  private async findEntity(id: string, education_id: string): Promise<LeadEntity> {
    const lead = await this.baseQuery(education_id).andWhere('lead.id = :id', { id }).getOne();

    if (!lead) {
      throw new NotFoundException(`Lead with id ${id} not found`);
    }

    return lead;
  }

  /** Branch and course must be the education's own; unlike elsewhere, inactive ones are fine. */
  private async assertReferences(lead: LeadEntity): Promise<void> {
    const manager = this.lead_repository.manager;
    const params = { education_id: lead.education_id };

    if (
      lead.branch_id &&
      !(await manager.exists(BranchEntity, { where: { id: lead.branch_id, ...params } }))
    ) {
      throw new BadRequestException('Filial topilmadi');
    }
    if (
      lead.course_id &&
      !(await manager.exists(CourseEntity, { where: { id: lead.course_id, ...params } }))
    ) {
      throw new BadRequestException('Kurs topilmadi');
    }
  }

  private baseQuery(education_id: string): SelectQueryBuilder<LeadEntity> {
    return this.lead_repository
      .createQueryBuilder('lead')
      .leftJoinAndSelect('lead.branch', 'branch')
      .leftJoinAndSelect('lead.course', 'course')
      .leftJoinAndSelect('lead.student', 'student')
      .where('lead.education_id = :education_id', { education_id });
  }
}

function toResponse(lead: LeadEntity): LeadResponseDto {
  return {
    id: lead.id,
    first_name: lead.first_name,
    last_name: lead.last_name,
    phone_number: lead.phone_number,
    source: lead.source,
    status: lead.status,
    branch: lead.branch ? { id: lead.branch.id, name: lead.branch.name } : null,
    course: lead.course ? { id: lead.course.id, name: lead.course.name } : null,
    next_call_date: lead.next_call_date,
    note: lead.note,
    student: lead.student
      ? {
          id: lead.student.id,
          first_name: lead.student.first_name,
          last_name: lead.student.last_name,
        }
      : null,
    created_at: lead.created_at,
    updated_at: lead.updated_at,
  };
}
