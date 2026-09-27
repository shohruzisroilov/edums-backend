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
import { RoomEntity } from '../../rooms/entities/room.entity';
import { numericTransformer } from '../../tariffs/entities/tariff.entity';
import { UserEntity } from '../../users/entities/user.entity';

export enum GroupStatus {
  ACTIVE = 'active',
  FINISHED = 'finished',
}

/** pg returns `time` as HH:MM:SS; the API speaks HH:MM. */
export const timeTransformer = {
  to: (value: string | null) => value,
  from: (value: string | null) => (value === null ? null : value.slice(0, 5)),
};

/**
 * A group of students taking a course together: one branch, usually one
 * teacher and one room, on fixed weekdays at a fixed time.
 *
 * Only active groups take part in the schedule and in the overlap check —
 * a room or a teacher cannot be in two active groups' lessons at once.
 */
@Entity('groups')
@Index(['education_id', 'status'])
export class GroupEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  education_id: string;

  @ManyToOne(() => EducationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'education_id' })
  education: EducationEntity;

  @Column({ type: 'uuid' })
  branch_id: string;

  @ManyToOne(() => BranchEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'branch_id' })
  branch: BranchEntity;

  @Column({ type: 'uuid' })
  course_id: string;

  @ManyToOne(() => CourseEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'course_id' })
  course: CourseEntity;

  /** SET NULL: deleting an account must not delete its groups. */
  @Column({ type: 'uuid', nullable: true })
  teacher_id: string | null;

  @ManyToOne(() => UserEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'teacher_id' })
  teacher: UserEntity | null;

  @Column({ type: 'uuid', nullable: true })
  room_id: string | null;

  @ManyToOne(() => RoomEntity, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'room_id' })
  room: RoomEntity | null;

  @Column({ type: 'varchar', length: 150 })
  name: string;

  /** Monthly fee of this group — copied from the course, then its own. */
  @Column({ type: 'numeric', precision: 12, scale: 2, transformer: numericTransformer })
  price: number;

  @Column({ type: 'date' })
  start_date: string;

  @Column({ type: 'date', nullable: true })
  end_date: string | null;

  /** ISO weekdays: 1 = Monday … 7 = Sunday. */
  @Column({ type: 'smallint', array: true })
  lesson_days: number[];

  @Column({ type: 'time', transformer: timeTransformer })
  lesson_start: string;

  @Column({ type: 'time', transformer: timeTransformer })
  lesson_end: string;

  @Column({ type: 'enum', enum: GroupStatus, enumName: 'groups_status_enum', default: GroupStatus.ACTIVE })
  status: GroupStatus;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;
}
