import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToMany,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { EducationEntity } from '../../educations/entities/education.entity';
import { UserEntity } from '../../users/entities/user.entity';

export enum EducationCenterStatus {
  ACTIVE = 'active',
  SUSPENDED = 'suspended',
  INACTIVE = 'inactive',
}

/**
 * A branch of an education: one physical location. Name, logo, tariff and
 * subscription belong to the parent EducationEntity — what is stored here is
 * only what actually differs from one branch to the next.
 */
@Entity('education_centers')
// Per education, not globally: two organisations may legitimately share a
// reception number, and one organisation must not reuse it across branches.
@Index(['education_id', 'phone_number'], { unique: true })
export class EducationCenterEntity {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // Not nullable: a center only exists inside an education.
  @ApiProperty({ format: 'uuid' })
  @Column({ type: 'uuid' })
  education_id: string;

  @ApiProperty({ type: () => EducationEntity })
  @ManyToOne(() => EducationEntity, (education) => education.centers, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'education_id' })
  education: EducationEntity;

  @ApiProperty({ example: 'Chilonzor filiali' })
  @Column({ type: 'varchar', length: 150 })
  name: string;

  @ApiProperty({ example: '+998901112233' })
  @Column({ type: 'varchar', length: 20 })
  phone_number: string;

  @ApiProperty({ example: 'Toshkent, Chilonzor 5', nullable: true })
  @Column({ type: 'varchar', length: 255, nullable: true })
  address: string | null;

  @ApiProperty({ example: '09:00 - 20:00', nullable: true, description: 'Ish vaqti' })
  @Column({ type: 'varchar', length: 100, nullable: true })
  working_hours: string | null;

  @ApiProperty({ enum: EducationCenterStatus, example: EducationCenterStatus.ACTIVE })
  @Column({
    type: 'enum',
    enum: EducationCenterStatus,
    default: EducationCenterStatus.ACTIVE,
  })
  status: EducationCenterStatus;

  // A staff member may be responsible for several branches, so this is the
  // inverse side of a join table rather than a foreign key on `users`.
  @ManyToMany(() => UserEntity, (user) => user.education_centers)
  staff: UserEntity[];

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
