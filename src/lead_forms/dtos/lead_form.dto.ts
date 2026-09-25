import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { LeadSource } from '../../leads/entities/lead.entity';

export class LeadFormDto {
  @ApiProperty({ example: 'bG9uZy1yYW5kb20ta2V5', description: 'Saytga qoyiladigan kalit' })
  key: string;

  @ApiProperty({ description: 'Forma yoqilgan vaqt' })
  created_at: Date;

  @ApiProperty({ description: 'Joriy kalit berilgan vaqt' })
  updated_at: Date;
}

class PublicCourseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Ingliz tili — Beginner' })
  name: string;
}

export class PublicLeadFormDto {
  @ApiProperty({ example: 'Najot talim' })
  education_name: string;

  @ApiProperty({ type: [PublicCourseDto], description: 'Faol kurslar — formadagi tanlov uchun' })
  courses: PublicCourseDto[];
}

/**
 * Swagger only: the endpoint reads its body loosely (see utils/submission.ts),
 * so this documents what it understands rather than validating it.
 */
export class SubmitLeadDto {
  @ApiProperty({
    example: 'Aziz Karimov',
    description:
      'Ism. Alternativ nomlari: name, Name, fio. Familiya ham shu yerda bolsa, ' +
      'birinchi sozdan keyingisi familiyaga ajratiladi',
  })
  first_name: string;

  @ApiProperty({
    example: '+998 90 123 45 67',
    description:
      'Telefon: +998XXXXXXXXX yoki 9 xonali raqam, probel va qavslar bilan ham. Alternativ: phone, Phone',
  })
  phone_number: string;

  @ApiPropertyOptional({ example: 'Karimov' })
  last_name?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'GET /public/lead-forms/{key} dagi kurs. Notogri yoki nofaol bolsa etiborga olinmaydi',
  })
  course_id?: string;

  @ApiPropertyOptional({ description: 'Izoh. Alternativ: comment, message' })
  note?: string;

  @ApiPropertyOptional({ description: 'Izohga qoshiladi' })
  email?: string;

  @ApiPropertyOptional({ enum: LeadSource, default: LeadSource.WEBSITE })
  source?: LeadSource;

  @ApiPropertyOptional({ description: 'utm_medium va utm_campaign ham — izohga yoziladi' })
  utm_source?: string;

  @ApiPropertyOptional({
    description: 'Bosh qoldiring: toldirilgan sorov (bot) jimgina tashlab yuboriladi',
  })
  website?: string;
}
