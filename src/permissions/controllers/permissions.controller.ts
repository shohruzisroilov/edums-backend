import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PermissionsGuard } from '../../access/guards/permissions.guard';
import { BEARER_AUTH_NAME } from '../../common/constants';
import { ApiArrayResponse, ApiAuthErrors } from '../../common/decorators/api_response.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt_auth.guard';
import { PermissionModuleDto } from '../dtos/permission_module.dto';
import { PermissionsService } from '../services/permissions.service';

@ApiTags('Permissions')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('permissions')
export class PermissionsController {
  constructor(private readonly permissions_service: PermissionsService) {}

  @Get()
  @ApiOperation({
    summary: 'Ruxsatlar katalogi',
    description:
      'Tizimdagi barcha ruxsatlar, modullar boyicha guruhlangan. Rol formasini chizish ' +
      'uchun kerak. Ruxsatlar kodda elon qilinadi — ularni API orqali yaratib bolmaydi.',
  })
  @ApiArrayResponse(PermissionModuleDto)
  findAll() {
    return { success: true, data: this.permissions_service.findAll() };
  }
}
