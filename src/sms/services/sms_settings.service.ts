import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { isProduction } from '../../config/env.config';
import { SmsSettingsDto, UpdateSmsSettingsDto } from '../dtos/sms_settings.dto';
import {
  SMS_DRIVERS,
  SMS_SETTINGS_ID,
  SmsDriver,
  SmsSettingsEntity,
} from '../entities/sms_settings.entity';
import { encryptSecret } from '../utils/secret_box';

const DEFAULT_TEMPLATE = 'EduMS: tasdiqlash kodi {code}';

@Injectable()
export class SmsSettingsService {
  constructor(
    @InjectRepository(SmsSettingsEntity)
    private readonly settings_repository: Repository<SmsSettingsEntity>,
  ) {}

  /**
   * Read on every send rather than cached, so a change made in the panel is
   * picked up at once by every running instance.
   */
  async get(): Promise<SmsSettingsEntity> {
    const settings = await this.settings_repository.findOne({ where: { id: SMS_SETTINGS_ID } });

    return settings ?? this.createFromEnv();
  }

  async getView(): Promise<SmsSettingsDto> {
    return toView(await this.get());
  }

  async update(dto: UpdateSmsSettingsDto): Promise<SmsSettingsDto> {
    const settings = await this.get();

    if (dto.driver !== undefined) settings.driver = dto.driver;
    if (dto.eskiz_email !== undefined) settings.eskiz_email = dto.eskiz_email?.trim() || null;
    if (dto.eskiz_from !== undefined) settings.eskiz_from = dto.eskiz_from.trim();
    if (dto.template !== undefined) settings.template = dto.template.trim();
    // An empty password means "leave it as it is": the form never shows the
    // stored one, so the super admin cannot be expected to retype it.
    if (dto.eskiz_password) settings.eskiz_password_encrypted = encryptSecret(dto.eskiz_password);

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

    return toView(await this.settings_repository.save(settings));
  }

  /**
   * The first read seeds the row from the old .env variables, so an install
   * that already had Eskiz configured keeps working after the upgrade.
   */
  private async createFromEnv(): Promise<SmsSettingsEntity> {
    const env_driver = process.env.SMS_DRIVER as SmsDriver | undefined;
    const password = process.env.ESKIZ_PASSWORD;

    await this.settings_repository
      .createQueryBuilder()
      .insert()
      .values({
        id: SMS_SETTINGS_ID,
        driver: env_driver && SMS_DRIVERS.includes(env_driver) ? env_driver : 'console',
        eskiz_email: process.env.ESKIZ_EMAIL || null,
        eskiz_password_encrypted: password ? encryptSecret(password) : null,
        eskiz_from: process.env.ESKIZ_FROM || '4546',
        template: process.env.SMS_TEMPLATE || DEFAULT_TEMPLATE,
      })
      // Two requests may race to create it; whichever loses just reads it.
      .orIgnore()
      .execute();

    return this.settings_repository.findOneOrFail({ where: { id: SMS_SETTINGS_ID } });
  }
}

function toView(settings: SmsSettingsEntity): SmsSettingsDto {
  return {
    driver: settings.driver,
    eskiz_email: settings.eskiz_email,
    has_eskiz_password: !!settings.eskiz_password_encrypted,
    eskiz_from: settings.eskiz_from,
    template: settings.template,
    updated_at: settings.updated_at,
  };
}
