import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { EducationCenterEntity } from '../../education_centers/entities/education_center.entity';
import { GroupEntity } from '../../groups/entities/group.entity';
import { UploadEntity } from '../../uploads/entities/upload.entity';

export enum StudentStatus {
  ACTIVE = 'active',
  FROZEN = 'frozen',
  GRADUATED = 'graduated',
  LEFT = 'left',
}

/**
 * Students never log in, so this entity has no password and no role — that is
 * the whole reason it is separate from UserEntity.
 *
 * A student always belongs to a group: that is what fixes which branch they
 * study at, on which days and with which teacher.
 */
@Entity('students')
// Phone numbers are unique per center, not globally: two centers may
// legitimately enrol the same person.
@Index(['education_center_id', 'phone_number'], { unique: true })
export class StudentEntity {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ example: 'Sardor' })
  @Column({ type: 'varchar', length: 100 })
  first_name: string;

  @ApiProperty({ example: 'Rahimov' })
  @Column({ type: 'varchar', length: 100 })
  last_name: string;

  @ApiProperty({ example: '+998901234570' })
  @Column({ type: 'varchar', length: 20 })
  phone_number: string;

  @ApiProperty({ example: '2008-04-15', nullable: true })
  @Column({ type: 'date', nullable: true })
  birth_date: string | null;

  @ApiProperty({ example: 'Toshkent, Yunusobod 12', nullable: true })
  @Column({ type: 'varchar', length: 255, nullable: true })
  address: string | null;

  @ApiProperty({ example: 'Rahimov Bekzod', nullable: true })
  @Column({ type: 'varchar', length: 200, nullable: true })
  parent_name: string | null;

  @ApiProperty({ example: '+998901234571', nullable: true })
  @Column({ type: 'varchar', length: 20, nullable: true })
  parent_phone: string | null;

  @ApiProperty({ format: 'uuid', nullable: true, description: 'uploads jadvalidagi yozuv' })
  @Column({ type: 'uuid', nullable: true })
  avatar_id: string | null;

  @ApiProperty({ type: () => UploadEntity, nullable: true })
  @ManyToOne(() => UploadEntity, { nullable: true, eager: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'avatar_id' })
  avatar: UploadEntity | null;

  @ApiProperty({ enum: StudentStatus, example: StudentStatus.ACTIVE })
  @Column({ type: 'enum', enum: StudentStatus, default: StudentStatus.ACTIVE })
  status: StudentStatus;

  // Not nullable: a student is enrolled into a group, never into thin air.
  @ApiProperty({ format: 'uuid' })
  @Column({ type: 'uuid' })
  group_id: string;

  // RESTRICT: a group is soft-deleted anyway, and a hard delete must never
  // take its students with it.
  @ApiProperty({ type: () => GroupEntity })
  @ManyToOne(() => GroupEntity, (group) => group.students, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'group_id' })
  group: GroupEntity;

  /**
   * Always the branch of `group`, copied here rather than joined for two
   * reasons: it is the column tenant isolation is enforced on, and the unique
   * index below needs the branch on the row itself. The service is what keeps
   * the two in step — nothing sets it directly.
   */
  @ApiProperty({ format: 'uuid', description: 'Guruhdan avtomatik aniqlanadi' })
  @Column({ type: 'uuid' })
  education_center_id: string;

  @ApiProperty({ type: () => EducationCenterEntity })
  @ManyToOne(() => EducationCenterEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'education_center_id' })
  education_center: EducationCenterEntity;

  @ApiProperty({ format: 'uuid', nullable: true, description: 'Qaysi xodim qoshgan' })
  @Column({ type: 'uuid', nullable: true })
  created_by_id: string | null;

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
