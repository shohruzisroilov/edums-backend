import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { PHONE_NUMBER_REGEX } from '../../common/constants';
import { BRANCH_ROLES, BranchRole, UserRole } from '../../common/enums/user_role.enum';

/**
 * Staff attached to one branch. The branch comes from the route and the
 * education is derived from it, so neither is accepted here. `owner` is not a
 * valid role: that account runs the whole organisation and is created through
 * POST /api/educations/:id/owners instead.
 */
export class CreateCenterStaffDto {
  @ApiProperty({ example: 'Ali' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  first_name: string;

  @ApiProperty({ example: 'Valiyev' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  last_name: string;

  @ApiProperty({ example: '+998901234568' })
  @Matches(PHONE_NUMBER_REGEX, { message: 'phone_number must match +998XXXXXXXXX' })
  phone_number: string;

  @ApiProperty({ example: 'Str0ngP@ssw0rd', minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password: string;

  @ApiProperty({
    enum: BRANCH_ROLES,
    example: UserRole.ADMINISTRATOR,
    description: 'administrator yoki teacher. Administrator faqat teacher qosha oladi.',
  })
  @IsIn([...BRANCH_ROLES], { message: 'role administrator yoki teacher bolishi kerak' })
  role: BranchRole;
}
