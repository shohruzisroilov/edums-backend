import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BranchesModule } from '../branches/branches.module';
import { GroupsModule } from '../groups/groups.module';
import { EnrollmentsController } from './controllers/enrollments.controller';
import { StudentsController } from './controllers/students.controller';
import { EnrollmentEntity } from './entities/enrollment.entity';
import { StudentEntity } from './entities/student.entity';
import { EnrollmentsService } from './services/enrollments.service';
import { StudentsService } from './services/students.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([StudentEntity, EnrollmentEntity]),
    BranchesModule,
    GroupsModule,
  ],
  controllers: [StudentsController, EnrollmentsController],
  providers: [StudentsService, EnrollmentsService],
  exports: [StudentsService, EnrollmentsService],
})
export class StudentsModule {}
