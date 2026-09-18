import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateEducationCenterDto } from './create_education_center.dto';

/**
 * education_id is omitted: moving a branch to another organisation is a
 * different operation from editing it, and allowing it here would break the
 * tenant isolation the column exists to enforce.
 */
export class UpdateEducationCenterDto extends PartialType(
  OmitType(CreateEducationCenterDto, ['education_id'] as const),
) {}
