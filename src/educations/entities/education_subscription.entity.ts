import { ApiProperty } from '@nestjs/swagger';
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
import { TariffEntity } from '../../tariffs/entities/tariff.entity';
import { EducationEntity } from './education.entity';

/**
 * Why a subscription stopped being the current one. Not whether it is still
 * valid — that is `ends_at` against now, and an `active` row whose ends_at has
 * passed simply means the organisation is out of subscription.
 */
export enum SubscriptionStatus {
  /** The plan the organisation is on right now. At most one per education. */
  ACTIVE = 'active',
  /** Superseded because a different tariff was assigned. */
  REPLACED = 'replaced',
  /** The tariff was removed without a replacement. */
  CANCELLED = 'cancelled',
}

/**
 * One subscription period. Rows are never updated in place beyond being
 * closed and never deleted: this table *is* the billing history.
 *
 * The tariff terms are copied in rather than read through `tariff_id`. A
 * tariff is an editable price list, so a later edit to it would otherwise
 * rewrite what every past period cost — the reference is kept for grouping
 * and reporting, the snapshot is what actually applied.
 */
@Entity('education_subscriptions')
@Index(['education_id', 'status'])
export class EducationSubscriptionEntity {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ format: 'uuid' })
  @Column({ type: 'uuid' })
  education_id: string;

  @ManyToOne(() => EducationEntity, (education) => education.subscriptions, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'education_id' })
  education: EducationEntity;

  // SET NULL, not CASCADE: a hard-deleted tariff must not take the history of
  // what organisations paid with it. The snapshot below survives either way.
  @ApiProperty({ format: 'uuid', nullable: true, description: 'Manba tarif, faqat havola uchun' })
  @Column({ type: 'uuid', nullable: true })
  tariff_id: string | null;

  @ApiProperty({ type: () => TariffEntity, nullable: true })
  @ManyToOne(() => TariffEntity, (tariff) => tariff.subscriptions, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'tariff_id' })
  tariff: TariffEntity | null;

  @ApiProperty({ example: 'Standard', description: 'Biriktirilgan paytdagi tarif nomi' })
  @Column({ type: 'varchar', length: 100 })
  tariff_name: string;

  // numeric maps to string in the pg driver; the transformer keeps the API
  // contract numeric instead of leaking that detail to clients.
  @ApiProperty({ example: 500000, description: 'Biriktirilgan paytdagi narx, so‘mda' })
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

  @ApiProperty({ example: 30 })
  @Column({ type: 'int' })
  duration_days: number;

  @ApiProperty({ example: 500, nullable: true, description: 'null = cheksiz' })
  @Column({ type: 'int', nullable: true })
  max_students: number | null;

  @ApiProperty({ example: 50, nullable: true, description: 'null = cheksiz' })
  @Column({ type: 'int', nullable: true })
  max_teachers: number | null;

  @ApiProperty()
  @Column({ type: 'timestamptz' })
  starts_at: Date;

  @ApiProperty({ description: 'Shu sanadan keyin obuna amal qilmaydi' })
  @Column({ type: 'timestamptz' })
  ends_at: Date;

  @ApiProperty({ enum: SubscriptionStatus, example: SubscriptionStatus.ACTIVE })
  @Column({ type: 'enum', enum: SubscriptionStatus, default: SubscriptionStatus.ACTIVE })
  status: SubscriptionStatus;

  @ApiProperty()
  @CreateDateColumn()
  created_at: Date;

  @ApiProperty()
  @UpdateDateColumn()
  updated_at: Date;
}
