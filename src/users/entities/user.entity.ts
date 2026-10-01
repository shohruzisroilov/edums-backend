import { ApiHideProperty, ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { EducationEntity } from '../../educations/entities/education.entity';
import { RoleEntity } from '../../roles/entities/role.entity';
import { UploadEntity } from '../../uploads/entities/upload.entity';

/**
 * The people who log in to an education. What each of them may do is not
 * stored here: it is the union of the permissions of their roles, read on
 * every request so that a role change applies at once.
 */
@Entity('users')
export class UserEntity {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ example: 'Ali' })
  @Column({ type: 'varchar', length: 100 })
  first_name: string;

  @ApiProperty({ example: 'Valiyev' })
  @Column({ type: 'varchar', length: 100 })
  last_name: string;

  // Phone is the only login identifier, so it is unique across the whole
  // system rather than per education — among accounts that still exist: a
  // deleted employee's number can be given to a new account (the old one
  // keeps its history).
  @ApiProperty({ example: '+998901234568', description: 'Login identifikatori' })
  @Index({ unique: true, where: '"deleted_at" IS NULL' })
  @Column({ type: 'varchar', length: 20 })
  phone_number: string;

  // Never serialised: select:false on reads, stripped on writes.
  @ApiHideProperty()
  @Column({ type: 'varchar', length: 255, select: false })
  password: string;

  @ApiProperty({ format: 'uuid', nullable: true, description: 'uploads jadvalidagi yozuv' })
  @Column({ type: 'uuid', nullable: true })
  avatar_id: string | null;

  // SET NULL, not CASCADE: removing a picture must never remove the account.
  // eager, because an avatar is wanted almost everywhere a user is read.
  @ApiProperty({ type: () => UploadEntity, nullable: true })
  @ManyToOne(() => UploadEntity, { nullable: true, eager: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'avatar_id' })
  avatar: UploadEntity | null;

  // The tenant boundary. Every query a user makes is filtered by it.
  @ApiProperty({ format: 'uuid' })
  @Column({ type: 'uuid' })
  education_id: string;

  @ManyToOne(() => EducationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'education_id' })
  education: EducationEntity;

  @ApiProperty({ type: () => [RoleEntity] })
  @ManyToMany(() => RoleEntity, (role) => role.users)
  @JoinTable({
    name: 'user_roles',
    joinColumn: { name: 'user_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'role_id', referencedColumnName: 'id' },
  })
  roles: RoleEntity[];

  @ApiProperty({ example: true })
  @Column({ type: 'boolean', default: true })
  is_active: boolean;

  /** Tokens issued before this moment are refused (see issuedBeforePasswordChange). */
  @ApiHideProperty()
  @Column({ type: 'timestamptz', nullable: true })
  password_changed_at: Date | null;

  @ApiProperty()
  @CreateDateColumn()
  created_at: Date;

  @ApiProperty()
  @UpdateDateColumn()
  updated_at: Date;

  @ApiProperty({ nullable: true })
  @DeleteDateColumn()
  deleted_at: Date | null;
}
