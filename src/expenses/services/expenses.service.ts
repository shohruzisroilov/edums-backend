import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BranchEntity } from '../../branches/entities/branch.entity';
import { PaginatedResult, paginated, resolveOrder } from '../../common/dtos/pagination.dto';
import { ActorAccess } from '../../common/types/auth.types';
import { businessDate } from '../../common/utils/dates';
import { CreateExpenseDto, ExpenseResponseDto, ListExpensesDto } from '../dtos/expense.dto';
import { ExpenseEntity } from '../entities/expense.entity';

@Injectable()
export class ExpensesService {
  constructor(
    @InjectRepository(ExpenseEntity)
    private readonly expense_repository: Repository<ExpenseEntity>,
  ) {}

  /** Newest first; `sum` is over every match, not only this page. */
  async findAll(
    query: ListExpensesDto,
    education_id: string,
  ): Promise<PaginatedResult<ExpenseResponseDto> & { sum: number }> {
    const qb = this.expense_repository
      .createQueryBuilder('expense')
      .leftJoinAndSelect('expense.branch', 'branch')
      .leftJoinAndSelect('expense.created_by', 'created_by')
      .where('expense.education_id = :education_id', { education_id });

    if (query.category) {
      qb.andWhere('expense.category = :category', { category: query.category });
    }
    if (query.branch_id) {
      qb.andWhere('expense.branch_id = :branch_id', { branch_id: query.branch_id });
    }
    if (query.from) qb.andWhere('expense.spent_at >= :from', { from: query.from });
    if (query.to) qb.andWhere('expense.spent_at <= :to', { to: query.to });

    const sum_row = await qb
      .clone()
      .select('COALESCE(SUM(expense.amount), 0)', 'sum')
      .getRawOne<{ sum: string }>();

    const order = resolveOrder(query, 'DESC');
    switch (query.sort_by) {
      case 'amount':
        qb.orderBy('expense.amount', order).addOrderBy('expense.spent_at', 'DESC');
        break;
      case 'title':
        qb.orderBy('expense.title', order).addOrderBy('expense.spent_at', 'DESC');
        break;
      case 'category':
        qb.orderBy('expense.category', order).addOrderBy('expense.spent_at', 'DESC');
        break;
      case 'created_at':
        qb.orderBy('expense.created_at', order);
        break;
      case 'spent_at':
      case 'date':
      default:
        qb.orderBy('expense.spent_at', order).addOrderBy('expense.created_at', order);
        break;
    }

    const [expenses, count] = await qb
      .take(query.limit)
      .skip(query.offset)
      .getManyAndCount();

    return { ...paginated(expenses.map(toResponse), count, query), sum: Number(sum_row.sum) };
  }

  async create(dto: CreateExpenseDto, access: ActorAccess): Promise<ExpenseResponseDto> {
    if (
      dto.branch_id &&
      !(await this.expense_repository.manager.exists(BranchEntity, {
        where: { id: dto.branch_id, education_id: access.education_id },
      }))
    ) {
      throw new BadRequestException('Filial topilmadi');
    }

    const saved = await this.expense_repository.save(
      this.expense_repository.create({
        education_id: access.education_id,
        category: dto.category,
        amount: dto.amount,
        spent_at: dto.spent_at ?? businessDate(),
        branch_id: dto.branch_id ?? null,
        note: dto.note ?? null,
        created_by_id: access.user_id,
      }),
    );

    return this.findOne(saved.id, access.education_id);
  }

  async findOne(id: string, education_id: string): Promise<ExpenseResponseDto> {
    return toResponse(await this.findEntity(id, education_id));
  }

  /** A salary expense belongs to its payout: cancel the payout instead. */
  async remove(id: string, education_id: string): Promise<ExpenseEntity> {
    const expense = await this.findEntity(id, education_id);

    if (expense.salary_payout_id) {
      throw new BadRequestException(
        'Bu oylik tolovining xarajati — uni oyliklar sahifasida bekor qiling',
      );
    }

    await this.expense_repository.delete({ id: expense.id });

    return expense;
  }

  private async findEntity(id: string, education_id: string): Promise<ExpenseEntity> {
    const expense = await this.expense_repository.findOne({
      where: { id, education_id },
      relations: { branch: true, created_by: true },
    });

    if (!expense) {
      throw new NotFoundException(`Expense with id ${id} not found`);
    }

    return expense;
  }
}

function toResponse(expense: ExpenseEntity): ExpenseResponseDto {
  return {
    id: expense.id,
    category: expense.category,
    amount: expense.amount,
    spent_at: expense.spent_at,
    branch: expense.branch ? { id: expense.branch.id, name: expense.branch.name } : null,
    note: expense.note,
    is_salary_payout: expense.salary_payout_id !== null,
    created_by: expense.created_by
      ? {
          id: expense.created_by.id,
          first_name: expense.created_by.first_name,
          last_name: expense.created_by.last_name,
        }
      : null,
    created_at: expense.created_at,
  };
}
