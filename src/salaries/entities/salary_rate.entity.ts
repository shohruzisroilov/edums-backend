import { Column, Entity, JoinColumn, OneToOne, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import { numericTransformer } from '../../tariffs/entities/tariff.entity';
import { UserEntity } from '../../users/entities/user.entity';

export enum SalaryRateType {
  /** A set amount per month. */
  FIXED = 'fixed',
  /** A share of what the teacher's groups paid in the month. */
  PERCENT = 'percent',
  /** An amount per student in the teacher's groups during the month. */
  PER_STUDENT = 'per_student',
}

/** How one account is paid. At most one rate per account. */
@Entity('salary_rates')
export class SalaryRateEntity {
  @PrimaryColumn({ type: 'uuid' })
  user_id: string;

  @OneToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: UserEntity;

  @Column({ type: 'uuid' })
  education_id: string;

  @Column({ type: 'enum', enum: SalaryRateType, enumName: 'salary_rates_type_enum' })
  type: SalaryRateType;

  /** So'm for fixed and per_student, percent (0–100) for percent. */
  @Column({ type: 'numeric', precision: 12, scale: 2, transformer: numericTransformer })
  value: number;

  @UpdateDateColumn()
  updated_at: Date;
}
