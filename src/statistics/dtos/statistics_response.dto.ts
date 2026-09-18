import { ApiProperty } from '@nestjs/swagger';

export class EducationCountsDto {
  @ApiProperty({ example: 12 })
  total: number;

  @ApiProperty({ example: 10 })
  active: number;

  @ApiProperty({ example: 1 })
  suspended: number;

  @ApiProperty({ example: 1 })
  inactive: number;
}

export class CenterCountsDto extends EducationCountsDto {
  @ApiProperty({
    example: 2.5,
    description: 'Bitta tashkilotga ortacha nechta markaz togri keladi',
  })
  average_per_education: number;
}

export class TariffCountsDto {
  @ApiProperty({ example: 3 })
  total: number;

  @ApiProperty({ example: 2 })
  active: number;

  @ApiProperty({ example: 1 })
  inactive: number;
}

export class UserCountsDto {
  @ApiProperty({ example: 72 })
  total: number;

  @ApiProperty({
    description: 'Har bir rol uchun son — bosh rollar ham 0 qiymat bilan qaytadi',
    example: { owner: 12, administrator: 20, teacher: 40 },
    additionalProperties: { type: 'integer' },
  })
  by_role: Record<string, number>;
}

export class StudentCountsDto {
  @ApiProperty({ example: 320 })
  total: number;

  @ApiProperty({ example: 298 })
  active: number;
}

export class SubscriptionCountsDto {
  @ApiProperty({ example: 7 })
  expiring_within_days: number;

  @ApiProperty({ example: 2 })
  expiring_soon: number;
}

export class EducationsByTariffDto {
  @ApiProperty({ example: 'Standard', description: 'Tarifsiz tashkilotlar uchun no_tariff' })
  tariff_name: string;

  @ApiProperty({ example: 8 })
  count: number;
}

export class RecentEducationDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'EDU Group' })
  name: string;

  @ApiProperty({ example: 'active' })
  status: string;

  @ApiProperty()
  created_at: Date;
}

export class SystemStatisticsDto {
  @ApiProperty({ type: EducationCountsDto })
  educations: EducationCountsDto;

  @ApiProperty({ type: CenterCountsDto, description: 'Barcha tashkilotlarning markazlari' })
  education_centers: CenterCountsDto;

  @ApiProperty({ type: TariffCountsDto })
  tariffs: TariffCountsDto;

  @ApiProperty({ type: UserCountsDto })
  users: UserCountsDto;

  @ApiProperty({ type: StudentCountsDto })
  students: StudentCountsDto;

  @ApiProperty({ type: SubscriptionCountsDto })
  subscriptions: SubscriptionCountsDto;

  @ApiProperty({ type: [EducationsByTariffDto] })
  educations_by_tariff: EducationsByTariffDto[];

  @ApiProperty({ type: [RecentEducationDto], description: 'Oxirgi qoshilgan 5 ta tashkilot' })
  recent_educations: RecentEducationDto[];

  @ApiProperty({ example: '2026-09-02T14:44:36.929Z' })
  generated_at: string;
}
