import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { UserEntity } from '../users/entities/user.entity';
import { PermissionsGuard } from './guards/permissions.guard';
import { AccessService } from './services/access.service';

/**
 * Global so that any controller can put PermissionsGuard in @UseGuards
 * without importing this module — the guard is resolved from the injector of
 * the module that declares the controller.
 */
@Global()
@Module({
  imports: [TypeOrmModule.forFeature([UserEntity]), SubscriptionsModule],
  providers: [AccessService, PermissionsGuard],
  exports: [AccessService, PermissionsGuard],
})
export class AccessModule {}
