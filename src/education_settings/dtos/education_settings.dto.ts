import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

export class EducationSettingsDto {
  @ApiProperty({ description: 'Bugun kelmagan oquvchining ota-onasiga SMS' })
  notify_absence: boolean;

  @ApiProperty({ description: 'Har oyning 5-kuni qarzdorlarning ota-onasiga SMS' })
  notify_debtors: boolean;

  @ApiProperty({
    description:
      'Super admin avtomatik xabarlarni umuman ochirib qoygan bolsa false — ' +
      'unda yuqoridagilar yoqilgan bolsa ham SMS ketmaydi',
  })
  notifications_available: boolean;

  @ApiProperty()
  updated_at: Date;
}

export class UpdateEducationSettingsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  notify_absence?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  notify_debtors?: boolean;
}
