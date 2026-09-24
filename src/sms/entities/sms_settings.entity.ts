import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

export type SmsDriver = 'eskiz' | 'console';

export const SMS_DRIVERS: SmsDriver[] = ['eskiz', 'console'];

/** The id of the one and only row: the settings are global, not per education. */
export const SMS_SETTINGS_ID = 1;

/**
 * SMS provider settings, edited by the super admin instead of living in .env,
 * so the Eskiz account can be connected or changed without a redeploy.
 *
 * Never sent to the client as is: the password is stored encrypted and the
 * API exposes only whether one is set (see SmsSettingsDto).
 */
@Entity('sms_settings')
export class SmsSettingsEntity {
  @PrimaryColumn({ type: 'int' })
  id: number;

  @Column({ type: 'varchar', length: 10, default: 'console' })
  driver: SmsDriver;

  @Column({ type: 'varchar', length: 255, nullable: true })
  eskiz_email: string | null;

  /** AES-256-GCM, see utils/secret_box.ts. */
  @Column({ type: 'text', nullable: true })
  eskiz_password_encrypted: string | null;

  @Column({ type: 'varchar', length: 20, default: '4546' })
  eskiz_from: string;

  /** Must match a template approved in the Eskiz cabinet; `{code}` is the code. */
  @Column({ type: 'varchar', length: 500 })
  template: string;

  @UpdateDateColumn()
  updated_at: Date;
}
