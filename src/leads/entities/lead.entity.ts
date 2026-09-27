import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { BranchEntity } from '../../branches/entities/branch.entity';
import { CourseEntity } from '../../courses/entities/course.entity';
import { EducationEntity } from '../../educations/entities/education.entity';
import { StudentEntity } from '../../students/entities/student.entity';

export enum LeadSource {
  INSTAGRAM = 'instagram',
  TELEGRAM = 'telegram',
  FACEBOOK = 'facebook',
  WEBSITE = 'website',
  REFERRAL = 'referral',
  WALK_IN = 'walk_in',
  CALL = 'call',
  OTHER = 'other',
}

/** The funnel, in order. `won` is reached only by converting into a student. */
export enum LeadStatus {
  NEW = 'new',
  CONTACTED = 'contacted',
  TRIAL = 'trial',
  WON = 'won',
  LOST = 'lost',
}

/**
 * Someone who may become a student: they called, wrote on Instagram, came to
 * a trial lesson. Converting a lead opens a student (and, if asked, puts them
 * in a group) and marks the lead won — the lead stays as a record of where
 * the student came from.
 *
 * Branch, course and student links are SET NULL: a lead is a note, and must
 * not keep anything else from being deleted.
 */
@Entity('leads')
@Index(['education_id', 'status'])
export class LeadEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  education_id: string;

  @ManyToOne(() => EducationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'education_id' })
  education: EducationEntity;

  @Column({ type: 'uuid', nullable: true })
  branch_id: string | null;

  @ManyToOne(() => BranchEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'branch_id' })
  branch: BranchEntity | null;

  /** What they are interested in. */
  @Column({ type: 'uuid', nullable: true })
  course_id: string | null;

  @ManyToOne(() => CourseEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'course_id' })
  course: CourseEntity | null;

  @Column({ type: 'varchar', length: 100 })
  first_name: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  last_name: string | null;

  @Column({ type: 'varchar', length: 20 })
  phone_number: string;

  @Column({ type: 'enum', enum: LeadSource, enumName: 'leads_source_enum', default: LeadSource.OTHER })
  source: LeadSource;

  @Column({ type: 'enum', enum: LeadStatus, enumName: 'leads_status_enum', default: LeadStatus.NEW })
  status: LeadStatus;

  @Column({ type: 'date', nullable: true })
  next_call_date: string | null;

  @Column({ type: 'text', nullable: true })
  note: string | null;

  /** Set when the lead is converted. */
  @Column({ type: 'uuid', nullable: true })
  student_id: string | null;

  @ManyToOne(() => StudentEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'student_id' })
  student: StudentEntity | null;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;
}
