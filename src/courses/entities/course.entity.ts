import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { EducationEntity } from '../../educations/entities/education.entity';
import { GroupEntity } from '../../groups/entities/group.entity';

export enum CourseStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
}

/**
 * What is taught, as opposed to who teaches it and when — that is a group.
 * Courses sit at the organisation level: one price list shared by every
 * branch, so two branches cannot quietly sell the same course differently.
 */
@Entity('courses')
@Index(['education_id', 'name'], { unique: true })
export class CourseEntity {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ format: 'uuid' })
  @Column({ type: 'uuid' })
  education_id: string;

  @ManyToOne(() => EducationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'education_id' })
  education: EducationEntity;

  @ApiProperty({ example: 'IELTS' })
  @Column({ type: 'varchar', length: 150 })
  name: string;

  @ApiProperty({ example: 'Umumiy IELTS tayyorgarligi', nullable: true })
  @Column({ type: 'text', nullable: true })
  description: string | null;

  @ApiProperty({ example: 6, nullable: true, description: 'Oyda' })
  @Column({ type: 'int', nullable: true })
  duration_months: number | null;

  // numeric maps to string in the pg driver; the transformer keeps the API
  // contract numeric instead of leaking that detail to clients.
  @ApiProperty({ example: 600000, description: 'Oylik narx, so‘mda' })
  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    default: 0,
    transformer: {
      to: (value: number) => value,
      from: (value: string | null) => (value === null ? null : Number(value)),
    },
  })
  price: number;

  @ApiProperty({ example: 'Intermediate', nullable: true })
  @Column({ type: 'varchar', length: 50, nullable: true })
  level: string | null;

  @ApiProperty({ enum: CourseStatus, example: CourseStatus.ACTIVE })
  @Column({ type: 'enum', enum: CourseStatus, default: CourseStatus.ACTIVE })
  status: CourseStatus;

  @OneToMany(() => GroupEntity, (group) => group.course)
  groups: GroupEntity[];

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
