import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayNotEmpty,
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PHONE_NUMBER_REGEX } from '../../common/constants';
import { UserRole } from '../../common/enums/user_role.enum';

/**
 * The internal shape UserService.create works with — not a request body.
 * No endpoint takes role and placement from the client: the super admin
 * creates owners through CreateOwnerDto, and branch staff are created from
 * inside the organisation, where the branch comes from the route.
 */
export class CreateUserDto {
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
    enum: UserRole,
    example: UserRole.ADMINISTRATOR,
    description: 'owner — butun tashkilot; administrator/teacher — biriktirilgan filiallar',
  })
  @IsEnum(UserRole)
  role: UserRole;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'owner uchun majburiy. Filial rollari uchun education_center_ids dan avtomatik aniqlanadi.',
  })
  @IsOptional()
  @IsUUID()
  education_id?: string;

  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    description:
      'administrator va teacher uchun majburiy — bitta yoki bir nechta filial. ' +
      'Hammasi bitta tashkilotga tegishli bolishi kerak. owner uchun yuborilmaydi.',
    example: ['3f2504e0-4f89-41d3-9a0c-0305e82c3301'],
  })
  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID(undefined, { each: true })
  education_center_ids?: string[];

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'POST /api/uploads qaytargan yozuv id si; null yuborilsa uziladi',
  })
  @IsOptional()
  @IsUUID()
  avatar_id?: string | null;
}
