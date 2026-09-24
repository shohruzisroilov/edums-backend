import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Not, Repository } from 'typeorm';
import { PermissionEntity } from '../entities/permission.entity';
import { ALL_PERMISSIONS, PERMISSION_CATALOG } from '../permissions.catalog';
import { PermissionModuleDto } from '../dtos/permission_module.dto';

@Injectable()
export class PermissionsService implements OnApplicationBootstrap {
  private readonly logger = new Logger(PermissionsService.name);

  constructor(
    @InjectRepository(PermissionEntity)
    private readonly permission_repository: Repository<PermissionEntity>,
  ) {}

  /**
   * Brings the `permissions` table in line with the catalog. Keys that left
   * the catalog are deleted, which cascades them out of every role — a
   * permission no code checks any more should not linger on role screens.
   */
  async onApplicationBootstrap(): Promise<void> {
    const rows = Object.entries(PERMISSION_CATALOG).flatMap(([module, keys]) =>
      keys.map((key) => ({ key, module })),
    );

    await this.permission_repository.upsert(rows, ['key']);

    const { affected } = await this.permission_repository.delete({
      key: Not(In([...ALL_PERMISSIONS])),
    });

    if (affected) {
      this.logger.log(`Removed ${affected} permission(s) no longer in the catalog`);
    }
  }

  /** The catalog in declaration order, which is the order the UI shows. */
  findAll(): PermissionModuleDto[] {
    return Object.entries(PERMISSION_CATALOG).map(([module, keys]) => ({
      module,
      permissions: [...keys],
    }));
  }
}
