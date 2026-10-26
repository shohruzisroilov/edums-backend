import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { PaginatedResult } from '../../common/dtos/pagination.dto';
import { businessDate } from '../../common/utils/dates';
import { DebtorDto, ListDebtorsDto, StudentBalanceDto } from '../dtos/payment.dto';

/**
 * Balances per student and group, as `WITH balances AS (...)` over two
 * parameters: $1 = education id, $2 = today (YYYY-MM-DD).
 *
 * A stay is charged its monthly price for every calendar month it touches,
 * from the month of joined_at to the month of left_at — or of today, while
 * it is open. A stay starting in the future is charged nothing yet.
 * Payments count towards the (student, group) pair, whichever stay they
 * were made during.
 */
function getBalancesCte(studentFilterParamIndex?: number, isArray = true): string {
  const filterOp = isArray ? `ANY($${studentFilterParamIndex})` : `$${studentFilterParamIndex}`;
  const gsStudentFilter = studentFilterParamIndex ? `AND gs.student_id = ${filterOp}` : '';
  const spStudentFilter = studentFilterParamIndex ? `AND sp.student_id = ${filterOp}` : '';

  return `
  WITH charges AS (
    SELECT gs.student_id, gs.group_id,
      SUM(
        CASE
          WHEN GREATEST(0,
            (DATE_PART('year', LEAST(COALESCE(gs.left_at, CAST($2 AS date)), CAST($2 AS date))) * 12
              + DATE_PART('month', LEAST(COALESCE(gs.left_at, CAST($2 AS date)), CAST($2 AS date))))
            - (DATE_PART('year', gs.joined_at) * 12 + DATE_PART('month', gs.joined_at)) + 1
          ) = 0 THEN 0
          WHEN gs.first_month_price IS NOT NULL THEN
            gs.first_month_price + (
              GREATEST(0,
                (DATE_PART('year', LEAST(COALESCE(gs.left_at, CAST($2 AS date)), CAST($2 AS date))) * 12
                  + DATE_PART('month', LEAST(COALESCE(gs.left_at, CAST($2 AS date)), CAST($2 AS date))))
                - (DATE_PART('year', gs.joined_at) * 12 + DATE_PART('month', gs.joined_at)) + 1
              ) - 1
            ) * gs.monthly_price
          ELSE
            gs.monthly_price * GREATEST(0,
              (DATE_PART('year', LEAST(COALESCE(gs.left_at, CAST($2 AS date)), CAST($2 AS date))) * 12
                + DATE_PART('month', LEAST(COALESCE(gs.left_at, CAST($2 AS date)), CAST($2 AS date))))
              - (DATE_PART('year', gs.joined_at) * 12 + DATE_PART('month', gs.joined_at)) + 1
            )
        END
      ) AS charged,
      MAX(CASE WHEN gs.left_at IS NULL THEN gs.monthly_price END) AS monthly_price
    FROM group_students gs
    WHERE gs.education_id = $1 ${gsStudentFilter}
    GROUP BY gs.student_id, gs.group_id
  ),
  paid AS (
    SELECT sp.student_id, sp.group_id, SUM(sp.amount) AS paid
    FROM student_payments sp
    WHERE sp.education_id = $1 AND sp.deleted_at IS NULL ${spStudentFilter}
    GROUP BY sp.student_id, sp.group_id
  ),
  balances AS (
    SELECT
      COALESCE(c.student_id, p.student_id) AS student_id,
      COALESCE(c.group_id, p.group_id) AS group_id,
      COALESCE(c.charged, 0) AS charged,
      c.monthly_price,
      COALESCE(p.paid, 0) AS paid
    FROM charges c
    FULL JOIN paid p ON p.student_id = c.student_id AND p.group_id = c.group_id
  )`;
}

interface BalanceRow {
  group_id: string;
  group_name: string;
  group_status: string;
  monthly_price: string | null;
  charged: string;
  paid: string;
}

interface DebtorRow extends BalanceRow {
  student_id: string;
  first_name: string;
  last_name: string;
  phone_number: string | null;
  parent_phone: string | null;
  total_count: string;
  total_debt: string;
}

/**
 * Each student's balance over all their groups: paid − charged, negative
 * while they owe. A plain function rather than a service method, so the
 * students list can use it without the students module depending on this
 * one (payments already depends on students).
 */
export async function studentBalances(
  data_source: DataSource,
  education_id: string,
  student_ids: string[],
): Promise<Map<string, number>> {
  if (student_ids.length === 0) return new Map();

  const rows: Array<{ student_id: string; balance: string }> = await data_source.query(
    `${getBalancesCte(3)}
     SELECT b.student_id, SUM(b.paid - b.charged) AS balance
     FROM balances b
     WHERE b.student_id = ANY($3)
     GROUP BY b.student_id`,
    [education_id, businessDate(), student_ids],
  );

  return new Map(rows.map((row) => [row.student_id, Number(row.balance)]));
}

@Injectable()
export class BalancesService {
  constructor(@InjectDataSource() private readonly data_source: DataSource) {}

  async getStudentBalance(student_id: string, education_id: string): Promise<StudentBalanceDto> {
    const rows: BalanceRow[] = await this.data_source.query(
      `${getBalancesCte(3, false)}
       SELECT b.group_id, g.name AS group_name, g.status AS group_status,
         b.monthly_price, b.charged, b.paid
       FROM balances b
       JOIN groups g ON g.id = b.group_id
       WHERE b.student_id = $3
       ORDER BY g.name`,
      [education_id, businessDate(), student_id],
    );

    const groups = rows.map((row) => {
      const charged = Number(row.charged);
      const paid = Number(row.paid);

      return {
        group: { id: row.group_id, name: row.group_name, status: row.group_status },
        monthly_price: row.monthly_price === null ? null : Number(row.monthly_price),
        charged,
        paid,
        balance: paid - charged,
      };
    });

    const charged = groups.reduce((sum, group) => sum + group.charged, 0);
    const paid = groups.reduce((sum, group) => sum + group.paid, 0);

    return { groups, charged, paid, balance: paid - charged };
  }

  /** Who owes, most first. `total_debt` is over every match, not only this page. */
  async findDebtors(
    query: ListDebtorsDto,
    education_id: string,
  ): Promise<PaginatedResult<DebtorDto> & { total_debt: number }> {
    const params: unknown[] = [education_id, businessDate()];
    const conditions = ['b.charged > b.paid'];

    if (query.branch_id) {
      params.push(query.branch_id);
      conditions.push(`s.branch_id = $${params.length}`);
    }
    if (query.group_id) {
      params.push(query.group_id);
      conditions.push(`b.group_id = $${params.length}`);
    }
    if (query.search) {
      params.push(`%${query.search}%`);
      const n = params.length;
      conditions.push(
        `(s.first_name || ' ' || s.last_name ILIKE $${n}
          OR s.last_name || ' ' || s.first_name ILIKE $${n}
          OR s.phone_number ILIKE $${n} OR s.parent_phone ILIKE $${n})`,
      );
    }

    params.push(query.limit, query.offset);

    const rows: DebtorRow[] = await this.data_source.query(
      `${getBalancesCte()}
       SELECT b.student_id, b.group_id, b.monthly_price, b.charged, b.paid,
         s.first_name, s.last_name, s.phone_number, s.parent_phone,
         g.name AS group_name, g.status AS group_status,
         COUNT(*) OVER () AS total_count,
         SUM(b.charged - b.paid) OVER () AS total_debt
       FROM balances b
       JOIN students s ON s.id = b.student_id
       JOIN groups g ON g.id = b.group_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY (b.charged - b.paid) DESC, s.last_name, s.first_name
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params,
    );

    return {
      success: true,
      data: rows.map((row) => ({
        student: {
          id: row.student_id,
          first_name: row.first_name,
          last_name: row.last_name,
          phone_number: row.phone_number,
          parent_phone: row.parent_phone,
        },
        group: { id: row.group_id, name: row.group_name },
        monthly_price: row.monthly_price === null ? null : Number(row.monthly_price),
        charged: Number(row.charged),
        paid: Number(row.paid),
        debt: Number(row.charged) - Number(row.paid),
      })),
      count: rows.length ? Number(rows[0].total_count) : 0,
      limit: query.limit,
      offset: query.offset,
      total_debt: rows.length ? Number(rows[0].total_debt) : 0,
    };
  }

  /** Every debtor of the education, unpaged — for the monthly reminders. */
  async allDebtors(education_id: string): Promise<DebtorDto[]> {
    const { data } = await this.findDebtors(
      { limit: Number.MAX_SAFE_INTEGER, offset: 0 } as ListDebtorsDto,
      education_id,
    );

    return data;
  }

  /** Everything owed to the education right now, and by how many (student, group) pairs. */
  async getTotalDebt(education_id: string): Promise<{ debt: number; debtors: number }> {
    const [row]: Array<{ debt: string | null; debtors: string }> = await this.data_source.query(
      `${getBalancesCte()}
       SELECT SUM(b.charged - b.paid) AS debt, COUNT(*) AS debtors
       FROM balances b
       WHERE b.charged > b.paid`,
      [education_id, businessDate()],
    );

    return { debt: Number(row?.debt ?? 0), debtors: Number(row?.debtors ?? 0) };
  }
}
