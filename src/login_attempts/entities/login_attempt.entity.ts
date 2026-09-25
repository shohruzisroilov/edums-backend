import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

export type LoginScope = 'user' | 'super_admin';

/**
 * One failed login. Only failures are stored — enough to count them over a
 * sliding window — and a successful login deletes the phone's rows.
 */
@Entity('login_attempts')
@Index(['scope', 'phone_number', 'created_at'])
export class LoginAttemptEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** Which login endpoint: each has its own counter. */
  @Column({ type: 'varchar', length: 20 })
  scope: LoginScope;

  /** As typed, not validated: unknown numbers are counted too. */
  @Column({ type: 'varchar', length: 20 })
  phone_number: string;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;
}
