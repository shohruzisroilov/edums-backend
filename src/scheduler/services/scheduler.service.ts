import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { AuditService } from '../../audit/services/audit.service';
import { SmsCodesService } from '../../auth/services/sms_codes.service';
import { getNodeEnv } from '../../config/env.config';
import { LoginAttemptsService } from '../../login_attempts/services/login_attempts.service';
import { NotificationsService } from '../../notifications/services/notifications.service';

/** How often the jobs run. Each job decides for itself whether it is its time. */
export const TICK_INTERVAL_MS = 15 * 60 * 1000;

export interface TickReport {
  subscription_reminders: number;
  debt_reminders: number;
  purged: number;
}

/**
 * The background jobs, on a plain timer — no scheduling library. Safe with
 * several instances running: reminders claim a unique key before sending,
 * and the purges are idempotent deletes.
 *
 * Not started under NODE_ENV=test; tests call tick() with the moment they
 * want to pretend it is.
 */
@Injectable()
export class SchedulerService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(SchedulerService.name);
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    private readonly notifications_service: NotificationsService,
    private readonly sms_codes_service: SmsCodesService,
    private readonly login_attempts_service: LoginAttemptsService,
    private readonly audit_service: AuditService,
  ) {}

  onApplicationBootstrap(): void {
    if (getNodeEnv() === 'test') {
      return;
    }

    this.timer = setInterval(() => void this.tick(), TICK_INTERVAL_MS);
    // unref: a pending tick must not keep a shutting-down process alive.
    this.timer.unref();
  }

  onApplicationShutdown(): void {
    if (this.timer) clearInterval(this.timer);
  }

  /** One pass over every job. A tick still running makes the next one skip. */
  async tick(now: Date = new Date()): Promise<TickReport | null> {
    if (this.running) {
      return null;
    }

    this.running = true;
    try {
      const report: TickReport = {
        subscription_reminders: await this.safely('subscription reminders', () =>
          this.notifications_service.remindSubscriptions(now),
        ),
        debt_reminders: await this.safely('debt reminders', () =>
          this.notifications_service.remindDebtors(now),
        ),
        purged: await this.safely('purge', () => this.purge()),
      };

      if (report.subscription_reminders || report.debt_reminders) {
        this.logger.log(
          `Reminders sent: ${report.subscription_reminders} subscription, ` +
            `${report.debt_reminders} debt`,
        );
      }

      return report;
    } finally {
      this.running = false;
    }
  }

  /** Rows that no longer serve any purpose. */
  private async purge(): Promise<number> {
    const counts = await Promise.all([
      this.sms_codes_service.purgeExpired(),
      this.login_attempts_service.purgeExpired(),
      this.audit_service.purgeExpired(),
      this.notifications_service.purgeExpired(),
    ]);

    return counts.reduce((sum, count) => sum + count, 0);
  }

  /** One failing job must not stop the others. */
  private async safely(name: string, job: () => Promise<number>): Promise<number> {
    try {
      return await job();
    } catch (error) {
      this.logger.error(
        `Job "${name}" failed`,
        error instanceof Error ? error.stack : String(error),
      );
      return 0;
    }
  }
}
