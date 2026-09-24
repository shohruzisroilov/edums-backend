import { ApiProperty } from '@nestjs/swagger';
import { Column, Entity, PrimaryColumn } from 'typeorm';

/**
 * A mirror of PERMISSION_CATALOG, kept in the database so role_permissions can
 * reference it with a real foreign key. Never written to through the API —
 * PermissionsService rewrites it from the catalog on boot.
 */
@Entity('permissions')
export class PermissionEntity {
  // The key itself is the primary key: it is stable, human-readable, and it
  // is what every guard and every client already talks in.
  @ApiProperty({ example: 'users.create' })
  @PrimaryColumn({ type: 'varchar', length: 100 })
  key: string;

  @ApiProperty({ example: 'users' })
  @Column({ type: 'varchar', length: 50 })
  module: string;
}
