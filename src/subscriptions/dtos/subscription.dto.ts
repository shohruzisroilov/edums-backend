import { ApiProperty } from '@nestjs/swagger';
import { SubscriptionKind } from '../entities/subscription.entity';

/** Whether an education may use the system right now, and until when. */
export class SubscriptionStatusDto {
  @ApiProperty({ description: 'false — muddat tugagan, faqat profil va tarif tanlash ochiq' })
  active: boolean;

  @ApiProperty({ enum: SubscriptionKind, nullable: true, description: 'Hozirgi davr turi' })
  kind: SubscriptionKind | null;

  @ApiProperty({ example: 'Standart', nullable: true })
  tariff_name: string | null;

  @ApiProperty({
    nullable: true,
    description: 'Oldindan sotib olingan davrlar bilan birga — kirish qachongacha ochiq',
  })
  ends_at: Date | null;

  @ApiProperty({ example: 5, description: "Qolgan to'liq kunlar; muddat tugagan bo'lsa 0" })
  days_left: number;

  @ApiProperty({
    example: 10,
    nullable: true,
    description: 'Hozirgi davrdagi limit; null — cheksiz',
  })
  max_users: number | null;
}
