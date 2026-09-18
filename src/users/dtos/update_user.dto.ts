import { ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';
import { CreateUserDto } from './create_user.dto';

/**
 * Role, education and branch membership are omitted: promoting a user or
 * moving them between branches is a different operation from editing their
 * profile, and silently allowing it here would break tenant isolation.
 * Branches are changed through the education_centers staff endpoints.
 */
export class UpdateUserDto extends PartialType(
  OmitType(CreateUserDto, ['role', 'education_id', 'education_center_ids'] as const),
) {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}
