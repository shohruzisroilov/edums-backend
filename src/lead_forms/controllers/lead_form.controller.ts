import { Controller, Delete, Get, Post, UseGuards } from '@nestjs/common';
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
import { MessageResponseDto } from '../../common/dtos/error_response.dto';
import { JwtAuthGuard } from '../../common/guards/jwt_auth.guard';
import { ActorAccess } from '../../common/types/auth.types';
import { LeadFormDto } from '../dtos/lead_form.dto';
import { LeadFormEntity } from '../entities/lead_form.entity';
import { LeadFormsService } from '../services/lead_forms.service';

@ApiTags('Lead form')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
@ApiErrorResponses([403, 'Ruxsat yetmaydi'])
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequirePermissions('settings.manage')
@Controller('lead-form')
export class LeadFormController {
  constructor(
    private readonly lead_forms_service: LeadFormsService,
    private readonly audit_service: AuditService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Sayt formasi holati',
    description: '`data: null` — forma ochiq, saytdan lid qabul qilinmaydi.',
  })
  @ApiDataResponse(LeadFormDto)
  async find(@CurrentAccess() access: ActorAccess) {
    const form = await this.lead_forms_service.get(access.education_id);

    return { success: true, data: form ? toView(form) : null };
  }

  @Post()
  @ApiOperation({
    summary: 'Formani yoqish yoki kalitni yangilash',
    description: 'Forma yoqilgan bolsa yangi kalit beriladi — eskisi darhol ishlamay qoladi.',
  })
  @ApiDataResponse(LeadFormDto, { status: 201 })
  async issueKey(@CurrentAccess() access: ActorAccess) {
    const { form, created } = await this.lead_forms_service.issueKey(access.education_id);
    await this.audit_service.record(
      { access },
      created
        ? { action: 'lead_form.create', entity_id: form.id, summary: 'Sayt formasi yoqildi' }
        : { action: 'lead_form.update', entity_id: form.id, summary: 'Kalit yangilandi' },
    );

    return { success: true, data: toView(form) };
  }

  @Delete()
  @ApiOperation({ summary: 'Formani ochirish', description: 'Saytdagi kod ishlamay qoladi.' })
  @ApiDataResponse(MessageResponseDto)
  @ApiErrorResponses([404, 'Forma yoqilmagan'])
  async disable(@CurrentAccess() access: ActorAccess) {
    await this.lead_forms_service.disable(access.education_id);
    await this.audit_service.record(
      { access },
      { action: 'lead_form.delete', summary: 'Sayt formasi ochirildi' },
    );

    return { success: true, message: 'Sayt formasi ochirildi' };
  }
}

function toView(form: LeadFormEntity): LeadFormDto {
  return { key: form.key, created_at: form.created_at, updated_at: form.updated_at };
}
