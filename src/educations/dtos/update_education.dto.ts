import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateEducationDto } from './create_education.dto';

/**
 * tariff_id is omitted: attaching a tariff also starts a subscription window,
 * so it is its own operation (PATCH /educations/:id/tariff) rather than a
 * profile edit that would silently leave subscription_ends_at behind.
 */
export class UpdateEducationDto extends PartialType(
  OmitType(CreateEducationDto, ['tariff_id'] as const),
) {}
