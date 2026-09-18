import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EducationCenterEntity } from '../education_centers/entities/education_center.entity';
import { EducationEntity } from '../educations/entities/education.entity';
import { UploadsModule } from '../uploads/uploads.module';
import { UserEntity } from './entities/user.entity';
import { StaffController } from './controllers/staff.controller';
import { UserController } from './controllers/users.controller';
import { UserService } from './services/users.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([UserEntity, EducationEntity, EducationCenterEntity]),
    UploadsModule,
  ],
  controllers: [UserController, StaffController],
  providers: [UserService],
  exports: [UserService],
})
export class UserModule {}
