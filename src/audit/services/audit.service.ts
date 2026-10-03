import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, Repository } from 'typeorm';
import { PaginatedResult, paginated } from '../../common/dtos/pagination.dto';
import { ActorAccess } from '../../common/types/auth.types';
import { businessTimeZone } from '../../common/utils/dates';
import { UserEntity } from '../../users/entities/user.entity';
import { AuditAction, entityTypeOf } from '../audit.actions';
import { AuditLogResponseDto, ListAuditLogsDto } from '../dtos/audit.dto';
import { AuditLogEntity } from '../entities/audit_log.entity';

/** Kept for a year; older records are purged by the scheduler. */
export const AUDIT_RETENTION_DAYS = 365;

interface AuditEntry {
  action: AuditAction;
  entity_id?: string | null;
  summary: string;
  details?: object | null;
}

/** An education user (their education is taken from the access) or the super admin. */
export type AuditActor =
  { access: ActorAccess } | { super_admin_id: string; education_id: string | null };

interface AuditRow {
  id: string;
  actor_type: 'user' | 'super_admin';
  actor_id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  summary: string;
  details: Record<string, unknown> | null;
  created_at: Date;
  first_name: string | null;
  last_name: string | null;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(
    @InjectRepository(AuditLogEntity)
    private readonly audit_repository: Repository<AuditLogEntity>,
  ) {}

  /**
   * Written after the action has succeeded. A failure here is logged and
   * swallowed: the action is already done, and answering 500 for it would
   * tell the user it was not.
   */
  async record(actor: AuditActor, entry: AuditEntry): Promise<void> {
    try {
      await this.audit_repository.insert({
        education_id: 'access' in actor ? actor.access.education_id : actor.education_id,
        actor_type: 'access' in actor ? 'user' : 'super_admin',
        actor_id: 'access' in actor ? actor.access.user_id : actor.super_admin_id,
        action: entry.action,
        entity_type: entityTypeOf(entry.action),
        entity_id: entry.entity_id ?? null,
        summary: entry.summary.slice(0, 300),
        details: sanitize(entry.details),
      });
    } catch (error) {
      this.logger.error(
        `Audit record ${entry.action} failed`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  async findAll(
    query: ListAuditLogsDto,
    education_id: string,
  ): Promise<PaginatedResult<AuditLogResponseDto>> {
    const qb = this.audit_repository
      .createQueryBuilder('log')
      .leftJoin(UserEntity, 'u', "u.id = log.actor_id AND log.actor_type = 'user'")
      // Soft-deleted users too: "who deleted this" must still have an answer.
      .withDeleted()
      .where('log.education_id = :education_id', { education_id });

    if (query.entity_type) {
      qb.andWhere('log.entity_type = :entity_type', { entity_type: query.entity_type });
    }
    if (query.action) qb.andWhere('log.action = :action', { action: query.action });
    if (query.entity_id) qb.andWhere('log.entity_id = :entity_id', { entity_id: query.entity_id });
    if (query.actor_id) qb.andWhere('log.actor_id = :actor_id', { actor_id: query.actor_id });
    // Dates are the business day; created_at is a timestamp.
    if (query.from) {
      qb.andWhere(`CAST(log.created_at AT TIME ZONE '${businessTimeZone()}' AS date) >= :from`, {
        from: query.from,
      });
    }
    if (query.to) {
      qb.andWhere(`CAST(log.created_at AT TIME ZONE '${businessTimeZone()}' AS date) <= :to`, {
        to: query.to,
      });
    }

    const count = await qb.getCount();
    const rows = await qb
      .select([
        'log.id AS id',
        'log.actor_type AS actor_type',
        'log.actor_id AS actor_id',
        'log.action AS action',
        'log.entity_type AS entity_type',
        'log.entity_id AS entity_id',
        'log.summary AS summary',
        'log.details AS details',
        'log.created_at AS created_at',
        'u.first_name AS first_name',
        'u.last_name AS last_name',
      ])
      .orderBy('log.created_at', 'DESC')
      .limit(query.limit)
      .offset(query.offset)
      .getRawMany<AuditRow>();

    return paginated(rows.map(toResponse), count, query);
  }

  async purgeExpired(): Promise<number> {
    const { affected } = await this.audit_repository.delete({
      created_at: LessThan(new Date(Date.now() - AUDIT_RETENTION_DAYS * 24 * 60 * 60 * 1000)),
    });

    return affected ?? 0;
  }
}

/** Nothing secret goes into the log, whatever the caller passed in. */
function sanitize(details: object | null | undefined): Record<string, unknown> | null {
  if (!details) {
    return null;
  }

  const clean = Object.fromEntries(
    Object.entries(details).filter(
      ([key, value]) => value !== undefined && !key.toLowerCase().includes('password'),
    ),
  );

  return Object.keys(clean).length ? clean : null;
}

function toResponse(row: AuditRow): AuditLogResponseDto {
  return {
    id: row.id,
    actor: {
      type: row.actor_type,
      id: row.actor_id,
      name:
        row.actor_type === 'super_admin'
          ? 'Super admin'
          : `${row.last_name ?? ''} ${row.first_name ?? ''}`.trim() || '—',
    },
    action: row.action,
    entity_type: row.entity_type,
    entity_id: row.entity_id,
    summary: row.summary,
    details: row.details,
    created_at: row.created_at,
  };
}
