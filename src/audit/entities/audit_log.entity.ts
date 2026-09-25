import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { TokenType } from '../../common/types/auth.types';

/**
 * Who did what, and when. Written after an action has succeeded; never
 * edited. No foreign keys on purpose: the record must outlive whatever it
 * describes — a deleted payment is exactly what someone will ask about.
 *
 * The actor's name is not copied in; it is joined from users/super_admins on
 * read (soft-deleted users included), so a later rename shows the new name.
 */
@Entity('audit_logs')
@Index(['education_id', 'created_at'])
export class AuditLogEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** NULL for platform-wide super admin actions. */
  @Column({ type: 'uuid', nullable: true })
  education_id: string | null;

  @Column({ type: 'varchar', length: 20 })
  actor_type: TokenType;

  @Column({ type: 'uuid' })
  actor_id: string;

  @Column({ type: 'varchar', length: 50 })
  action: string;

  /** The part of `action` before the dot, kept separately to filter on. */
  @Column({ type: 'varchar', length: 30 })
  entity_type: string;

  @Column({ type: 'uuid', nullable: true })
  entity_id: string | null;

  /** What the entity was called at the time — a name, a group, a date. */
  @Column({ type: 'varchar', length: 300 })
  summary: string;

  /** The request's fields (passwords removed), an amount, a count. */
  @Column({ type: 'jsonb', nullable: true })
  details: Record<string, unknown> | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;
}
