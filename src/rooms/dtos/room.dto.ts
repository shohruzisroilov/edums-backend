import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { trim } from '../../common/dtos/transforms';
import { NULL_IS_A_VALUE } from '../../common/dtos/partial';

export class CreateRoomDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  branch_id: string;

  @ApiProperty({ example: '101-xona' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional({ example: 12, nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  capacity?: number | null;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

/** A room stays in its branch; moving one would silently move its groups. */
export class UpdateRoomDto extends PartialType(
  OmitType(CreateRoomDto, ['branch_id'] as const),
  NULL_IS_A_VALUE,
) {}

export class ListRoomsDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  branch_id?: string;
}
