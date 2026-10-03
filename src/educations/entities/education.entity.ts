import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { SubscriptionStatusDto } from '../../subscriptions/dtos/subscription.dto';
import { UploadEntity } from '../../uploads/entities/upload.entity';

export enum EducationStatus {
  ACTIVE = 'active',
  SUSPENDED = 'suspended',
  INACTIVE = 'inactive',
}

/**
 * The tenant: one education centre as a customer of the system. Every user
 * and every role belongs to exactly one of these, and nothing inside one is
 * visible from another. Anything but `active` locks all of its users out.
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
  @Column({
    type: 'enum',
    enum: EducationStatus,
    default: EducationStatus.ACTIVE,
  })
  status: EducationStatus;

  /** Filled in by EducationsService for the super admin, not stored. */
  @ApiProperty({ type: () => SubscriptionStatusDto, required: false })
  subscription?: SubscriptionStatusDto;

  @ApiProperty({ example: 'Asia/Tashkent' })
  @Column({ type: 'varchar', length: 50, default: 'Asia/Tashkent' })
  timezone: string;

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
