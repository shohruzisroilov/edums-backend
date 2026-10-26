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
import { GroupEntity } from '../../groups/entities/group.entity';
import { numericTransformer } from '../../tariffs/entities/tariff.entity';
import { StudentEntity } from './student.entity';

/**
 * A student's stay in a group, from `joined_at` to `left_at`. Leaving closes
 * the row rather than deleting it: what the student owes is counted over it.
 * Rejoining later opens a new row; at most one is open per group and student.
 *
 * `monthly_price` is copied from the group on joining and may be lowered for
 * a discount — the fee this student is charged for every month of the stay.
 */
@Entity('group_students')
@Index(['group_id', 'student_id'], { unique: true, where: '"left_at" IS NULL' })
@Index(['student_id'])
// Every stay of a group, the closed ones too (registers, history).
@Index(['group_id'])
export class EnrollmentEntity {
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
  joined_at: string;

  @Column({ type: 'date', nullable: true })
  left_at: string | null;

  @Column({ type: 'numeric', precision: 12, scale: 2, transformer: numericTransformer })
  monthly_price: number;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  first_month_price: number | null;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;
}
