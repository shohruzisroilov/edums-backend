import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, MoreThan, Repository } from 'typeorm';
import { LoginAttemptEntity, LoginScope } from '../entities/login_attempt.entity';

export const MAX_FAILED_LOGINS = 5;
export const LOGIN_LOCK_MINUTES = 15;

const WINDOW_MS = LOGIN_LOCK_MINUTES * 60 * 1000;

/**
 * Stops password guessing: after MAX_FAILED_LOGINS wrong passwords for one
 * phone within LOGIN_LOCK_MINUTES, that phone's login answers 429 until the
 * oldest failure leaves the window — even with the right password.
 *
 * Counted per phone, not per IP: behind a reverse proxy every client would
 * share the proxy's address, and one noisy office would lock out everyone.
 * Stored in the database so the count survives restarts and is shared by
 * every running instance.
 */
@Injectable()
export class LoginAttemptsService {
  constructor(
    @InjectRepository(LoginAttemptEntity)
    private readonly attempt_repository: Repository<LoginAttemptEntity>,
  ) {}

  /** Checked before the password, so a locked phone costs no bcrypt work. */
  async assertNotLocked(scope: LoginScope, phone_number: string): Promise<void> {
    const failures = await this.attempt_repository.find({
      where: { scope, phone_number, created_at: MoreThan(new Date(Date.now() - WINDOW_MS)) },
      order: { created_at: 'ASC' },
      take: MAX_FAILED_LOGINS,
    });

    if (failures.length < MAX_FAILED_LOGINS) {
      return;
    }

    const unlocks_at = failures[0].created_at.getTime() + WINDOW_MS;
    const minutes = Math.max(1, Math.ceil((unlocks_at - Date.now()) / 60_000));

    throw new HttpException(
      `Juda kop notogri urinish — ${minutes} daqiqadan keyin qayta urinib koring`,
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  async recordFailure(scope: LoginScope, phone_number: string): Promise<void> {
    await this.attempt_repository.insert({ scope, phone_number });
  }

  /**
   * Clears every scope, not just the one that succeeded: the login page tries
   * /auth/login before /super_admin/login, so a super admin's every sign-in
   * leaves a user-scope failure behind that would otherwise lock them out.
   */
  async clear(phone_number: string): Promise<void> {
    await this.attempt_repository.delete({ phone_number });
  }

  /** Rows that can no longer lock anything. */
  async purgeExpired(): Promise<number> {
    const { affected } = await this.attempt_repository.delete({
      created_at: LessThan(new Date(Date.now() - WINDOW_MS)),
    });

    return affected ?? 0;
  }
}
