import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LoginAttemptsModule } from '../login_attempts/login_attempts.module';
import { SuperAdminEntity } from './entities/super_admin.entity';
import { SuperAdminAuthGuard } from './guards/super_admin_auth.guard';
import { SuperAdminService } from './services/super_admin.service';
import { SuperAdminSessionService } from './services/super_admin_session.service';
import { SuperAdminController } from './controllers/super_admin.controller';

/**
 * Global, like AccessModule: SuperAdminAuthGuard checks the database on every
 * request, and the controllers that put it in @UseGuards live in other
 * modules — the guard is resolved from their injector.
 */
@Global()
@Module({
  imports: [TypeOrmModule.forFeature([SuperAdminEntity]), LoginAttemptsModule],
  providers: [SuperAdminService, SuperAdminSessionService, SuperAdminAuthGuard],
  controllers: [SuperAdminController],
  exports: [SuperAdminService, SuperAdminSessionService, SuperAdminAuthGuard],
})
export class SuperAdminModule {}
