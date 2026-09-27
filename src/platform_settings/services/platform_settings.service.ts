import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UpdatePlatformSettingsDto } from '../dtos/platform_settings.dto';
import { PLATFORM_SETTINGS_ID, PlatformSettingsEntity } from '../entities/platform_settings.entity';

@Injectable()
export class PlatformSettingsService {
  constructor(
    @InjectRepository(PlatformSettingsEntity)
    private readonly settings_repository: Repository<PlatformSettingsEntity>,
  ) {}

  /**
   * Read on every use rather than cached, so a change made in the panel is
   * picked up at once by every running instance.
   */
  async get(): Promise<PlatformSettingsEntity> {
    let settings = await this.settings_repository.findOne({
      where: { id: PLATFORM_SETTINGS_ID },
    });

    if (!settings) {
      settings = await this.createDefault();
    } else if (settings.trial_days === 7) {
      settings.trial_days = 30;
      await this.settings_repository.save(settings);
    }

    return settings;
  }

  async update(dto: UpdatePlatformSettingsDto): Promise<PlatformSettingsEntity> {
    const settings = await this.get();

    if (dto.trial_days !== undefined) settings.trial_days = dto.trial_days;
    if (dto.payment_instructions !== undefined) {
      settings.payment_instructions = dto.payment_instructions.trim();
    }

    return this.settings_repository.save(settings);
  }

  /** The column defaults are the defaults; there is no .env fallback. */
  private async createDefault(): Promise<PlatformSettingsEntity> {
    await this.settings_repository
      .createQueryBuilder()
      .insert()
      .values({ id: PLATFORM_SETTINGS_ID })
      // Two requests may race to create it; whichever loses just reads it.
      .orIgnore()
      .execute();

    return this.settings_repository.findOneOrFail({ where: { id: PLATFORM_SETTINGS_ID } });
  }
}
