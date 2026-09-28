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

export enum SubscriptionKind {
  TRIAL = 'trial',
  PAID = 'paid',
}

/**
 * One period during which an education may use the system: the free trial,
 * or a paid tariff. Periods are never edited — buying again appends a new
 * one that starts where the last one ends — so this table is also the
 * payment history.
 *
 * The tariff's terms are copied in: editing or deleting the tariff later must
 * not change what this period was sold for.
 */
@Entity('subscriptions')
@Index(['education_id', 'ends_at'])
export class SubscriptionEntity {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ format: 'uuid' })
  @Column({ type: 'uuid' })
  education_id: string;

  @ManyToOne(() => EducationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'education_id' })
  education: EducationEntity;

  @ApiProperty({ enum: SubscriptionKind })
  @Column({ type: 'enum', enum: SubscriptionKind, enumName: 'subscriptions_kind_enum' })
  kind: SubscriptionKind;

  @ApiProperty({ format: 'uuid', nullable: true, description: 'Trial uchun null' })
  @Column({ type: 'uuid', nullable: true })
  tariff_id: string | null;

  @ManyToOne(() => TariffEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'tariff_id' })
  tariff: TariffEntity | null;

  @ApiProperty({ example: 'Standart', nullable: true, description: 'Trial uchun null' })
  @Column({ type: 'varchar', length: 100, nullable: true })
  tariff_name: string | null;

  @ApiProperty({ example: 300000 })
  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    default: 0,
    transformer: numericTransformer,
  })
  price: number;

  @ApiProperty({ example: 100, nullable: true, description: 'null — cheksiz' })
  @Column({ name: 'max_students', type: 'int', nullable: true })
  max_students: number | null;

  @ApiProperty()
  @Column({ type: 'timestamptz' })
  starts_at: Date;

  @ApiProperty()
  @Column({ type: 'timestamptz' })
  ends_at: Date;

  @ApiProperty()
  @CreateDateColumn()
  created_at: Date;
}
