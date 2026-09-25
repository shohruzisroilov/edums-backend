import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { numericTransformer } from '../../tariffs/entities/tariff.entity';
import { UserEntity } from '../../users/entities/user.entity';

/**
 * Salary paid to an account for a month. Writing one also writes an expense
 * (category salary), and cancelling it removes that expense — see
 * SalariesService.
 */
@Entity('salary_payouts')
@Index(['education_id', 'month'])
export class SalaryPayoutEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  education_id: string;

  @Column({ type: 'uuid' })
  user_id: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: UserEntity;

  /** YYYY-MM — the month the salary is for, not the day it was paid. */
  @Column({ type: 'varchar', length: 7 })
  month: string;

  @Column({ type: 'numeric', precision: 12, scale: 2, transformer: numericTransformer })
  amount: number;

  @Column({ type: 'date' })
  paid_at: string;

  @Column({ type: 'text', nullable: true })
  note: string | null;

  @Column({ type: 'uuid', nullable: true })
  created_by_id: string | null;

  @ManyToOne(() => UserEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'created_by_id' })
  created_by: UserEntity | null;

  @CreateDateColumn()
  created_at: Date;
}
