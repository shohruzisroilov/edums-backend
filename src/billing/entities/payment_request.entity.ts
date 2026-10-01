import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { EducationEntity } from '../../educations/entities/education.entity';
import { TariffEntity, numericTransformer } from '../../tariffs/entities/tariff.entity';
import { BillingPeriod } from '../../tariffs/utils/yearly';

export enum PaymentRequestStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  CANCELLED = 'cancelled',
}

/**
 * "We want this tariff" — made by an education, settled by the super admin
 * once the money has arrived. Approving it appends a paid subscription.
 *
 * This is the manual stand-in for Click/Payme: when those are integrated, a
 * provider callback does what the super admin's "approve" does today.
 *
 * The terms are copied at request time, so the price the customer saw is the
 * price they pay even if the tariff changes before the approval.
 */
@Entity('payment_requests')
@Index(['education_id', 'status'])
export class PaymentRequestEntity {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ format: 'uuid' })
  @Column({ type: 'uuid' })
  education_id: string;

  @ApiProperty({ type: () => EducationEntity })
  @ManyToOne(() => EducationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'education_id' })
  education: EducationEntity;

  @ApiProperty({ format: 'uuid', nullable: true })
  @Column({ type: 'uuid', nullable: true })
  tariff_id: string | null;

  @ManyToOne(() => TariffEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'tariff_id' })
  tariff: TariffEntity | null;

  @ApiProperty({ example: 'Standart' })
  @Column({ type: 'varchar', length: 100 })
  tariff_name: string;

  @ApiProperty({ example: 300000 })
  @Column({ type: 'numeric', precision: 12, scale: 2, transformer: numericTransformer })
  price: number;

  @ApiProperty({ example: 30 })
  @Column({ type: 'int' })
  duration_days: number;

  @ApiProperty({ example: 100, nullable: true })
  @Column({ name: 'max_students', type: 'int', nullable: true })
  max_students: number | null;

  @ApiProperty({
    enum: BillingPeriod,
    example: BillingPeriod.MONTH,
    description: 'year — yillik (365 kun, chegirmali narx)',
  })
  @Column({ type: 'enum', enum: BillingPeriod, default: BillingPeriod.MONTH })
  period: BillingPeriod;

  @ApiProperty({ enum: PaymentRequestStatus })
  @Column({
    type: 'enum',
    enum: PaymentRequestStatus,
    default: PaymentRequestStatus.PENDING,
  })
  status: PaymentRequestStatus;

  @ApiProperty({ format: 'uuid', nullable: true, description: 'Sorovni yuborgan foydalanuvchi' })
  @Column({ type: 'uuid', nullable: true })
  requested_by_id: string | null;

  @ApiProperty({ nullable: true, description: 'Rad etish sababi' })
  @Column({ type: 'text', nullable: true })
  note: string | null;

  @ApiProperty({ nullable: true })
  @Column({ type: 'timestamptz', nullable: true })
  reviewed_at: Date | null;

  @ApiProperty()
  @CreateDateColumn()
  created_at: Date;
}
