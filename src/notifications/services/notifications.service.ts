import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, LessThan, Repository } from 'typeorm';
import { isUzbekMobile } from '../../common/constants';
import { businessDate, businessHour, businessMonth } from '../../common/utils/dates';
import { personName } from '../../common/utils/names';
import { EducationSettingsService } from '../../education_settings/services/education_settings.service';
import { EducationEntity, EducationStatus } from '../../educations/entities/education.entity';
import { GroupEntity } from '../../groups/entities/group.entity';
import { BalancesService } from '../../payments/services/balances.service';
import { notificationTemplates } from '../../sms/entities/sms_settings.entity';
import { SmsService } from '../../sms/services/sms.service';
import { SmsSettingsService } from '../../sms/services/sms_settings.service';
import { StudentEntity } from '../../students/entities/student.entity';
import { SubscriptionsService } from '../../subscriptions/services/subscriptions.service';
import { NotificationEntity, NotificationKind } from '../entities/notification.entity';

/** Days before the end of a subscription on which the education is reminded. */
export const SUBSCRIPTION_REMINDER_DAYS = [3, 1];

/** Day of the month debtors' parents are reminded on. */
export const DEBT_REMINDER_DAY = 5;

/** No automatic SMS before this hour (business time zone): people sleep. */
export const EARLIEST_SMS_HOUR = 10;

/** Kept about a year, then purged by the scheduler. */
const RETENTION_DAYS = 400;

/** `{name}` placeholders, as in the templates the super admin edits. */
function render(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

/** 400000 → "400 000", the way amounts are written in Uzbek texts. */
function formatAmount(amount: number): string {
  return Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/** 2026-10-05 → 05.10.2026 */
function formatDate(date: string): string {
  const [year, month, day] = date.split('-');

  return `${day}.${month}.${year}`;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @InjectRepository(NotificationEntity)
    private readonly notification_repository: Repository<NotificationEntity>,
    @InjectRepository(EducationEntity)
    private readonly education_repository: Repository<EducationEntity>,
    @InjectRepository(StudentEntity)
    private readonly student_repository: Repository<StudentEntity>,
    private readonly sms_service: SmsService,
    private readonly sms_settings_service: SmsSettingsService,
    private readonly education_settings_service: EducationSettingsService,
    private readonly subscriptions_service: SubscriptionsService,
    private readonly balances_service: BalancesService,
  ) {}

  /**
   * Parents of the students marked absent — only for today's lesson (a
   * correction to an old day is not news), only if the education asked.
   */
  async notifyAbsences(
    education_id: string,
    group: GroupEntity,
    student_ids: string[],
    date: string,
  ): Promise<number> {
    if (!student_ids.length || date !== businessDate()) {
      return 0;
    }

    const sms = await this.sms_settings_service.get();
    const settings = await this.education_settings_service.get(education_id);

    if (!sms.notifications_enabled || !settings.notify_absence) {
      return 0;
    }

    const [education, students] = await Promise.all([
      this.education_repository.findOneByOrFail({ id: education_id }),
      this.student_repository.findBy({ id: In(student_ids), education_id }),
    ]);

    let sent = 0;
    for (const student of students) {
      const phone_number = student.parent_phone ?? student.phone_number;
      if (!phone_number || !isUzbekMobile(phone_number)) continue;

      const delivered = await this.send({
        education_id,
        kind: 'absence',
        key: `absence:${student.id}:${group.id}:${date}`,
        phone_number,
        message: render(notificationTemplates(sms).absence, {
          education: education.name,
          student: personName(student),
          group: group.name,
          date: formatDate(date),
        }),
      });
      if (delivered) sent += 1;
    }

    return sent;
  }

  /** Educations whose subscription ends in 3 days, and again in 1. */
  async remindSubscriptions(now: Date = new Date()): Promise<number> {
    if (businessHour(now) < EARLIEST_SMS_HOUR) {
      return 0;
    }

    const sms = await this.sms_settings_service.get();
    if (!sms.notifications_enabled) {
      return 0;
    }

    const educations = await this.education_repository.find({
      where: { status: EducationStatus.ACTIVE },
      loadEagerRelations: false,
    });
    const statuses = await this.subscriptions_service.getStatuses(
      educations.map((education) => education.id),
      now,
    );

    let sent = 0;
    for (const education of educations) {
      const status = statuses.get(education.id);
      if (
        !status?.active ||
        !SUBSCRIPTION_REMINDER_DAYS.includes(status.days_left) ||
        !education.phone_number ||
        !isUzbekMobile(education.phone_number)
      ) {
        continue;
      }

      const delivered = await this.send({
        education_id: education.id,
        kind: 'subscription',
        key: `subscription:${education.id}:${businessDate(status.ends_at)}:${status.days_left}`,
        phone_number: education.phone_number,
        message: render(notificationTemplates(sms).subscription, {
          education: education.name,
          days: status.days_left,
        }),
      });
      if (delivered) sent += 1;
    }

    return sent;
  }

  /** On the 5th, from 10:00: every debtor of every education that asked for it. */
  async remindDebtors(now: Date = new Date()): Promise<number> {
    if (
      Number(businessDate(now).slice(8)) !== DEBT_REMINDER_DAY ||
      businessHour(now) < EARLIEST_SMS_HOUR
    ) {
      return 0;
    }

    const sms = await this.sms_settings_service.get();
    if (!sms.notifications_enabled) {
      return 0;
    }

    const education_ids = await this.education_settings_service.findWithDebtReminders();
    const educations = education_ids.length
      ? await this.education_repository.find({
          where: { id: In(education_ids), status: EducationStatus.ACTIVE },
          loadEagerRelations: false,
        })
      : [];
    const month = businessMonth(now);
    // The platform pays for these messages: an education whose subscription
    // has run out gets none, as it gets nothing else until it pays.
    const statuses = await this.subscriptions_service.getStatuses(
      educations.map((education) => education.id),
      now,
    );

    let sent = 0;
    for (const education of educations) {
      if (!statuses.get(education.id)?.active) continue;

      for (const debtor of await this.balances_service.allDebtors(education.id)) {
        const phone_number = debtor.student.parent_phone ?? debtor.student.phone_number;
        if (!phone_number || !isUzbekMobile(phone_number)) continue;

        const delivered = await this.send({
          education_id: education.id,
          kind: 'debt',
          key: `debt:${debtor.student.id}:${debtor.group.id}:${month}`,
          phone_number,
          message: render(notificationTemplates(sms).debt, {
            education: education.name,
            student: personName(debtor.student),
            group: debtor.group.name,
            amount: formatAmount(debtor.debt),
          }),
        });
        if (delivered) sent += 1;
      }
    }

    return sent;
  }

  async purgeExpired(): Promise<number> {
    const { affected } = await this.notification_repository.delete({
      created_at: LessThan(new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000)),
    });

    return affected ?? 0;
  }

  /**
   * Claims the key, then sends. False when the key was already taken — the
   * message went (or was tried) before — or when sending failed.
   */
  private async send(input: {
    education_id: string | null;
    kind: NotificationKind;
    key: string;
    phone_number: string;
    message: string;
  }): Promise<boolean> {
    const claimed = await this.notification_repository
      .createQueryBuilder()
      .insert()
      .values({ ...input, status: 'pending' })
      .orIgnore()
      .returning(['id'])
      .execute();

    const id: string | undefined = claimed.raw[0]?.id;
    if (!id) {
      return false;
    }

    try {
      await this.sms_service.sendMessage(input.phone_number, input.message);
      await this.notification_repository.update(id, { status: 'sent', sent_at: new Date() });

      return true;
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Notification ${input.key} failed: ${reason}`);
      await this.notification_repository.update(id, { status: 'failed', error: reason });

      return false;
    }
  }
}
