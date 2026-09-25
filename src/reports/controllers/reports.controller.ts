import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentAccess } from '../../access/decorators/current_access.decorator';
import { RequirePermissions } from '../../access/decorators/require_permissions.decorator';
import { PermissionsGuard } from '../../access/guards/permissions.guard';
import { BEARER_AUTH_NAME } from '../../common/constants';
import {
  ApiAuthErrors,
  ApiDataResponse,
  ApiErrorResponses,
} from '../../common/decorators/api_response.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt_auth.guard';
import { ActorAccess } from '../../common/types/auth.types';
import { SuperAdminAuthGuard } from '../../super_admin/guards/super_admin_auth.guard';
import { DashboardDto, PlatformStatsDto } from '../dtos/reports.dto';
import { ReportsService } from '../services/reports.service';

@ApiTags('Reports')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
@Controller()
export class ReportsController {
  constructor(private readonly reports_service: ReportsService) {}

  @Get('dashboard')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('reports.view')
  @ApiOperation({
    summary: 'Markaz dashboardi',
    description:
      'Oquvchilar, guruhlar, lidlar, oylik tushum (6 oy), qarz, 30 kunlik davomat ' +
      'va bugungi darslar — bitta javobda.',
  })
  @ApiDataResponse(DashboardDto)
  @ApiErrorResponses([403, 'reports.view ruxsati yoq'])
  async dashboard(@CurrentAccess() access: ActorAccess) {
    return { success: true, data: await this.reports_service.getDashboard(access.education_id) };
  }

  @Get('platform-stats')
  @UseGuards(SuperAdminAuthGuard)
  @ApiOperation({
    summary: 'Platforma korsatkichlari (super admin)',
    description:
      'Markazlar, obunalar, MRR bahosi, tasdiqlangan tolovlar va yangi royxatdan ' +
      'otishlar (6 oy), kutilayotgan sorovlar.',
  })
  @ApiDataResponse(PlatformStatsDto)
  async platformStats() {
    return { success: true, data: await this.reports_service.getPlatformStats() };
  }
}
