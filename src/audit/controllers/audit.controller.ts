import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentAccess } from '../../access/decorators/current_access.decorator';
import { RequirePermissions } from '../../access/decorators/require_permissions.decorator';
import { PermissionsGuard } from '../../access/guards/permissions.guard';
import { BEARER_AUTH_NAME } from '../../common/constants';
import {
  ApiAuthErrors,
  ApiErrorResponses,
  ApiPaginatedResponse,
} from '../../common/decorators/api_response.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt_auth.guard';
import { ActorAccess } from '../../common/types/auth.types';
import { AuditLogResponseDto, ListAuditLogsDto } from '../dtos/audit.dto';
import { AuditService } from '../services/audit.service';

@ApiTags('Audit log')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
@ApiErrorResponses([403, 'Ruxsat yetmaydi'])
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('audit-logs')
export class AuditController {
  constructor(private readonly audit_service: AuditService) {}

  @Get()
  @RequirePermissions('audit.view')
  @ApiOperation({
    summary: 'Harakatlar tarixi',
    description:
      'Markazdagi amallar — kim, qachon, nima qildi. Yangisi birinchi. ' +
      'Super admin markaz ustida qilgan amallar (tolov tasdiqlash) ham shu yerda. ' +
      'Yozuvlar 1 yil saqlanadi.',
  })
  @ApiPaginatedResponse(AuditLogResponseDto)
  findAll(@Query() query: ListAuditLogsDto, @CurrentAccess() access: ActorAccess) {
    return this.audit_service.findAll(query, access.education_id);
  }
}
