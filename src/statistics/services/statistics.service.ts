import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Repository } from 'typeorm';
import {
  EducationCenterEntity,
  EducationCenterStatus,
} from '../../education_centers/entities/education_center.entity';
import { EducationEntity, EducationStatus } from '../../educations/entities/education.entity';
import {
  EducationSubscriptionEntity,
  SubscriptionStatus,
} from '../../educations/entities/education_subscription.entity';
import { TariffEntity } from '../../tariffs/entities/tariff.entity';
import { StudentEntity, StudentStatus } from '../../students/entities/student.entity';
import { UserService } from '../../users/services/users.service';

const EXPIRING_SOON_DAYS = 7;

@Injectable()
export class StatisticsService {
  constructor(
    @InjectRepository(EducationEntity)
    private readonly education_repository: Repository<EducationEntity>,
    @InjectRepository(EducationSubscriptionEntity)
    private readonly subscription_repository: Repository<EducationSubscriptionEntity>,
    @InjectRepository(EducationCenterEntity)
    private readonly center_repository: Repository<EducationCenterEntity>,
    @InjectRepository(TariffEntity)
    private readonly tariff_repository: Repository<TariffEntity>,
    @InjectRepository(StudentEntity)
    private readonly student_repository: Repository<StudentEntity>,
    private readonly user_service: UserService,
  ) {}

  async getSystemStatistics() {
    const expiry_threshold = new Date();
    expiry_threshold.setDate(expiry_threshold.getDate() + EXPIRING_SOON_DAYS);

    // Independent counts, so they run concurrently rather than in sequence.
    const [
      educations_total,
      educations_active,
      educations_suspended,
      educations_inactive,
      centers_total,
      centers_active,
      centers_suspended,
      centers_inactive,
      tariffs_total,
      tariffs_active,
      users_by_role,
      students_total,
      students_active,
      educations_by_tariff,
      expiring_soon,
      recent_educations,
    ] = await Promise.all([
      this.education_repository.count(),
      this.education_repository.count({ where: { status: EducationStatus.ACTIVE } }),
      this.education_repository.count({ where: { status: EducationStatus.SUSPENDED } }),
      this.education_repository.count({ where: { status: EducationStatus.INACTIVE } }),
      this.center_repository.count(),
      this.center_repository.count({ where: { status: EducationCenterStatus.ACTIVE } }),
      this.center_repository.count({ where: { status: EducationCenterStatus.SUSPENDED } }),
      this.center_repository.count({ where: { status: EducationCenterStatus.INACTIVE } }),
      this.tariff_repository.count(),
      this.tariff_repository.count({ where: { is_active: true } }),
      this.user_service.countByRole(),
      this.student_repository.count(),
      this.student_repository.count({ where: { status: StudentStatus.ACTIVE } }),
      this.countEducationsByTariff(),
      this.subscription_repository.count({
        where: {
          status: SubscriptionStatus.ACTIVE,
          // Between, not two chained operators: `a && b` would silently
          // discard the lower bound and count already-expired ones too.
          ends_at: Between(new Date(), expiry_threshold),
        },
      }),
      this.education_repository.find({
        order: { created_at: 'DESC' },
        take: 5,
        select: { id: true, name: true, status: true, created_at: true },
      }),
    ]);

    const users_total = Object.values(users_by_role).reduce((sum, n) => sum + n, 0);

    return {
      success: true,
      data: {
        educations: {
          total: educations_total,
          active: educations_active,
          suspended: educations_suspended,
          inactive: educations_inactive,
        },
        education_centers: {
          total: centers_total,
          active: centers_active,
          suspended: centers_suspended,
          inactive: centers_inactive,
          // Averaged over organisations, this is the number the two-level
          // model exists to make visible.
          average_per_education: educations_total
            ? Number((centers_total / educations_total).toFixed(2))
            : 0,
        },
        tariffs: {
          total: tariffs_total,
          active: tariffs_active,
          inactive: tariffs_total - tariffs_active,
        },
        users: {
          total: users_total,
          by_role: users_by_role,
        },
        students: {
          total: students_total,
          active: students_active,
        },
        subscriptions: {
          expiring_within_days: EXPIRING_SOON_DAYS,
          expiring_soon: expiring_soon,
        },
        educations_by_tariff,
        recent_educations,
        generated_at: new Date().toISOString(),
      },
    };
  }

  /**
   * Grouped on the name recorded on the subscription, not on the tariff row:
   * a tariff renamed today must not relabel the periods sold under the old
   * name. Organisations with no running subscription are counted separately.
   */
  private async countEducationsByTariff(): Promise<Array<{ tariff_name: string; count: number }>> {
    const [rows, without_subscription]: [Array<{ tariff_name: string; count: string }>, number] =
      await Promise.all([
        this.subscription_repository
          .createQueryBuilder('subscription')
          .select('subscription.tariff_name', 'tariff_name')
          .addSelect('COUNT(subscription.id)', 'count')
          .where('subscription.status = :active', { active: SubscriptionStatus.ACTIVE })
          .groupBy('subscription.tariff_name')
          .orderBy('COUNT(subscription.id)', 'DESC')
          .getRawMany(),
        this.education_repository
          .createQueryBuilder('education')
          .leftJoin('education.subscriptions', 'subscription', 'subscription.status = :active', {
            active: SubscriptionStatus.ACTIVE,
          })
          .where('subscription.id IS NULL')
          .getCount(),
      ]);

    const counts = rows.map((row) => ({
      tariff_name: row.tariff_name,
      count: Number(row.count),
    }));

    return without_subscription
      ? [...counts, { tariff_name: 'no_tariff', count: without_subscription }]
      : counts;
  }
}
