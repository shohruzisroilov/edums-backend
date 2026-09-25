import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LoginAttemptsModule } from '../login_attempts/login_attempts.module';
import { SuperAdminEntity } from './entities/super_admin.entity';
import { SuperAdminService } from './services/super_admin.service';
import { SuperAdminController } from './controllers/super_admin.controller';

@Module({
  imports: [TypeOrmModule.forFeature([SuperAdminEntity]), LoginAttemptsModule],
  providers: [SuperAdminService],
  controllers: [SuperAdminController],
  exports: [SuperAdminService],
})
export class SuperAdminModule {}
