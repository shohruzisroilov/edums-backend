import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GroupsModule } from '../groups/groups.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { EnrollmentEntity } from '../students/entities/enrollment.entity';
import { StudentsModule } from '../students/students.module';
import { AttendanceController } from './controllers/attendance.controller';
import { AttendanceEntity } from './entities/attendance.entity';
import { AttendanceService } from './services/attendance.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([AttendanceEntity, EnrollmentEntity]),
    GroupsModule,
    StudentsModule,
    NotificationsModule,
  ],
  controllers: [AttendanceController],
  providers: [AttendanceService],
  exports: [AttendanceService],
})
export class AttendanceModule {}
