import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { PaginationDto } from '../../common/dtos/pagination.dto';
import { SubscriptionStatusDto } from '../../subscriptions/dtos/subscription.dto';
import { SubscriptionEntity } from '../../subscriptions/entities/subscription.entity';
import { TariffEntity } from '../../tariffs/entities/tariff.entity';
import { BillingPeriod } from '../../tariffs/utils/yearly';
import { PaymentRequestEntity, PaymentRequestStatus } from '../entities/payment_request.entity';

export class CreatePaymentRequestDto {
  @ApiProperty({ format: 'uuid', description: 'GET /api/billing dagi faol tariflardan biri' })
  @IsUUID()
  tariff_id: string;

  @ApiPropertyOptional({
    enum: BillingPeriod,
    default: BillingPeriod.MONTH,
    description: 'year — bir yil (365 kun), tarifning yillik chegirmasi bilan',
  })
  @IsOptional()
  @IsEnum(BillingPeriod)
  period?: BillingPeriod;
}

export class RejectPaymentRequestDto {
  @ApiPropertyOptional({ example: "To'lov topilmadi", description: 'Owner ga korsatiladi' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class ListPaymentRequestsDto extends PaginationDto {
  @ApiPropertyOptional({ enum: PaymentRequestStatus })
  @IsOptional()
  @IsEnum(PaymentRequestStatus)
  status?: PaymentRequestStatus;
}

/** Everything the billing page needs in one response. */
export class BillingOverviewDto {
  @ApiProperty({ type: SubscriptionStatusDto })
  subscription: SubscriptionStatusDto;

  @ApiProperty({ type: [TariffEntity], description: 'Sotib olish mumkin bolgan tariflar' })
  tariffs: TariffEntity[];

  @ApiProperty({ type: [PaymentRequestEntity], description: 'Oxirgi sorovlar, yangisi birinchi' })
  requests: PaymentRequestEntity[];

  @ApiProperty({ type: [SubscriptionEntity], description: 'Obunalar tarixi, yangisi birinchi' })
  history: SubscriptionEntity[];

  @ApiProperty({
    example: 'Karta: 8600 1234 5678 9012 (Ali Valiyev). Izohga markaz nomini yozing.',
    description: 'Platforma sozlamalaridagi tolov korsatmasi (super admin)',
  })
  payment_instructions: string;
}
