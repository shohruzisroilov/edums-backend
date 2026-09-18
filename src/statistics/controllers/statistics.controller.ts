import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { BEARER_AUTH_NAME } from '../../common/constants';
import { ApiAuthErrors, ApiDataResponse } from '../../common/decorators/api_response.decorator';
import { SuperAdminAuthGuard } from '../../super_admin/guards/super_admin_auth.guard';
import { StatisticsService } from '../services/statistics.service';
import { SystemStatisticsDto } from '../dtos/statistics_response.dto';

@ApiTags('Statistics (Super Admin)')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
@UseGuards(SuperAdminAuthGuard)
@Controller('statistics')
export class StatisticsController {
  constructor(private readonly statistics_service: StatisticsService) {}

  @Get()
  @ApiOperation({
    summary: 'Tizim statistikasi',
    description:
      'Tashkilotlar, markazlar, tariflar, foydalanuvchilar va obunalar boyicha jamlanma. ' +
      'Barcha hisoblar parallel bajariladi.',
  })
  @ApiDataResponse(SystemStatisticsDto)
  async getSystemStatistics() {
    return this.statistics_service.getSystemStatistics();
  }
}
