import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

/** The id of the one and only row: these settings belong to the whole platform. */
export const PLATFORM_SETTINGS_ID = 1;

export const DEFAULT_TRIAL_DAYS = 30;

/**
 * Business settings of the platform, edited by the super admin rather than
 * kept in .env, so that changing the trial or the payment details needs no
 * redeploy. The row is created with the defaults on first read.
 */
@Entity('platform_settings')
export class PlatformSettingsEntity {
  @PrimaryColumn({ type: 'int' })
  id: number;

  /** Free trial every new education starts with. */
  @Column({ type: 'int', default: DEFAULT_TRIAL_DAYS })
  trial_days: number;

  /** Shown on the billing page next to a pending payment request. */
  @Column({ type: 'text', default: '' })
  payment_instructions: string;

  @UpdateDateColumn()
  updated_at: Date;
}
