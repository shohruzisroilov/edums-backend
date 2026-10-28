import { BadRequestException, forwardRef, Inject, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { isProduction } from '../../config/env.config';
import { TelegramService } from '../../telegram/services/telegram.service';
import { SmsSettingsDto, UpdateSmsSettingsDto } from '../dtos/sms_settings.dto';
import {
  notificationTemplates,
  SMS_SETTINGS_ID,
  SmsSettingsEntity,
} from '../entities/sms_settings.entity';
import { encryptSecret } from '../utils/secret_box';

const DEFAULT_TEMPLATE = 'EDUMS: tasdiqlash kodi {code}';

@Injectable()
export class SmsSettingsService {
  private readonly logger = new Logger(SmsSettingsService.name);

  constructor(
    @InjectRepository(SmsSettingsEntity)
    private readonly settings_repository: Repository<SmsSettingsEntity>,
    @Inject(forwardRef(() => TelegramService))
    private readonly telegram_service: TelegramService,
  ) {}

  /**
   * Read on every send rather than cached, so a change made in the panel is
   * picked up at once by every running instance.
   */
  async get(): Promise<SmsSettingsEntity> {
    const settings = await this.settings_repository.findOne({ where: { id: SMS_SETTINGS_ID } });

    return settings ?? this.createDefault();
  }

  async getView(): Promise<SmsSettingsDto> {
    return toView(await this.get());
  }

  async update(dto: UpdateSmsSettingsDto): Promise<SmsSettingsDto> {
    const settings = await this.get();

    if (dto.driver !== undefined) settings.driver = dto.driver;
    if (dto.eskiz_email !== undefined) settings.eskiz_email = dto.eskiz_email?.trim() || null;
    if (dto.eskiz_from !== undefined) settings.eskiz_from = dto.eskiz_from.trim();
    if (dto.devsms_from !== undefined) settings.devsms_from = dto.devsms_from.trim();
    if (dto.template !== undefined) settings.template = dto.template.trim();
    if (dto.notifications_enabled !== undefined) {
      settings.notifications_enabled = dto.notifications_enabled;
    }
    if (dto.subscription_template !== undefined) {
      settings.subscription_template = dto.subscription_template.trim();
    }
    if (dto.debt_template !== undefined) settings.debt_template = dto.debt_template.trim();
    if (dto.absence_template !== undefined) {
      settings.absence_template = dto.absence_template.trim();
    }
    if (dto.telegram_enabled !== undefined) {
      settings.telegram_enabled = dto.telegram_enabled;
    }
    if (dto.notification_channel !== undefined) {
      settings.notification_channel = dto.notification_channel;
    }

    // An empty password/token means "leave it as it is": the form never shows the
    // stored one, so the super admin cannot be expected to retype it.
    if (dto.eskiz_password) settings.eskiz_password_encrypted = encryptSecret(dto.eskiz_password);
    if (dto.devsms_token) settings.devsms_token_encrypted = encryptSecret(dto.devsms_token.trim());

    if (dto.telegram_bot_token) {
      const cleanToken = dto.telegram_bot_token.trim();
      const botInfo = await this.verifyTelegramToken(cleanToken);
      settings.telegram_bot_token_encrypted = encryptSecret(cleanToken);
      settings.telegram_bot_username = botInfo.username ?? null;
      settings.telegram_enabled = true;
    }

    if (settings.driver === 'console' && isProduction()) {
      throw new BadRequestException(
        'Production da console rejimi taqiqlangan: kodni istalgan raqamga olish mumkin bolib qoladi',
      );
    }
    if (
      settings.driver === 'eskiz' &&
      (!settings.eskiz_email || !settings.eskiz_password_encrypted)
    ) {
      throw new BadRequestException('Eskiz rejimi uchun email va parol kerak');
    }
    if (settings.driver === 'devsms' && !settings.devsms_token_encrypted) {
      throw new BadRequestException('DevSMS rejimi uchun API token kerak');
    }

    const saved = await this.settings_repository.save(settings);

    // Agar Telegram token kiritilgan bo'lsa yoki holati o'zgargan bo'lsa, pollingni qayta ishga tushiramiz
    if (dto.telegram_bot_token !== undefined || dto.telegram_enabled !== undefined) {
      this.telegram_service?.reload?.().catch((err) => {
        this.logger.warn(
          `Telegram polling reload failed: ${err instanceof Error ? err.message : String(err)}`,
        );
      });
    }

    return toView(saved);
  }

  async verifyTelegramToken(token: string): Promise<{ username?: string; first_name?: string }> {
    try {
      const res = await fetch(`https://api.telegram.org/bot${token}/getMe`, {
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) {
        throw new BadRequestException('Telegram bot tokeni notogri yoki yaroqsiz');
      }
      const data = (await res.json()) as {
        ok: boolean;
        result?: { username?: string; first_name?: string };
      };
      if (!data.ok || !data.result) {
        throw new BadRequestException('Telegram bot haqida ma`lumot olib bo`lmadi');
      }
      return data.result;
    } catch (err) {
      if (err instanceof BadRequestException) throw err;
      throw new BadRequestException(
        `Telegram bot tokenini tekshirib bolmadi: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  /**
   * The first read creates the row in console mode; the Eskiz/DevSMS/Telegram account is then
   * entered in the panel — there is deliberately no .env fallback for it.
   */
  private async createDefault(): Promise<SmsSettingsEntity> {
    await this.settings_repository
      .createQueryBuilder()
      .insert()
      .values({
        id: SMS_SETTINGS_ID,
        driver: 'console',
        eskiz_from: '4546',
        devsms_from: '4546',
        template: DEFAULT_TEMPLATE,
        telegram_enabled: false,
        notification_channel: 'telegram_first',
      })
      // Two requests may race to create it; whichever loses just reads it.
      .orIgnore()
      .execute();

    return this.settings_repository.findOneOrFail({ where: { id: SMS_SETTINGS_ID } });
  }
}

function toView(settings: SmsSettingsEntity): SmsSettingsDto {
  const templates = notificationTemplates(settings);

  return {
    driver: settings.driver,
    eskiz_email: settings.eskiz_email,
    has_eskiz_password: !!settings.eskiz_password_encrypted,
    eskiz_from: settings.eskiz_from,
    has_devsms_token: !!settings.devsms_token_encrypted,
    devsms_from: settings.devsms_from || '4546',
    has_telegram_bot_token: !!settings.telegram_bot_token_encrypted,
    telegram_bot_username: settings.telegram_bot_username ?? null,
    telegram_enabled: settings.telegram_enabled ?? false,
    notification_channel: settings.notification_channel ?? 'telegram_first',
    template: settings.template,
    notifications_enabled: settings.notifications_enabled,
    subscription_template: templates.subscription,
    debt_template: templates.debt,
    absence_template: templates.absence,
    updated_at: settings.updated_at,
  };
}
