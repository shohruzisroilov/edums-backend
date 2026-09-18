import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CoursesModule } from '../courses/courses.module';
import { EducationCenterEntity } from '../education_centers/entities/education_center.entity';
import { UserEntity } from '../users/entities/user.entity';
import { UserModule } from '../users/users.module';
import { GroupEntity } from './entities/group.entity';
import { GroupsController } from './controllers/groups.controller';
import { GroupsService } from './services/groups.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([GroupEntity, EducationCenterEntity, UserEntity]),
    CoursesModule,
    UserModule,
  ],
  controllers: [GroupsController],
  providers: [GroupsService],
  exports: [GroupsService],
})
export class GroupsModule {}
