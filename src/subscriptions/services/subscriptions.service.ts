import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, MoreThan, Repository } from 'typeorm';
import { PlatformSettingsService } from '../../platform_settings/services/platform_settings.service';
import { SubscriptionEntity, SubscriptionKind } from '../entities/subscription.entity';
import { SubscriptionStatusDto } from '../dtos/subscription.dto';

const DAY_MS = 24 * 60 * 60 * 1000;

/** The terms a paid period is opened with, copied from a tariff. */
export interface PaidTerms {
  tariff_id: string | null;
  tariff_name: string;
  price: number;
  duration_days: number;
  max_students: number | null;
}

@Injectable()
export class SubscriptionsService {
  constructor(
    @InjectRepository(SubscriptionEntity)
    private readonly subscription_repository: Repository<SubscriptionEntity>,
    private readonly platform_settings_service: PlatformSettingsService,
  ) {}

  /**
   * Opens the free trial, as long as the super admin has set it at this
   * moment. Takes the caller's EntityManager so it lands in the same
   * transaction as the education it belongs to.
   */
  async startTrial(manager: EntityManager, education_id: string): Promise<SubscriptionEntity> {
    const repository = manager.getRepository(SubscriptionEntity);
    const { trial_days } = await this.platform_settings_service.get();
    const starts_at = new Date();

    return repository.save(
      repository.create({
        education_id,
        kind: SubscriptionKind.TRIAL,
        tariff_id: null,
        tariff_name: null,
        price: 0,
        max_students: null,
        starts_at,
        ends_at: new Date(starts_at.getTime() + trial_days * DAY_MS),
      }),
    );
  }

  /**
   * Appends a paid period. It starts where the last period ends, so paying
   * early — during the trial, or before a paid month runs out — never loses
   * the days already paid for.
   */
  async addPaid(
    manager: EntityManager,
    education_id: string,
    terms: PaidTerms,
  ): Promise<SubscriptionEntity> {
    const repository = manager.getRepository(SubscriptionEntity);
    const now = new Date();

    const last = await repository.findOne({
      where: { education_id },
      order: { ends_at: 'DESC' },
    });
    const starts_at = last && last.ends_at > now ? last.ends_at : now;

    return repository.save(
      repository.create({
        education_id,
        kind: SubscriptionKind.PAID,
        tariff_id: terms.tariff_id,
        tariff_name: terms.tariff_name,
        price: terms.price,
        max_students: terms.max_students,
        starts_at,
        ends_at: new Date(starts_at.getTime() + terms.duration_days * DAY_MS),
      }),
    );
  }

  async getStatus(education_id: string): Promise<SubscriptionStatusDto> {
    const now = new Date();
    const upcoming = await this.subscription_repository.find({
      where: { education_id, ends_at: MoreThan(now) },
      order: { starts_at: 'ASC' },
    });

    return toStatus(upcoming, now);
  }

  /** getStatus for a whole page of educations in one query. */
  async getStatuses(
    education_ids: string[],
    now: Date = new Date(),
  ): Promise<Map<string, SubscriptionStatusDto>> {
    const upcoming = education_ids.length
      ? await this.subscription_repository.find({
          where: { education_id: In(education_ids), ends_at: MoreThan(now) },
          order: { starts_at: 'ASC' },
        })
      : [];

    return new Map(
      education_ids.map((id) => [
        id,
        toStatus(
          upcoming.filter((period) => period.education_id === id),
          now,
        ),
      ]),
    );
  }

  /** Every period, newest first — the education's history. */
  findHistory(education_id: string): Promise<SubscriptionEntity[]> {
    return this.subscription_repository.find({
      where: { education_id },
      order: { starts_at: 'DESC' },
    });
  }
}

/**
 * `upcoming`: every period that has not ended yet, oldest first. The first one
 * that has started is the current one; the last one says how long access
 * lasts, paid-ahead periods included.
 */
function toStatus(upcoming: SubscriptionEntity[], now: Date): SubscriptionStatusDto {
  const current = upcoming.find((period) => period.starts_at <= now) ?? null;
  const last = upcoming[upcoming.length - 1] ?? null;

  if (!current || !last) {
    return {
      active: false,
      kind: null,
      tariff_name: null,
      ends_at: null,
      days_left: 0,
      max_students: null,
      max_users: null,
    };
  }

  // If a paid subscription has been purchased/queued, its terms take precedence
  // over a free trial immediately, and any upgrade applies right away.
  const paidPeriods = upcoming.filter((period) => period.kind === SubscriptionKind.PAID);
  const latestPaid = paidPeriods[paidPeriods.length - 1] ?? null;

  let effective = current;
  if (latestPaid) {
    if (current.kind === SubscriptionKind.TRIAL) {
      // Center was on trial but has purchased a paid plan: paid terms apply immediately
      effective = latestPaid;
    } else if (
      // Center upgraded to unlimited or a higher student cap
      latestPaid.max_students === null ||
      (current.max_students !== null && latestPaid.max_students > current.max_students)
    ) {
      effective = latestPaid;
    }
  }

  return {
    active: true,
    kind: effective.kind,
    tariff_name: effective.tariff_name,
    ends_at: last.ends_at,
    days_left: Math.ceil((last.ends_at.getTime() - now.getTime()) / DAY_MS),
    max_students: effective.max_students,
    max_users: null,
  };
}
