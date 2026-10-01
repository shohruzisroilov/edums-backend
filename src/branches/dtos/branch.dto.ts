import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { PHONE_NUMBER_REGEX } from '../../common/constants';
import { trim, trimToNull } from '../../common/dtos/transforms';
import { NULL_IS_A_VALUE } from '../../common/dtos/partial';

export class CreateBranchDto {
  @ApiProperty({ example: 'Chilonzor filiali' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name: string;

  @ApiPropertyOptional({ example: 'Chilonzor 9-kvartal, 12-uy', nullable: true })
  @IsOptional()
  @Transform(trimToNull)
  @IsString()
  @MaxLength(255)
  address?: string | null;

  @ApiPropertyOptional({ example: '+998901112233', nullable: true })
  @IsOptional()
  @Transform(trimToNull)
  @Matches(PHONE_NUMBER_REGEX, { message: 'phone_number must match +998XXXXXXXXX' })
  phone_number?: string | null;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

export class UpdateBranchDto extends PartialType(CreateBranchDto, NULL_IS_A_VALUE) {}
