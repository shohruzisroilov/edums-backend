import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccessModule } from './access/access.module';
import { AttendanceModule } from './attendance/attendance.module';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { BillingModule } from './billing/billing.module';
import { BranchesModule } from './branches/branches.module';
import { CoursesModule } from './courses/courses.module';
import { getDatabaseConfig } from './config/database.config';
import { EducationSettingsModule } from './education_settings/education_settings.module';
import { EducationsModule } from './educations/educations.module';
import { ExpensesModule } from './expenses/expenses.module';
import { GroupsModule } from './groups/groups.module';
import { HealthModule } from './health/health.module';
import { LeadFormsModule } from './lead_forms/lead_forms.module';
import { LeadsModule } from './leads/leads.module';
import { PaymentsModule } from './payments/payments.module';
import { PermissionsModule } from './permissions/permissions.module';
import { PlatformSettingsModule } from './platform_settings/platform_settings.module';
import { RolesModule } from './roles/roles.module';
import { ReportsModule } from './reports/reports.module';
import { RoomsModule } from './rooms/rooms.module';
import { SalariesModule } from './salaries/salaries.module';
import { SchedulerModule } from './scheduler/scheduler.module';
import { SmsModule } from './sms/sms.module';
import { StudentsModule } from './students/students.module';
import { SubscriptionsModule } from './subscriptions/subscriptions.module';
import { SuperAdminModule } from './super_admin/super_admin.module';
import { TariffsModule } from './tariffs/tariffs.module';
import { TelegramModule } from './telegram/telegram.module';
import { UploadsModule } from './uploads/uploads.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    // forRootAsync resolves the config during DI bootstrap rather than at
    // module-import time, so process.env is guaranteed to be populated.
    TypeOrmModule.forRootAsync({ useFactory: getDatabaseConfig }),
    AccessModule,
    AuditModule,
    HealthModule,
    AuthModule,
    SuperAdminModule,
    EducationsModule,
    PermissionsModule,
    RolesModule,
    UsersModule,
    UploadsModule,
    TariffsModule,
    SubscriptionsModule,
    BillingModule,
    SmsModule,
    TelegramModule,
    PlatformSettingsModule,
    BranchesModule,
    CoursesModule,
    RoomsModule,
    GroupsModule,
    StudentsModule,
    LeadsModule,
    LeadFormsModule,
    PaymentsModule,
    AttendanceModule,
    EducationSettingsModule,
    SchedulerModule,
    ReportsModule,
    ExpensesModule,
    SalariesModule,
  ],
})
export class AppModule {}
