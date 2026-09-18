import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, ValidateIf } from 'class-validator';

export class AssignTariffDto {
  @ApiProperty({
    format: 'uuid',
    nullable: true,
    description: 'null yuborilsa, educationdan tarif olib tashlanadi',
  })
  @ValidateIf((_, value) => value !== null)
  @IsUUID()
  tariff_id: string | null;
}
