import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsUUID, Matches } from 'class-validator';
import { DATE_REGEX } from '../../common/constants';
import { PaginationDto } from '../../common/dtos/pagination.dto';
import { AUDIT_ACTIONS, AUDIT_ENTITY_TYPES } from '../audit.actions';

export class ListAuditLogsDto extends PaginationDto {
  @ApiPropertyOptional({ enum: AUDIT_ENTITY_TYPES, description: 'Masalan, payment yoki student' })
  @IsOptional()
  @IsIn(AUDIT_ENTITY_TYPES)
  entity_type?: string;

  @ApiPropertyOptional({ enum: AUDIT_ACTIONS })
  @IsOptional()
  @IsIn(AUDIT_ACTIONS)
  action?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Shu yozuv tarixi (masalan, oquvchi)' })
  @IsOptional()
  @IsUUID()
  entity_id?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Bajargan foydalanuvchi' })
  @IsOptional()
  @IsUUID()
  actor_id?: string;

  @ApiPropertyOptional({ example: '2026-10-01' })
  @IsOptional()
  @Matches(DATE_REGEX, { message: 'from must be YYYY-MM-DD' })
  from?: string;

  @ApiPropertyOptional({ example: '2026-10-31' })
  @IsOptional()
  @Matches(DATE_REGEX, { message: 'to must be YYYY-MM-DD' })
  to?: string;
}

class AuditActorDto {
  @ApiProperty({ enum: ['user', 'super_admin'] })
  type: string;

  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Valiyev Ali', description: 'Super admin uchun — "Super admin"' })
  name: string;
}

export class AuditLogResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ type: AuditActorDto })
  actor: AuditActorDto;

  @ApiProperty({ enum: AUDIT_ACTIONS })
  action: string;

  @ApiProperty({ example: 'payment' })
  entity_type: string;

  @ApiProperty({ format: 'uuid', nullable: true })
  entity_id: string | null;

  @ApiProperty({ example: 'Karimov Aziz' })
  summary: string;

  @ApiProperty({ nullable: true, example: { amount: 400000, group: 'IELTS-1' } })
  details: Record<string, unknown> | null;

  @ApiProperty()
  created_at: Date;
}
