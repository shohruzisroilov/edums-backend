import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/** What a code proves the phone for. A code sent for one is useless for the other. */
export type SmsCodePurpose = 'register' | 'password_reset';

/**
 * A one-time code sent by SMS to prove a phone number belongs to the person
 * typing it. Only a hash is stored: a leaked table must not let anyone finish
 * someone else's registration or take over their account.
 */
@Entity('sms_codes')
@Index(['phone_number', 'created_at'])
export class SmsCodeEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 20 })
  phone_number: string;

  @Column({ type: 'varchar', length: 20, default: 'register' })
  purpose: SmsCodePurpose;

  /** sha256 of the code. */
  @Column({ type: 'varchar', length: 64 })
  code_hash: string;

  /** Wrong guesses so far; the code dies after MAX_ATTEMPTS. */
  @Column({ type: 'int', default: 0 })
  attempts: number;

  @Column({ type: 'timestamptz' })
  expires_at: Date;

  @Column({ type: 'timestamptz', nullable: true })
  consumed_at: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;
}
