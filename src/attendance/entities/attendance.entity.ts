import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { GroupEntity } from '../../groups/entities/group.entity';
import { StudentEntity } from '../../students/entities/student.entity';
import { UserEntity } from '../../users/entities/user.entity';

export enum AttendanceStatus {
  PRESENT = 'present',
  ABSENT = 'absent',
  LATE = 'late',
  /** Absent with a reason the centre accepted. */
  EXCUSED = 'excused',
}

/** One student at one group's lesson on one day. Marking again overwrites it. */
@Entity('attendance')
@Unique(['group_id', 'student_id', 'date', 'lesson_order'])
// A student's month across groups; the unique key above leads with group_id.
@Index(['student_id', 'date'])
export class AttendanceEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  education_id: string;

  @Column({ type: 'uuid' })
  group_id: string;

  @ManyToOne(() => GroupEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'group_id' })
  group: GroupEntity;

  @Column({ type: 'uuid' })
  student_id: string;

  @ManyToOne(() => StudentEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'student_id' })
  student: StudentEntity;

  @Column({ type: 'date' })
  date: string;

  @Column({ type: 'int', default: 1 })
  lesson_order: number;

  @Column({ type: 'enum', enum: AttendanceStatus })
  status: AttendanceStatus;

  @Column({ type: 'uuid', nullable: true })
  marked_by_id: string | null;

  @ManyToOne(() => UserEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'marked_by_id' })
  marked_by: UserEntity | null;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;
}
