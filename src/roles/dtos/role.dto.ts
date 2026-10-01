import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { ALL_PERMISSIONS } from '../../permissions/permissions.catalog';
import { NULL_IS_A_VALUE } from '../../common/dtos/partial';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateRoleDto {
  @ApiProperty({ example: 'Administrator' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional({ example: 'Foydalanuvchilarni boshqaradi', nullable: true })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(255)
  description?: string | null;

  @ApiProperty({
    type: [String],
    enum: ALL_PERMISSIONS,
    example: ['users.view', 'users.create'],
    description: 'GET /api/permissions dagi kalitlar. Bosh royxat ham mumkin.',
  })
  @IsArray()
  @ArrayUnique()
  @IsIn(ALL_PERMISSIONS, { each: true, message: 'Nomalum ruxsat: $value' })
  permissions: string[];
}

export class UpdateRoleDto extends PartialType(CreateRoleDto, NULL_IS_A_VALUE) {}

export class ListRolesDto {
  @ApiPropertyOptional({ description: 'Nomi boyicha qidiruv' })
  @IsOptional()
  @IsString()
  search?: string;
}

/**
 * How a role goes over the wire: permissions as plain keys rather than as
 * the join rows, and with the number of users holding it.
 */
export class RoleResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Administrator' })
  name: string;

  @ApiProperty({ nullable: true })
  description: string | null;

  @ApiProperty({ description: 'Owner roli — tahrirlanmaydi va ochirilmaydi' })
  is_system: boolean;

  @ApiProperty({
    type: [String],
    example: ['users.view', 'users.create'],
    description: 'Owner uchun katalogdagi barcha ruxsatlar',
  })
  permissions: string[];

  @ApiProperty({ example: 3, description: 'Shu rolga ega foydalanuvchilar soni' })
  users_count: number;

  @ApiProperty()
  created_at: Date;

  @ApiProperty()
  updated_at: Date;
}
