import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { getDatabaseConfig } from './config/database.config';
import { EducationCentersModule } from './education_centers/education_centers.module';
import { CoursesModule } from './courses/courses.module';
import { EducationsModule } from './educations/educations.module';
import { GroupsModule } from './groups/groups.module';
import { HealthModule } from './health/health.module';
import { StatisticsModule } from './statistics/statistics.module';
import { StudentsModule } from './students/students.module';
import { SuperAdminModule } from './super_admin/super_admin.module';
import { TariffsModule } from './tariffs/tariffs.module';
import { UploadsModule } from './uploads/uploads.module';
import { UserModule } from './users/users.module';

@Module({
  imports: [
    // forRootAsync resolves the config during DI bootstrap rather than at
    // module-import time, so process.env is guaranteed to be populated.
    TypeOrmModule.forRootAsync({ useFactory: getDatabaseConfig }),
    HealthModule,
    AuthModule,
    SuperAdminModule,
    TariffsModule,
    EducationsModule,
    EducationCentersModule,
    UserModule,
    CoursesModule,
    GroupsModule,
    StudentsModule,
    StatisticsModule,
    UploadsModule,
  ],
})
export class AppModule {}
