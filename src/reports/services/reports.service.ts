import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import {
  addDays,
  businessDate,
  businessMonth,
  isoWeekday,
  lastMonths,
  monthEnd,
  monthStart,
} from '../../common/utils/dates';
import { personName } from '../../common/utils/names';
import { EducationStatus } from '../../educations/entities/education.entity';
import { GroupsService } from '../../groups/services/groups.service';
import { BalancesService } from '../../payments/services/balances.service';
import { SubscriptionKind } from '../../subscriptions/entities/subscription.entity';
import { SubscriptionsService } from '../../subscriptions/services/subscriptions.service';
import { ActorAccess } from '../../common/types/auth.types';
import {
  DashboardDto,
  DashboardSetupDto,
  MonthAmountDto,
  PlatformStatsDto,
} from '../dtos/reports.dto';

/** Months shown in the charts, the current one included. */
const CHART_MONTHS = 6;

/** Attendance rate window, in days, today included. */
const ATTENDANCE_DAYS = 30;

/** Fills the months a query returned nothing for with zero. */
function byMonth(months: string[], rows: Array<{ month: string; amount: string }>) {
  const amounts = new Map(rows.map((row) => [row.month, Number(row.amount)]));

  return months.map((month) => ({ month, amount: amounts.get(month) ?? 0 }));
}

@Injectable()
export class ReportsService {
  constructor(
    @InjectDataSource() private readonly data_source: DataSource,
    private readonly balances_service: BalancesService,
    private readonly groups_service: GroupsService,
    private readonly subscriptions_service: SubscriptionsService,
  ) {}

  /** The education's front page: one request, everything counted in SQL. */
  async getDashboard(education_id: string): Promise<DashboardDto> {
    const today = businessDate();
    const month = businessMonth();
    const months = lastMonths(CHART_MONTHS, month);
    const from = monthStart(month);
    const to = monthEnd(month);
    const q = <T>(sql: string, params: unknown[]) =>
      this.data_source.query(sql, params) as Promise<T[]>;

    const [
      [students],
      [groups],
      lead_rows,
      [new_leads],
      revenue_rows,
      debt,
      attendance_rows,
      schedule,
      expense_rows,
      [setup],
      marked_today_rows,
    ] = await Promise.all([
      q<{ active: string; joined: string; left: string }>(
        `SELECT
           (SELECT COUNT(*) FROM students WHERE education_id = $1 AND status = 'active') AS active,
           (SELECT COUNT(DISTINCT student_id) FROM group_students
             WHERE education_id = $1 AND joined_at BETWEEN $2 AND $3) AS joined,
           (SELECT COUNT(DISTINCT student_id) FROM group_students
             WHERE education_id = $1 AND left_at BETWEEN $2 AND $3) AS left`,
        [education_id, from, to],
      ),
      q<{ active: string }>(
        `SELECT COUNT(*) AS active FROM groups WHERE education_id = $1 AND status = 'active'`,
        [education_id],
      ),
      q<{ status: string; count: string }>(
        `SELECT status, COUNT(*) AS count FROM leads WHERE education_id = $1 GROUP BY status`,
        [education_id],
      ),
      q<{ count: string }>(
        // created_at is a zoneless timestamp in the session's zone: made a
        // timestamptz first, or AT TIME ZONE would read it as Tashkent time.
        `SELECT COUNT(*) AS count FROM leads
         WHERE education_id = $1
           AND CAST(CAST(created_at AS timestamptz) AT TIME ZONE 'Asia/Tashkent' AS date)
             BETWEEN $2 AND $3`,
        [education_id, from, to],
      ),
      q<{ month: string; amount: string }>(
        `SELECT to_char(paid_at, 'YYYY-MM') AS month, SUM(amount) AS amount
         FROM student_payments
         WHERE education_id = $1 AND paid_at >= $2
         GROUP BY 1`,
        [education_id, monthStart(months[0])],
      ),
      this.balances_service.getTotalDebt(education_id),
      q<{ status: string; count: string }>(
        `SELECT status, COUNT(*) AS count FROM attendance
         WHERE education_id = $1 AND date BETWEEN $2 AND $3
         GROUP BY status`,
        [education_id, addDays(today, -(ATTENDANCE_DAYS - 1)), today],
      ),
      this.groups_service.findSchedule({}, { education_id, is_owner: true } as ActorAccess),
      q<{ month: string; amount: string }>(
        `SELECT to_char(spent_at, 'YYYY-MM') AS month, SUM(amount) AS amount
         FROM expenses
         WHERE education_id = $1 AND spent_at >= $2
         GROUP BY 1`,
        [education_id, monthStart(months[0])],
      ),
      // Owners are left out of staff: the first step is adding someone else.
      q<Record<keyof DashboardSetupDto, string>>(
        `SELECT
           (SELECT COUNT(*) FROM branches WHERE education_id = $1) AS branches,
           (SELECT COUNT(*) FROM rooms WHERE education_id = $1) AS rooms,
           (SELECT COUNT(*) FROM courses WHERE education_id = $1) AS courses,
           (SELECT COUNT(*) FROM users u
             WHERE u.education_id = $1 AND u.deleted_at IS NULL
               AND NOT EXISTS (
                 SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
                 WHERE ur.user_id = u.id AND r.is_system
               )) AS staff,
           (SELECT COUNT(*) FROM groups WHERE education_id = $1) AS groups,
           (SELECT COUNT(*) FROM students WHERE education_id = $1) AS students,
           (SELECT COUNT(*) FROM student_payments WHERE education_id = $1) AS payments`,
        [education_id],
      ),
      q<{ group_id: string }>(
        `SELECT DISTINCT group_id FROM attendance WHERE education_id = $1 AND date = $2`,
        [education_id, today],
      ),
    ]);

    const marked_today = new Set(marked_today_rows.map((row) => row.group_id));
    const leads = { new: 0, contacted: 0, trial: 0, won: 0, lost: 0 };
    for (const row of lead_rows) leads[row.status as keyof typeof leads] = Number(row.count);

    const attendance = { present: 0, absent: 0, late: 0, excused: 0 };
    for (const row of attendance_rows) {
      attendance[row.status as keyof typeof attendance] = Number(row.count);
    }
    const marked = Object.values(attendance).reduce((sum, count) => sum + count, 0);

    const revenue = byMonth(months, revenue_rows);
    const expenses = byMonth(months, expense_rows);
    const this_month = (series: MonthAmountDto[]) => series[series.length - 1].amount;
    const weekday = isoWeekday(today);

    return {
      students: {
        active: Number(students.active),
        joined_this_month: Number(students.joined),
        left_this_month: Number(students.left),
      },
      active_groups: Number(groups.active),
      leads,
      new_leads_this_month: Number(new_leads.count),
      revenue: {
        this_month: revenue[revenue.length - 1].amount,
        last_month: revenue[revenue.length - 2]?.amount ?? 0,
        by_month: revenue,
      },
      expenses: { this_month: this_month(expenses), by_month: expenses },
      profit_this_month: this_month(revenue) - this_month(expenses),
      debt: { total: debt.debt, debtors: debt.debtors },
      attendance: {
        rate: marked ? (attendance.present + attendance.late) / marked : null,
        marked,
        ...attendance,
      },
      today: schedule
        .filter(
          (group) =>
            group.lesson_days.includes(weekday) &&
            group.start_date <= today &&
            (!group.end_date || group.end_date >= today),
        )
        .map((group) => ({
          group: { id: group.id, name: group.name },
          lesson_start: group.lesson_start,
          lesson_end: group.lesson_end,
          room: group.room?.name ?? null,
          teacher: group.teacher ? personName(group.teacher) : null,
          students_count: group.students_count,
          attendance_marked: marked_today.has(group.id),
        })),
      setup: {
        branches: Number(setup.branches),
        rooms: Number(setup.rooms),
        courses: Number(setup.courses),
        staff: Number(setup.staff),
        groups: Number(setup.groups),
        students: Number(setup.students),
        payments: Number(setup.payments),
      },
    };
  }

  /** The super admin's overview of the whole platform. */
  async getPlatformStats(): Promise<PlatformStatsDto> {
    const month = businessMonth();
    const months = lastMonths(CHART_MONTHS, month);
    const now = new Date();

    const [education_rows, revenue_rows, registration_rows, [pending]] = await Promise.all([
      this.data_source.query(
        `SELECT id, status FROM educations WHERE deleted_at IS NULL`,
      ) as Promise<Array<{ id: string; status: EducationStatus }>>,
      this.data_source.query(
        `SELECT to_char(reviewed_at AT TIME ZONE 'Asia/Tashkent', 'YYYY-MM') AS month,
           SUM(price) AS amount
         FROM payment_requests
         WHERE status = 'approved' AND reviewed_at >= $1
         GROUP BY 1`,
        [new Date(`${monthStart(months[0])}T00:00:00+05:00`)],
      ) as Promise<Array<{ month: string; amount: string }>>,
      this.data_source.query(
        // Zoneless created_at, as in getDashboard's leads count.
        `SELECT to_char(CAST(created_at AS timestamptz) AT TIME ZONE 'Asia/Tashkent', 'YYYY-MM')
             AS month,
           COUNT(*) AS amount
         FROM educations
         WHERE created_at >= $1
         GROUP BY 1`,
        [new Date(`${monthStart(months[0])}T00:00:00+05:00`)],
      ) as Promise<Array<{ month: string; amount: string }>>,
      this.data_source.query(
        `SELECT COUNT(*) AS count FROM payment_requests WHERE status = 'pending'`,
      ) as Promise<Array<{ count: string }>>,
    ]);

    const educations = { total: education_rows.length, active: 0, suspended: 0, inactive: 0 };
    for (const row of education_rows) educations[row.status] += 1;

    const statuses = await this.subscriptions_service.getStatuses(
      education_rows.map((row) => row.id),
      now,
    );
    const subscriptions = { trial: 0, paid: 0, expired: 0 };
    for (const status of statuses.values()) {
      if (!status.active) subscriptions.expired += 1;
      else if (status.kind === SubscriptionKind.TRIAL) subscriptions.trial += 1;
      else subscriptions.paid += 1;
    }

    // What the paid periods running right now bring in per 30 days.
    const [mrr]: Array<{ mrr: string | null }> = await this.data_source.query(
      `SELECT SUM(price * 30 * 86400 / GREATEST(EXTRACT(EPOCH FROM ends_at - starts_at), 86400)) AS mrr
       FROM subscriptions s
       JOIN educations e ON e.id = s.education_id AND e.deleted_at IS NULL
       WHERE s.kind = 'paid' AND s.starts_at <= $1 AND s.ends_at > $1`,
      [now],
    );

    const revenue: MonthAmountDto[] = byMonth(months, revenue_rows);

    return {
      educations,
      subscriptions,
      mrr: Math.round(Number(mrr?.mrr ?? 0)),
      revenue: { this_month: revenue[revenue.length - 1].amount, by_month: revenue },
      registrations_by_month: byMonth(months, registration_rows).map(({ month, amount }) => ({
        month,
        count: amount,
      })),
      pending_requests: Number(pending.count),
    };
  }
}
