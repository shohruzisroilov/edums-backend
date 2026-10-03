import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { ActorAccess } from '../../common/types/auth.types';
import { businessDate, businessMonth, monthEnd, monthStart } from '../../common/utils/dates';
import { ExpenseCategory, ExpenseEntity } from '../../expenses/entities/expense.entity';
import { UsersService } from '../../users/services/users.service';
import {
  CreateSalaryPayoutDto,
  ListSalaryPayoutsDto,
  SalaryPayoutResponseDto,
  SalarySheetDto,
  SalarySheetRowDto,
  SetSalaryRateDto,
} from '../dtos/salary.dto';
import { SalaryPayoutEntity } from '../entities/salary_payout.entity';
import { SalaryRateEntity, SalaryRateType } from '../entities/salary_rate.entity';

interface SheetRow {
  id: string;
  first_name: string;
  last_name: string;
  type: SalaryRateType | null;
  value: string | null;
  groups_count: string;
  students_count: string;
  revenue: string;
  paid: string;
}

/** What a rate earns in a month, from what the month's figures were. */
function accrue(
  type: SalaryRateType | null,
  value: number,
  figures: { revenue: number; students_count: number },
): number {
  switch (type) {
    case SalaryRateType.FIXED:
      return value;
    case SalaryRateType.PERCENT:
      return Math.round((figures.revenue * value) / 100);
    case SalaryRateType.PER_STUDENT:
      return figures.students_count * value;
    default:
      return 0;
  }
}

@Injectable()
export class SalariesService {
  constructor(
    @InjectDataSource() private readonly data_source: DataSource,
    @InjectRepository(SalaryRateEntity)
    private readonly rate_repository: Repository<SalaryRateEntity>,
    @InjectRepository(SalaryPayoutEntity)
    private readonly payout_repository: Repository<SalaryPayoutEntity>,
    private readonly users_service: UsersService,
  ) {}

  /**
   * The month's sheet: everyone with a rate, teaching an active group, or
   * paid for the month. Figures come from the groups they teach now — a
   * group handed to another teacher counts for the new one.
   */
  async getSheet(month: string = businessMonth(), education_id: string): Promise<SalarySheetDto> {
    const rows: SheetRow[] = await this.data_source.query(
      `WITH staff AS (
         SELECT u.id, u.first_name, u.last_name FROM users u
         WHERE u.education_id = $1 AND u.deleted_at IS NULL AND (
           EXISTS (SELECT 1 FROM salary_rates r WHERE r.user_id = u.id)
           OR EXISTS (SELECT 1 FROM groups g WHERE g.teacher_id = u.id AND g.status = 'active')
           OR EXISTS (SELECT 1 FROM salary_payouts p WHERE p.user_id = u.id AND p.month = $2)
         )
       ),
       groups_by AS (
         SELECT teacher_id, COUNT(*) AS count FROM groups
         WHERE education_id = $1 AND status = 'active' AND teacher_id IS NOT NULL
         GROUP BY teacher_id
       ),
       students_by AS (
         SELECT g.teacher_id, COUNT(DISTINCT gs.student_id) AS count
         FROM group_students gs JOIN groups g ON g.id = gs.group_id
         WHERE g.education_id = $1 AND g.teacher_id IS NOT NULL
           AND gs.joined_at <= $4 AND (gs.left_at IS NULL OR gs.left_at >= $3)
         GROUP BY g.teacher_id
       ),
       revenue_by AS (
         SELECT g.teacher_id, SUM(sp.amount) AS amount
         FROM student_payments sp JOIN groups g ON g.id = sp.group_id
         WHERE sp.education_id = $1 AND g.teacher_id IS NOT NULL
           AND sp.paid_at BETWEEN $3 AND $4 AND sp.deleted_at IS NULL
         GROUP BY g.teacher_id
       ),
       paid_by AS (
         SELECT user_id, SUM(amount) AS amount FROM salary_payouts
         WHERE education_id = $1 AND month = $2
         GROUP BY user_id
       )
       SELECT s.id, s.first_name, s.last_name, r.type, r.value,
         COALESCE(gb.count, 0) AS groups_count,
         COALESCE(sb.count, 0) AS students_count,
         COALESCE(rb.amount, 0) AS revenue,
         COALESCE(pb.amount, 0) AS paid
       FROM staff s
       LEFT JOIN salary_rates r ON r.user_id = s.id
       LEFT JOIN groups_by gb ON gb.teacher_id = s.id
       LEFT JOIN students_by sb ON sb.teacher_id = s.id
       LEFT JOIN revenue_by rb ON rb.teacher_id = s.id
       LEFT JOIN paid_by pb ON pb.user_id = s.id
       ORDER BY s.last_name, s.first_name`,
      [education_id, month, monthStart(month), monthEnd(month)],
    );

    const sheet: SalarySheetRowDto[] = rows.map((row) => {
      const figures = {
        revenue: Number(row.revenue),
        students_count: Number(row.students_count),
      };
      const accrued = accrue(row.type, Number(row.value ?? 0), figures);
      const paid = Number(row.paid);

      return {
        user: { id: row.id, first_name: row.first_name, last_name: row.last_name },
        rate: row.type ? { type: row.type, value: Number(row.value) } : null,
        groups_count: Number(row.groups_count),
        students_count: figures.students_count,
        revenue: figures.revenue,
        accrued,
        paid,
        balance: accrued - paid,
      };
    });

    const total = (key: 'accrued' | 'paid' | 'balance') =>
      sheet.reduce((sum, row) => sum + row[key], 0);

    return {
      month,
      rows: sheet,
      totals: { accrued: total('accrued'), paid: total('paid'), balance: total('balance') },
    };
  }

  async setRate(
    user_id: string,
    dto: SetSalaryRateDto,
    education_id: string,
  ): Promise<SalaryRateEntity> {
    await this.users_service.findActiveMember(user_id, education_id);

    if (dto.type === SalaryRateType.PERCENT && dto.value > 100) {
      throw new BadRequestException('Foiz 100 dan oshmasligi kerak');
    }

    await this.rate_repository.upsert({ user_id, education_id, type: dto.type, value: dto.value }, [
      'user_id',
    ]);

    return this.rate_repository.findOneOrFail({ where: { user_id } });
  }

  async removeRate(user_id: string, education_id: string): Promise<void> {
    const { affected } = await this.rate_repository.delete({ user_id, education_id });

    if (!affected) {
      throw new NotFoundException('Bu xodimga oylik stavkasi qoyilmagan');
    }
  }

  async findPayouts(
    query: ListSalaryPayoutsDto,
    education_id: string,
  ): Promise<SalaryPayoutResponseDto[]> {
    const payouts = await this.payout_repository.find({
      where: {
        education_id,
        month: query.month ?? businessMonth(),
        ...(query.user_id ? { user_id: query.user_id } : {}),
      },
      relations: { user: true, created_by: true },
      order: { paid_at: 'DESC', created_at: 'DESC' },
      withDeleted: true,
    });

    return payouts.map(toResponse);
  }

  /** The payout and its salary expense, in one transaction. */
  async pay(dto: CreateSalaryPayoutDto, access: ActorAccess): Promise<SalaryPayoutResponseDto> {
    const user = await this.users_service.findActiveMember(dto.user_id, access.education_id);
    const paid_at = dto.paid_at ?? businessDate();

    const payout_id = await this.data_source.transaction(async (manager) => {
      const payout = await manager.save(
        manager.create(SalaryPayoutEntity, {
          education_id: access.education_id,
          user_id: dto.user_id,
          month: dto.month,
          amount: dto.amount,
          paid_at,
          note: dto.note ?? null,
          created_by_id: access.user_id,
        }),
      );

      await manager.insert(ExpenseEntity, {
        education_id: access.education_id,
        category: ExpenseCategory.SALARY,
        amount: dto.amount,
        spent_at: paid_at,
        note: `${user.last_name} ${user.first_name} — ${dto.month}`,
        salary_payout_id: payout.id,
        created_by_id: access.user_id,
      });

      return payout.id;
    });

    return toResponse(
      await this.payout_repository.findOneOrFail({
        where: { id: payout_id },
        relations: { user: true, created_by: true },
      }),
    );
  }

  /** Cancels a payout together with the expense it wrote. */
  async cancelPayout(id: string, education_id: string): Promise<SalaryPayoutEntity> {
    const payout = await this.payout_repository.findOne({
      where: { id, education_id },
      relations: { user: true },
      withDeleted: true,
    });

    if (!payout) {
      throw new NotFoundException(`Salary payout with id ${id} not found`);
    }

    await this.data_source.transaction(async (manager) => {
      await manager.delete(ExpenseEntity, { salary_payout_id: payout.id });
      await manager.delete(SalaryPayoutEntity, { id: payout.id });
    });

    return payout;
  }
}

function toResponse(payout: SalaryPayoutEntity): SalaryPayoutResponseDto {
  return {
    id: payout.id,
    user: {
      id: payout.user.id,
      first_name: payout.user.first_name,
      last_name: payout.user.last_name,
    },
    month: payout.month,
    amount: payout.amount,
    paid_at: payout.paid_at,
    note: payout.note,
    created_by: payout.created_by
      ? {
          id: payout.created_by.id,
          first_name: payout.created_by.first_name,
          last_name: payout.created_by.last_name,
        }
      : null,
    created_at: payout.created_at,
  };
}
