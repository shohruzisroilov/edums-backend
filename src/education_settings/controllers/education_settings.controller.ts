import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentAccess } from '../../access/decorators/current_access.decorator';
import { RequirePermissions } from '../../access/decorators/require_permissions.decorator';
import { PermissionsGuard } from '../../access/guards/permissions.guard';
import { AuditService } from '../../audit/services/audit.service';
import { BEARER_AUTH_NAME } from '../../common/constants';
import {
  ApiAuthErrors,
  ApiDataResponse,
  ApiErrorResponses,
} from '../../common/decorators/api_response.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt_auth.guard';
import { ActorAccess } from '../../common/types/auth.types';
import { SmsSettingsService } from '../../sms/services/sms_settings.service';
import { EducationSettingsDto, UpdateEducationSettingsDto } from '../dtos/education_settings.dto';
import { EducationSettingsEntity } from '../entities/education_settings.entity';
import { EducationSettingsService } from '../services/education_settings.service';

@ApiTags('Education settings')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
@ApiErrorResponses([403, 'Ruxsat yetmaydi'])
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequirePermissions('settings.manage')
@Controller('education-settings')
export class EducationSettingsController {
  constructor(
    private readonly settings_service: EducationSettingsService,
    private readonly sms_settings_service: SmsSettingsService,
    private readonly audit_service: AuditService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Markaz sozlamalari', description: 'Ota-onalarga SMS xabarlar.' })
  @ApiDataResponse(EducationSettingsDto)
  async find(@CurrentAccess() access: ActorAccess) {
    return {
      success: true,
      data: await this.toView(await this.settings_service.get(access.education_id)),
    };
  }

  @Patch()
  @ApiOperation({ summary: 'Markaz sozlamalarini saqlash' })
  @ApiDataResponse(EducationSettingsDto)
  @ApiErrorResponses([400, 'Validatsiya xatosi'])
  async update(@Body() dto: UpdateEducationSettingsDto, @CurrentAccess() access: ActorAccess) {
    const settings = await this.settings_service.update(access.education_id, dto);
    await this.audit_service.record(
      { access },
      { action: 'settings.update', summary: 'SMS', details: dto },
    );

    return { success: true, data: await this.toView(settings) };
  }

  private async toView(settings: EducationSettingsEntity): Promise<EducationSettingsDto> {
    const { notifications_enabled } = await this.sms_settings_service.get();

    return {
      notify_absence: settings.notify_absence,
      notify_debtors: settings.notify_debtors,
      notifications_available: notifications_enabled,
      updated_at: settings.updated_at,
    };
  }
}
