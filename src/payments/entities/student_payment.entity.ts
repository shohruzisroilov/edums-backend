import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { GroupEntity } from '../../groups/entities/group.entity';
import { StudentEntity } from '../../students/entities/student.entity';
import { numericTransformer } from '../../tariffs/entities/tariff.entity';
import { UserEntity } from '../../users/entities/user.entity';

export enum PaymentMethod {
  CASH = 'cash',
  CARD = 'card',
  TRANSFER = 'transfer',
  OTHER = 'other',
}

/**
 * Money a student paid for a group. Not tied to a month: it goes into the
 * student's balance for that group, which is what was paid minus what their
 * stays in the group have been charged (see BalancesService).
 *
 * Not to be confused with payment_requests — those are educations paying the
 * platform for a tariff.
 */
@Entity('student_payments')
@Index(['education_id', 'paid_at'])
@Index(['student_id', 'group_id'])
export class StudentPaymentEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  education_id: string;

  @Column({ type: 'uuid' })
  student_id: string;

  @ManyToOne(() => StudentEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'student_id' })
  student: StudentEntity;

  @Column({ type: 'uuid' })
  group_id: string;

  @ManyToOne(() => GroupEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'group_id' })
  group: GroupEntity;

  @Column({ type: 'numeric', precision: 12, scale: 2, transformer: numericTransformer })
  amount: number;

  @Column({
    type: 'enum',
    enum: PaymentMethod,
    default: PaymentMethod.CASH,
  })
  method: PaymentMethod;

  @Column({ type: 'date' })
  paid_at: string;

  @Column({ type: 'text', nullable: true })
  note: string | null;

  /** Who took the money. SET NULL: deleting the account keeps the payment. */
  @Column({ type: 'uuid', nullable: true })
  received_by_id: string | null;

  @ManyToOne(() => UserEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'received_by_id' })
  received_by: UserEntity | null;

  @CreateDateColumn()
  created_at: Date;

  @DeleteDateColumn()
  deleted_at: Date | null;
}
