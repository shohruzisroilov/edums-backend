import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { BranchEntity } from '../../branches/entities/branch.entity';
import { EducationEntity } from '../../educations/entities/education.entity';
import { numericTransformer } from '../../tariffs/entities/tariff.entity';
import { UserEntity } from '../../users/entities/user.entity';

export enum ExpenseCategory {
  RENT = 'rent',
  SALARY = 'salary',
  UTILITIES = 'utilities',
  MARKETING = 'marketing',
  SUPPLIES = 'supplies',
  TAX = 'tax',
  OTHER = 'other',
}

/**
 * Money the education spent. A salary payout writes one of these itself
 * (salary_payout_id set) — that one goes away with its payout and cannot be
 * deleted on its own, so the salary sheet and the expenses never disagree.
 */
@Entity('expenses')
@Index(['education_id', 'spent_at'])
export class ExpenseEntity {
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

  @Column({ type: 'enum', enum: ExpenseCategory, enumName: 'expenses_category_enum' })
  category: ExpenseCategory;

  @Column({ type: 'numeric', precision: 12, scale: 2, transformer: numericTransformer })
  amount: number;

  @Column({ type: 'date' })
  spent_at: string;

  @Column({ type: 'text', nullable: true })
  note: string | null;

  /**
   * Set on the expense a salary payout wrote. No foreign key: SalariesService
   * deletes the two together, in one transaction.
   */
  @Column({ type: 'uuid', nullable: true })
  salary_payout_id: string | null;

  @Column({ type: 'uuid', nullable: true })
  created_by_id: string | null;

  @ManyToOne(() => UserEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'created_by_id' })
  created_by: UserEntity | null;

  @CreateDateColumn()
  created_at: Date;
}
