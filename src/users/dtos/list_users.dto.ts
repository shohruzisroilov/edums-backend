import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { PaginationDto } from '../../common/dtos/pagination.dto';
import { UserRole } from '../../common/enums/user_role.enum';

export class ListUsersDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Ism, familiya yoki telefon bo‘yicha qidiruv' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: UserRole })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @ApiPropertyOptional({ format: 'uuid', description: 'Talim tashkiloti boyicha filter' })
  @IsOptional()
  @IsUUID()
  education_id?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Shu filialga biriktirilgan xodimlar (owner bu filterga tushmaydi)',
  })
  @IsOptional()
  @IsUUID()
  education_center_id?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean()
  is_active?: boolean;
}
