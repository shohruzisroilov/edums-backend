import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BranchesModule } from '../branches/branches.module';
import { RolesModule } from '../roles/roles.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { UploadsModule } from '../uploads/uploads.module';
import { UsersModule } from '../users/users.module';
import { EducationEntity } from './entities/education.entity';
import { EducationsController } from './controllers/educations.controller';
import { EducationsService } from './services/educations.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([EducationEntity]),
    RolesModule,
    SubscriptionsModule,
    UsersModule,
    UploadsModule,
    BranchesModule,
  ],
  controllers: [EducationsController],
  providers: [EducationsService],
  exports: [EducationsService],
})
export class EducationsModule {}
