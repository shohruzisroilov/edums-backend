import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { EducationEntity } from '../../educations/entities/education.entity';
import { PermissionEntity } from '../../permissions/entities/permission.entity';
import { UserEntity } from '../../users/entities/user.entity';

/** Name given to the system role every education gets on creation. */
export const OWNER_ROLE_NAME = 'Owner';

/**
 * A named set of permissions, owned by one education. Educations create,
 * rename and delete their own roles freely — the only fixed one is the
 * system Owner role (is_system), which implicitly holds every permission.
 *
 * Hard-deleted rather than soft: a role that is gone should stop granting
 * anything at once, and RolesService refuses to delete one that is in use.
 */
@Entity('roles')
@Unique(['education_id', 'name'])
export class RoleEntity {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ format: 'uuid' })
  @Column({ type: 'uuid' })
  education_id: string;

  @ManyToOne(() => EducationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'education_id' })
  education: EducationEntity;

  @ApiProperty({ example: 'Administrator' })
  @Column({ type: 'varchar', length: 100 })
  name: string;

  @ApiProperty({ example: 'Filialni boshqaradi', nullable: true })
  @Column({ type: 'varchar', length: 255, nullable: true })
  description: string | null;

  /**
   * The Owner role. Not stored with permission rows: it holds every
   * permission by definition, including the ones added in later releases,
   * which a stored list would silently miss.
   */
  @ApiProperty({ example: false, description: 'Owner — barcha ruxsatlar, ozgartirilmaydi' })
  @Column({ type: 'boolean', default: false })
  is_system: boolean;

  @ManyToMany(() => PermissionEntity)
  @JoinTable({
    name: 'role_permissions',
    joinColumn: { name: 'role_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'permission_key', referencedColumnName: 'key' },
  })
  permissions: PermissionEntity[];

  @ManyToMany(() => UserEntity, (user) => user.roles)
  users: UserEntity[];

  @ApiProperty()
  @CreateDateColumn()
  created_at: Date;

  @ApiProperty()
  @UpdateDateColumn()
  updated_at: Date;
}
