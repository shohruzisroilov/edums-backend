import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

export type SmsDriver = 'eskiz' | 'devsms' | 'console';

export const SMS_DRIVERS: SmsDriver[] = ['eskiz', 'devsms', 'console'];

export type NotificationChannel = 'telegram_first' | 'sms_first' | 'telegram_only' | 'sms_only';
export const NOTIFICATION_CHANNELS: NotificationChannel[] = [
  'telegram_first',
  'sms_first',
  'telegram_only',
  'sms_only',
];

/** The id of the one and only row: the settings are global, not per education. */
export const SMS_SETTINGS_ID = 1;

/**
 * Texts of the automatic messages. Like the code template, each must match a
 * template approved in the Eskiz cabinet, or Eskiz refuses to send it.
 */
export const DEFAULT_SUBSCRIPTION_TEMPLATE =
  'EDUMS: {education} obunasi {days} kundan keyin tugaydi. Davom etish uchun tarif tanlang.';
export const DEFAULT_DEBT_TEMPLATE =
  "{education}: {student} {group} guruhi bo'yicha {amount} so'm qarzdor. Iltimos, to'lovni amalga oshiring.";
export const DEFAULT_ABSENCE_TEMPLATE =
  '{education}: {student} bugun ({date}) {group} darsiga kelmadi.';

/** The texts actually used: the stored ones, or the defaults where none is stored. */
export function notificationTemplates(settings: SmsSettingsEntity) {
  return {
    subscription: settings.subscription_template ?? DEFAULT_SUBSCRIPTION_TEMPLATE,
    debt: settings.debt_template ?? DEFAULT_DEBT_TEMPLATE,
    absence: settings.absence_template ?? DEFAULT_ABSENCE_TEMPLATE,
  };
}

/**
 * SMS & Telegram provider settings, edited by the super admin instead of living in .env,
 * so the Eskiz, DevSMS or Telegram account can be connected or changed without a redeploy.
 *
 * Never sent to the client as is: the password and tokens are stored encrypted and the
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

  /** AES-256-GCM, see utils/secret_box.ts. DevSMS API Bearer token. */
  @Column({ type: 'text', nullable: true })
  devsms_token_encrypted: string | null;

  @Column({ type: 'varchar', length: 20, default: '4546' })
  devsms_from: string;

  /** AES-256-GCM, see utils/secret_box.ts. Telegram Bot Token. */
  @Column({ type: 'text', nullable: true })
  telegram_bot_token_encrypted: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  telegram_bot_username: string | null;

  @Column({ type: 'boolean', default: false })
  telegram_enabled: boolean;

  @Column({ type: 'varchar', length: 20, default: 'telegram_first' })
  notification_channel: NotificationChannel;

  /** Must match a template approved in the provider cabinet; `{code}` is the code. */
  @Column({ type: 'varchar', length: 500 })
  template: string;

  /**
   * Master switch for the automatic messages (reminders, absences). They cost
   * the platform money; the codes for sign-up and password reset are not
   * affected.
   */
  @Column({ type: 'boolean', default: true })
  notifications_enabled: boolean;

  /*
   * The automatic messages' texts. NULL means the default above — kept in
   * code, not as a column DEFAULT: TypeORM writes a column default into the
   * DDL unescaped, and the Uzbek texts are full of apostrophes.
   */

  /** {education}, {days} */
  @Column({ type: 'varchar', length: 500, nullable: true })
  subscription_template: string | null;

  /** {education}, {student}, {group}, {amount} */
  @Column({ type: 'varchar', length: 500, nullable: true })
  debt_template: string | null;

  /** {education}, {student}, {group}, {date} */
  @Column({ type: 'varchar', length: 500, nullable: true })
  absence_template: string | null;

  @UpdateDateColumn()
  updated_at: Date;
}
