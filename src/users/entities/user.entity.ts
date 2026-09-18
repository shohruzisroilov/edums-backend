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
import { UserRole } from '../../common/enums/user_role.enum';
import { EducationCenterEntity } from '../../education_centers/entities/education_center.entity';
import { EducationEntity } from '../../educations/entities/education.entity';
import { UploadEntity } from '../../uploads/entities/upload.entity';

/**
 * Staff accounts: the people who log in. Students are deliberately not here —
 * they never authenticate, so they live in `students` with no password.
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

  // Phone is the only login identifier (TZ section 19).
  @ApiProperty({ example: '+998901234568', description: 'Login identifikatori' })
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 20, unique: true })
  phone_number: string;

  // Never serialised: select:false on reads, stripped on writes.
  @ApiHideProperty()
  @Column({ type: 'varchar', length: 255, select: false })
  password: string;

  @ApiProperty({ enum: UserRole, example: UserRole.ADMINISTRATOR })
  @Column({ type: 'enum', enum: UserRole })
  role: UserRole;

  @ApiProperty({ format: 'uuid', nullable: true, description: 'uploads jadvalidagi yozuv' })
  @Column({ type: 'uuid', nullable: true })
  avatar_id: string | null;

  // SET NULL, not CASCADE: removing a picture must never remove the account.
  // eager, because an avatar is wanted almost everywhere a user is read.
  @ApiProperty({ type: () => UploadEntity, nullable: true })
  @ManyToOne(() => UploadEntity, { nullable: true, eager: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'avatar_id' })
  avatar: UploadEntity | null;

  // Set for every staff account; null only for accounts a super admin has not
  // attached yet. This is the outer tenant boundary.
  @ApiProperty({ format: 'uuid', nullable: true })
  @Column({ type: 'uuid', nullable: true })
  education_id: string | null;

  // Deleting an education removes the accounts that only exist inside it.
  @ApiProperty({ type: () => EducationEntity, nullable: true })
  @ManyToOne(() => EducationEntity, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'education_id' })
  education: EducationEntity | null;

  // Empty for an owner, who covers every branch of the education by virtue of
  // the role. A branch role (administrator or teacher) is responsible
  // for one or several branches, which is why this is a set and not a column.
  @ApiProperty({
    type: () => [EducationCenterEntity],
    description: 'Xodim masul filiallar; owner uchun bosh — u barcha filiallarni qamraydi',
  })
  @ManyToMany(() => EducationCenterEntity, (center) => center.staff)
  @JoinTable({
    name: 'user_education_centers',
    joinColumn: { name: 'user_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'education_center_id', referencedColumnName: 'id' },
  })
  education_centers: EducationCenterEntity[];

  @ApiProperty({ example: true })
  @Column({ type: 'boolean', default: true })
  is_active: boolean;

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
