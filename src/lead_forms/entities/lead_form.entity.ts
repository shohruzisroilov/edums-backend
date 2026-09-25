import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { EducationEntity } from '../../educations/entities/education.entity';

/**
 * The education's form on its own website: whoever knows the key can add a
 * lead to it, and nothing else. The key sits in the site's page source, so it
 * is an address rather than a secret — replacing it is how a leaked or abused
 * one is shut off. No row means the form is off.
 */
@Entity('lead_forms')
export class LeadFormEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** One form per education — unique through the one-to-one below. */
  @Column({ type: 'uuid' })
  education_id: string;

  @OneToOne(() => EducationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'education_id' })
  education: EducationEntity;

  @Column({ type: 'varchar', length: 32, unique: true })
  key: string;

  @CreateDateColumn()
  created_at: Date;

  /** When the current key was issued. */
  @UpdateDateColumn()
  updated_at: Date;
}
