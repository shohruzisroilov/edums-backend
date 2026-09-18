import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { EducationCenterEntity } from '../../education_centers/entities/education_center.entity';
import { UploadEntity } from '../../uploads/entities/upload.entity';
import { EducationSubscriptionEntity } from './education_subscription.entity';

export enum EducationStatus {
  ACTIVE = 'active',
  SUSPENDED = 'suspended',
  INACTIVE = 'inactive',
}

/**
 * The tenant: one organisation, one subscription, one brand. Physical
 * locations live in `education_centers` — an education always has at least
 * one of them and may have many.
 */
@Entity('educations')
export class EducationEntity {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ example: 'EDU Group' })
  @Column({ type: 'varchar', length: 150 })
  name: string;

  @Index({ unique: true })
  @ApiProperty({ example: '+998901112233' })
  @Column({ type: 'varchar', length: 20, unique: true })
  phone_number: string;

  @ApiProperty({ format: 'uuid', nullable: true, description: 'uploads jadvalidagi yozuv' })
  @Column({ type: 'uuid', nullable: true })
  logo_id: string | null;

  @ApiProperty({ type: () => UploadEntity, nullable: true })
  @ManyToOne(() => UploadEntity, { nullable: true, eager: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'logo_id' })
  logo: UploadEntity | null;

  @ApiProperty({ enum: EducationStatus, example: EducationStatus.ACTIVE })
  @Column({ type: 'enum', enum: EducationStatus, default: EducationStatus.ACTIVE })
  status: EducationStatus;

  // The subscription is bought once per organisation and covers every one of
  // its centers. It is a table rather than a pair of columns here so that
  // switching plans, or editing a tariff, cannot rewrite what came before.
  @OneToMany(() => EducationSubscriptionEntity, (subscription) => subscription.education)
  subscriptions: EducationSubscriptionEntity[];

  /**
   * The `active` row out of `subscriptions`, filled in by the service rather
   * than stored: keeping a copy on this table would be a second place for the
   * same fact to live, and the two would drift. Null means never subscribed.
   * Whether it is still valid is `ends_at` against now.
   */
  @ApiProperty({
    type: () => EducationSubscriptionEntity,
    nullable: true,
    description: 'Joriy obuna; amal qilishi ends_at bilan aniqlanadi',
  })
  current_subscription?: EducationSubscriptionEntity | null;

  @ApiProperty({ type: () => [EducationCenterEntity] })
  @OneToMany(() => EducationCenterEntity, (center) => center.education)
  centers: EducationCenterEntity[];

  @ApiProperty()
  @CreateDateColumn()
  created_at: Date;

  @ApiProperty()
  @UpdateDateColumn()
  updated_at: Date;

  @ApiProperty({ nullable: true })
  @DeleteDateColumn()
  deleted_at: Date | null;
}
