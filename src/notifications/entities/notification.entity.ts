import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

export type NotificationKind = 'subscription' | 'debt' | 'absence';

export type NotificationStatus = 'pending' | 'sent' | 'failed';

/**
 * An automatic SMS. The row is written *before* sending, under a key that
 * names the occasion (`debt:<student>:<group>:2026-10`); a second attempt at
 * the same occasion — another instance, a restart, the next tick — finds the
 * key taken and sends nothing. A failed send is recorded, not retried.
 */
@Entity('notifications')
@Index(['education_id', 'created_at'])
export class NotificationEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', nullable: true })
  education_id: string | null;

  @Column({ type: 'varchar', length: 20 })
  kind: NotificationKind;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 200 })
  key: string;

  @Column({ type: 'varchar', length: 20 })
  phone_number: string;

  @Column({ type: 'text' })
  message: string;

  @Column({ type: 'varchar', length: 10, default: 'pending' })
  status: NotificationStatus;

  @Column({ type: 'text', nullable: true })
  error: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @Column({ type: 'timestamptz', nullable: true })
  sent_at: Date | null;
}
