import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class PlatformSettingsDto {
  @ApiProperty({ example: 30, description: 'Yangi markazning bepul sinov muddati (kun)' })
  trial_days: number;

  @ApiProperty({
    example: "Karta: 8600 0000 0000 0000 (F.I.Sh.). To'lov izohiga markaz nomini yozing.",
    description: 'Tarif tanlash sahifasida kutilayotgan sorov yonida korsatiladi',
  })
  payment_instructions: string;

  @ApiProperty()
  updated_at: Date;
}

/** What the landing and sign-up pages may know without logging in. */
export class PublicPlatformSettingsDto {
  @ApiProperty({ example: 30 })
  trial_days: number;
}

export class UpdatePlatformSettingsDto {
  @ApiPropertyOptional({ example: 30, minimum: 1, maximum: 365 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(365)
  trial_days?: number;

  @ApiPropertyOptional({ example: 'Karta: 8600 0000 0000 0000 (F.I.Sh.)' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  payment_instructions?: string;
}
