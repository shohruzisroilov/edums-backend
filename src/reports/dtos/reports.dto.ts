import { ApiProperty } from '@nestjs/swagger';
import { LeadStatsDto } from '../../leads/dtos/lead.dto';

export class MonthAmountDto {
  @ApiProperty({ example: '2026-10' })
  month: string;

  @ApiProperty({ example: 12400000 })
  amount: number;
}

export class MonthCountDto {
  @ApiProperty({ example: '2026-10' })
  month: string;

  @ApiProperty({ example: 4 })
  count: number;
}

class DashboardStudentsDto {
  @ApiProperty({ example: 184 })
  active: number;

  @ApiProperty({ example: 12, description: 'Shu oy guruhga qoshilganlar' })
  joined_this_month: number;

  @ApiProperty({ example: 3, description: 'Shu oy guruhdan chiqqanlar' })
  left_this_month: number;
}

class DashboardRevenueDto {
  @ApiProperty({ example: 12400000 })
  this_month: number;

  @ApiProperty({ example: 11800000 })
  last_month: number;

  @ApiProperty({ type: [MonthAmountDto], description: 'Oxirgi 6 oy, eskisi birinchi' })
  by_month: MonthAmountDto[];
}

class DashboardDebtDto {
  @ApiProperty({ example: 3200000 })
  total: number;

  @ApiProperty({ example: 9, description: '(oquvchi, guruh) juftliklari' })
  debtors: number;
}

class DashboardAttendanceDto {
  @ApiProperty({
    example: 0.92,
    nullable: true,
    description: '(keldi + kechikdi) / belgilar; belgi yoq — null',
  })
  rate: number | null;

  @ApiProperty({ example: 420 })
  marked: number;

  @ApiProperty({ example: 380 })
  present: number;

  @ApiProperty({ example: 25 })
  absent: number;

  @ApiProperty({ example: 10 })
  late: number;

  @ApiProperty({ example: 5 })
  excused: number;
}

export class TodayLessonDto {
  @ApiProperty()
  group: { id: string; name: string };

  @ApiProperty({ example: '14:00' })
  lesson_start: string;

  @ApiProperty({ example: '15:30' })
  lesson_end: string;

  @ApiProperty({ nullable: true })
  room: string | null;

  @ApiProperty({ nullable: true, description: 'Familiya Ism' })
  teacher: string | null;

  @ApiProperty({ example: 12 })
  students_count: number;

  @ApiProperty({ example: false, description: 'Bugungi davomat belgilanganmi' })
  attendance_marked: boolean;
}

class DashboardExpensesDto {
  @ApiProperty({ example: 7000000 })
  this_month: number;

  @ApiProperty({ type: [MonthAmountDto], description: 'Oxirgi 6 oy, eskisi birinchi' })
  by_month: MonthAmountDto[];
}

/** How far the education got with setting itself up; drives the getting-started steps. */
export class DashboardSetupDto {
  @ApiProperty({ example: 2 }) branches: number;
  @ApiProperty({ example: 3 }) rooms: number;
  @ApiProperty({ example: 5 }) courses: number;
  @ApiProperty({ example: 6, description: 'Owner rolidan boshqa xodimlar' }) staff: number;
  @ApiProperty({ example: 8, description: 'Har qanday holatdagi guruhlar' }) groups: number;
  @ApiProperty({ example: 83 }) students: number;
  @ApiProperty({ example: 228 }) payments: number;
}

export class DashboardDto {
  @ApiProperty({ type: DashboardStudentsDto })
  students: DashboardStudentsDto;

  @ApiProperty({ example: 14 })
  active_groups: number;

  @ApiProperty({ type: LeadStatsDto })
  leads: LeadStatsDto;

  @ApiProperty({ example: 8, description: 'Shu oy qoshilgan lidlar' })
  new_leads_this_month: number;

  @ApiProperty({ type: DashboardRevenueDto })
  revenue: DashboardRevenueDto;

  @ApiProperty({ type: DashboardExpensesDto })
  expenses: DashboardExpensesDto;

  @ApiProperty({ example: 5400000, description: 'Shu oy: tushum − xarajat' })
  profit_this_month: number;

  @ApiProperty({ type: DashboardDebtDto })
  debt: DashboardDebtDto;

  @ApiProperty({ type: DashboardAttendanceDto, description: 'Oxirgi 30 kun' })
  attendance: DashboardAttendanceDto;

  @ApiProperty({ type: [TodayLessonDto], description: 'Bugungi darslar, vaqti boyicha' })
  today: TodayLessonDto[];

  @ApiProperty({ type: DashboardSetupDto, description: 'Boshlash qadamlari uchun sanoq' })
  setup: DashboardSetupDto;
}

class PlatformEducationsDto {
  @ApiProperty() total: number;
  @ApiProperty() active: number;
  @ApiProperty() suspended: number;
  @ApiProperty() inactive: number;
}

class PlatformSubscriptionsDto {
  @ApiProperty({ description: 'Hozir sinovda' }) trial: number;
  @ApiProperty({ description: 'Hozir pulli tarifda' }) paid: number;
  @ApiProperty({ description: 'Muddati tugagan' }) expired: number;
}

class PlatformRevenueDto {
  @ApiProperty({ description: 'Shu oy tasdiqlangan tolovlar' })
  this_month: number;

  @ApiProperty({ type: [MonthAmountDto] })
  by_month: MonthAmountDto[];
}

export class PlatformStatsDto {
  @ApiProperty({ type: PlatformEducationsDto })
  educations: PlatformEducationsDto;

  @ApiProperty({ type: PlatformSubscriptionsDto })
  subscriptions: PlatformSubscriptionsDto;

  @ApiProperty({
    example: 4500000,
    description: 'Oylik takroriy daromad bahosi: joriy pulli davrlar narxi / kun × 30',
  })
  mrr: number;

  @ApiProperty({ type: PlatformRevenueDto })
  revenue: PlatformRevenueDto;

  @ApiProperty({ type: [MonthCountDto], description: 'Yangi markazlar, oxirgi 6 oy' })
  registrations_by_month: MonthCountDto[];

  @ApiProperty({ example: 2 })
  pending_requests: number;
}
