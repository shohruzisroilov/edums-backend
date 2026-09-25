import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { UpdateEducationSettingsDto } from '../dtos/education_settings.dto';
import { EducationSettingsEntity } from '../entities/education_settings.entity';

@Injectable()
export class EducationSettingsService {
  constructor(
    @InjectRepository(EducationSettingsEntity)
    private readonly settings_repository: Repository<EducationSettingsEntity>,
  ) {}

  async get(education_id: string): Promise<EducationSettingsEntity> {
    const settings = await this.settings_repository.findOne({ where: { education_id } });

    return settings ?? this.createDefault(education_id);
  }

  async update(
    education_id: string,
    dto: UpdateEducationSettingsDto,
  ): Promise<EducationSettingsEntity> {
    const settings = await this.get(education_id);

    if (dto.notify_absence !== undefined) settings.notify_absence = dto.notify_absence;
    if (dto.notify_debtors !== undefined) settings.notify_debtors = dto.notify_debtors;

    return this.settings_repository.save(settings);
  }

  /** The educations that asked for debt reminders. No row means the default: off. */
  async findWithDebtReminders(): Promise<string[]> {
    const rows = await this.settings_repository.find({
      select: { education_id: true },
      where: { notify_debtors: true },
    });

    return rows.map((row) => row.education_id);
  }

  async findMany(education_ids: string[]): Promise<Map<string, EducationSettingsEntity>> {
    const rows = education_ids.length
      ? await this.settings_repository.find({ where: { education_id: In(education_ids) } })
      : [];

    return new Map(rows.map((row) => [row.education_id, row]));
  }

  private async createDefault(education_id: string): Promise<EducationSettingsEntity> {
    await this.settings_repository
      .createQueryBuilder()
      .insert()
      .values({ education_id })
      // Two requests may race to create it; whichever loses just reads it.
      .orIgnore()
      .execute();

    return this.settings_repository.findOneOrFail({ where: { education_id } });
  }
}
