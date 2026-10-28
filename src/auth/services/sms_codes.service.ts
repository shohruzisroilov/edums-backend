import { BadRequestException, HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomInt, timingSafeEqual } from 'crypto';
import { IsNull, LessThan, MoreThan, Repository } from 'typeorm';
import { SlidingWindowLimiter } from '../../common/utils/rate_limiter';
import { SmsService } from '../../sms/services/sms.service';
import { TelegramService } from '../../telegram/services/telegram.service';
import { SendCodeResponseDto } from '../dtos/auth.dto';
import { SmsCodeEntity, SmsCodePurpose } from '../entities/sms_code.entity';

const CODE_TTL_SECONDS = 5 * 60;
const RESEND_AFTER_SECONDS = 60;
const MAX_CODES_PER_HOUR = 5;
const MAX_ATTEMPTS = 5;

function hashCode(code: string): string {
  return createHash('sha256').update(code).digest('hex');
}

/**
 * One-time codes (SMS or Telegram) that prove a phone belongs to whoever is typing it —
 * for signing up and for resetting a forgotten password.
 */
@Injectable()
export class SmsCodesService {
  /** Max 5 code requests per 10 minutes from a single IP across all phones */
  private readonly per_ip_short = new SlidingWindowLimiter(5, 10 * 60 * 1000);
  /** Max 15 code requests per hour from a single IP across all phones */
  private readonly per_ip_hour = new SlidingWindowLimiter(15, 60 * 60 * 1000);
  /** Concurrency mutex: simultaneous requests for the same phone cannot race */
  private readonly in_flight = new Set<string>();

  constructor(
    @InjectRepository(SmsCodeEntity)
    private readonly code_repository: Repository<SmsCodeEntity>,
    private readonly sms_service: SmsService,
    private readonly telegram_service: TelegramService,
  ) {}

  async send(
    phone_number: string,
    purpose: SmsCodePurpose,
    ip?: string,
    channel: 'sms' | 'telegram' = 'sms',
  ): Promise<SendCodeResponseDto> {
    // The test number sends no SMS, so there is nothing to throttle.
    const fixed_code = await this.sms_service.fixedCodeFor(phone_number);

    if (this.in_flight.has(phone_number)) {
      throw new HttpException('Kod yuborilmoqda, iltimos kuting', HttpStatus.TOO_MANY_REQUESTS);
    }

    // Claimed before the first await below: checking and claiming with an
    // await in between would let two simultaneous requests both pass.
    this.in_flight.add(phone_number);
    try {
      if (!fixed_code) {
        if (ip && !this.isLocalIp(ip)) {
          const short_ok = this.per_ip_short.take(ip);
          const hour_ok = this.per_ip_hour.take(ip);
          if (!short_ok || !hour_ok) {
            throw new HttpException(
              'Ushbu qurilmadan juda kop sorov yuborildi — birozdan keyin qayta urinib koring',
              HttpStatus.TOO_MANY_REQUESTS,
            );
          }
        }

        await this.assertNotThrottled(phone_number);
      }

      const code = fixed_code ?? String(randomInt(0, 10_000)).padStart(4, '0');

      const record = await this.code_repository.save(
        this.code_repository.create({
          phone_number,
          purpose,
          code_hash: hashCode(code),
          expires_at: new Date(Date.now() + CODE_TTL_SECONDS * 1000),
        }),
      );

      let usedChannel: 'sms' | 'telegram' = channel;
      if (!fixed_code) {
        try {
          usedChannel = await this.sms_service.sendCode(phone_number, code, purpose, channel);
        } catch (error) {
          // A code that never left must not count towards the resend wait
          // and the hourly limit, or the user is blocked for nothing.
          await this.code_repository.delete(record.id);
          throw error;
        }
      }

      const [botInfo, isLinked] = await Promise.all([
        this.telegram_service.getBotInfo(),
        this.telegram_service.isPhoneLinked(phone_number),
      ]);

      return {
        success: true,
        expires_in: CODE_TTL_SECONDS,
        resend_in: fixed_code ? 0 : RESEND_AFTER_SECONDS,
        code_length: code.length,
        channel: usedChannel,
        is_telegram_linked: isLinked,
        bot_username: botInfo.username,
      };
    } finally {
      this.in_flight.delete(phone_number);
    }
  }

  private isLocalIp(ip: string): boolean {
    return ip === '127.0.0.1' || ip === '::1' || ip === 'localhost';
  }

  /**
   * Checks the code against the newest one sent to this number for this
   * purpose. Every wrong guess is counted, so four digits cannot be
   * brute-forced within its life.
   */
  async consume(phone_number: string, purpose: SmsCodePurpose, code: string): Promise<void> {
    const record = await this.code_repository.findOne({
      where: { phone_number, purpose, consumed_at: IsNull() },
      order: { created_at: 'DESC' },
    });

    if (!record || record.expires_at < new Date() || record.attempts >= MAX_ATTEMPTS) {
      throw new BadRequestException('Kod eskirgan — yangisini yuboring');
    }

    const expected = Buffer.from(record.code_hash, 'hex');
    const actual = Buffer.from(hashCode(code), 'hex');

    if (!timingSafeEqual(expected, actual)) {
      await this.code_repository.increment({ id: record.id }, 'attempts', 1);
      throw new BadRequestException('Kod notogri');
    }

    // Conditional, so two requests racing with the same right code cannot
    // both get through: only the one that flips consumed_at wins.
    const { affected } = await this.code_repository.update(
      { id: record.id, consumed_at: IsNull() },
      { consumed_at: new Date() },
    );

    if (!affected) {
      throw new BadRequestException('Kod eskirgan — yangisini yuboring');
    }
  }

  /**
   * Codes older than the throttling window serve no purpose any more: they
   * have expired and no longer count towards the hourly limit.
   */
  async purgeExpired(): Promise<number> {
    const { affected } = await this.code_repository.delete({
      created_at: LessThan(new Date(Date.now() - 60 * 60 * 1000)),
    });

    return affected ?? 0;
  }

  /**
   * One code a minute, five an hour — whatever they are for: SMS costs money
   * and floods annoy.
   */
  private async assertNotThrottled(phone_number: string): Promise<void> {
    const now = Date.now();

    const [recent, last_hour] = await Promise.all([
      this.code_repository.exists({
        where: {
          phone_number,
          created_at: MoreThan(new Date(now - RESEND_AFTER_SECONDS * 1000)),
        },
      }),
      this.code_repository.count({
        where: { phone_number, created_at: MoreThan(new Date(now - 60 * 60 * 1000)) },
      }),
    ]);

    if (recent || last_hour >= MAX_CODES_PER_HOUR) {
      throw new HttpException(
        'Kod yaqinda yuborilgan — birozdan keyin qayta urinib koring',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }
}
