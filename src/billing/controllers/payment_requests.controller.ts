import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuditService } from '../../audit/services/audit.service';
import { BEARER_AUTH_NAME } from '../../common/constants';
import { CurrentUser } from '../../common/decorators/current_user.decorator';
import {
  ApiAuthErrors,
  ApiDataResponse,
  ApiErrorResponses,
  ApiPaginatedResponse,
} from '../../common/decorators/api_response.decorator';
import { AuthTokenPayload } from '../../common/types/auth.types';
import { SuperAdminAuthGuard } from '../../super_admin/guards/super_admin_auth.guard';
import { PaymentRequestEntity } from '../entities/payment_request.entity';
import { ListPaymentRequestsDto, RejectPaymentRequestDto } from '../dtos/billing.dto';
import { BillingService } from '../services/billing.service';

@ApiTags('Payment requests (Super Admin)')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
@UseGuards(SuperAdminAuthGuard)
@Controller('payment-requests')
export class PaymentRequestsController {
  constructor(
    private readonly billing_service: BillingService,
    private readonly audit_service: AuditService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Tolov sorovlari', description: 'status boyicha filter.' })
  @ApiPaginatedResponse(PaymentRequestEntity)
  findAll(@Query() query: ListPaymentRequestsDto) {
    return this.billing_service.findAll(query);
  }

  @Patch(':id/approve')
  @ApiOperation({
    summary: 'Tolovni tasdiqlash',
    description:
      'Markazga pulli obuna ochiladi. U joriy davr tugagan joydan boshlanadi — ' +
      'erta tolangan kunlar yoqolmaydi.',
  })
  @ApiDataResponse(PaymentRequestEntity)
  @ApiErrorResponses([400, 'Sorov allaqachon korib chiqilgan'], [404, 'Topilmadi'])
  async approve(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthTokenPayload) {
    const request = await this.billing_service.approve(id);
    // Into the education's own log: its owner should see who opened the period.
    await this.audit_service.record(
      { super_admin_id: actor.id, education_id: request.education_id },
      {
        action: 'billing.approve',
        entity_id: request.id,
        summary: request.tariff_name,
        details: {
          price: request.price,
          duration_days: request.duration_days,
          period: request.period,
        },
      },
    );

    return { success: true, data: request };
  }

  @Patch(':id/reject')
  @ApiOperation({ summary: 'Sorovni rad etish' })
  @ApiDataResponse(PaymentRequestEntity)
  @ApiErrorResponses([400, 'Sorov allaqachon korib chiqilgan'], [404, 'Topilmadi'])
  async reject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectPaymentRequestDto,
    @CurrentUser() actor: AuthTokenPayload,
  ) {
    const request = await this.billing_service.reject(id, dto.note);
    await this.audit_service.record(
      { super_admin_id: actor.id, education_id: request.education_id },
      {
        action: 'billing.reject',
        entity_id: request.id,
        summary: request.tariff_name,
        details: { note: request.note },
      },
    );

    return { success: true, data: request };
  }
}
