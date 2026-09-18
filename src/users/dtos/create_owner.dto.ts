import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PHONE_NUMBER_REGEX } from '../../common/constants';

/**
 * What the super admin may create through /api/users: an owner, and nothing
 * else. Branch roles are appointed from inside the organisation — by the
 * owner, or by an administrator for a teacher — through the education
 * centers staff endpoints, where the branch is part of the route.
 *
 * So `role` is absent (it is always owner) and so are `education_center_ids`:
 * an owner covers every branch the organisation has, now and in the future,
 * and is attached to the education itself.
 */
export class CreateOwnerDto {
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

  @ApiProperty({ example: '+998901234568', description: 'Login identifikatori' })
  @Matches(PHONE_NUMBER_REGEX, { message: 'phone_number must match +998XXXXXXXXX' })
  phone_number: string;

  @ApiProperty({ example: 'Str0ngP@ssw0rd', minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Owner biriktiriladigan talim tashkiloti — majburiy',
    example: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
  })
  @IsUUID()
  education_id: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'POST /api/uploads qaytargan yozuv id si',
  })
  @IsOptional()
  @IsUUID()
  avatar_id?: string | null;
}
