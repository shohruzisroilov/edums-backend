import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AllowWithoutSubscription } from '../../access/decorators/allow_without_subscription.decorator';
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
import { PaymentRequestEntity } from '../entities/payment_request.entity';
import { BillingOverviewDto, CreatePaymentRequestDto } from '../dtos/billing.dto';
import { BillingService } from '../services/billing.service';

/**
 * The education's own billing. Reachable after the subscription has run out
 * — this is exactly where an expired education is sent to pay.
 */
@ApiTags('Billing')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
@ApiErrorResponses([403, 'billing.manage ruxsati yoq'])
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequirePermissions('billing.manage')
@AllowWithoutSubscription()
@Controller('billing')
export class BillingController {
  constructor(
    private readonly billing_service: BillingService,
    private readonly audit_service: AuditService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Obuna holati, tariflar va tolov sorovlari',
    description: 'Tarif tanlash sahifasi uchun hamma narsa bitta javobda.',
  })
  @ApiDataResponse(BillingOverviewDto)
  async overview(@CurrentAccess() access: ActorAccess) {
    return { success: true, data: await this.billing_service.getOverview(access) };
  }

  @Post('requests')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Tarifni tanlash (tolov sorovi)',
    description:
      'Sorov super adminga tushadi; pul kelgach u tasdiqlaydi va obuna ochiladi. ' +
      'Kutilayotgan eski sorov bolsa, u bekor qilinib yangisi bilan almashtiriladi.',
  })
  @ApiDataResponse(PaymentRequestEntity, { status: 201 })
  @ApiErrorResponses([400, 'Tarif sotilmaydi yoki yillik sotilmaydi'])
  async createRequest(@Body() dto: CreatePaymentRequestDto, @CurrentAccess() access: ActorAccess) {
    const request = await this.billing_service.createRequest(access, dto.tariff_id, dto.period);
    await this.audit_service.record(
      { access },
      {
        action: 'billing.request',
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

  @Delete('requests/:id')
  @ApiOperation({ summary: 'Kutilayotgan sorovni bekor qilish' })
  @ApiDataResponse(PaymentRequestEntity)
  @ApiErrorResponses([400, 'Sorov allaqachon korib chiqilgan'], [404, 'Topilmadi'])
  async cancelRequest(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentAccess() access: ActorAccess,
  ) {
    const request = await this.billing_service.cancelRequest(access, id);
    await this.audit_service.record(
      { access },
      { action: 'billing.cancel', entity_id: request.id, summary: request.tariff_name },
    );

    return { success: true, data: request };
  }
}
