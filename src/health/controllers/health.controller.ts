import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiErrorResponses } from '../../common/decorators/api_response.decorator';
import { HealthService, HealthStatusDto } from '../services/health.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @ApiOperation({
    summary: 'Health check',
    description: 'Bazaga SELECT NOW() sorovi yuboriladi; baza yiqilgan bolsa 503 qaytadi.',
  })
  @ApiResponse({ status: 200, description: 'API sog‘lom', type: HealthStatusDto })
  @ApiErrorResponses([503, 'Database is unreachable'])
  async getHealth(): Promise<HealthStatusDto> {
    return this.healthService.getHealth();
  }
}
