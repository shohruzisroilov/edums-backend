import { Column, Entity, JoinColumn, OneToOne, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import { EducationEntity } from '../../educations/entities/education.entity';

/**
 * An education's own choices, one row per education, created with the
 * defaults on first read. Messages to parents are off until the education
 * turns them on: they go out in its name.
 */
@Entity('education_settings')
export class EducationSettingsEntity {
  @PrimaryColumn({ type: 'uuid' })
  education_id: string;

  @OneToOne(() => EducationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'education_id' })
  education: EducationEntity;

  /** SMS to the parent when a student is marked absent today. */
  @Column({ type: 'boolean', default: false })
  notify_absence: boolean;

  /** SMS to debtors' parents once a month. */
  @Column({ type: 'boolean', default: false })
  notify_debtors: boolean;

  @UpdateDateColumn()
  updated_at: Date;
}
