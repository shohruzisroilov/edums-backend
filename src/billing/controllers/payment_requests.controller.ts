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
import { BEARER_AUTH_NAME } from '../../common/constants';
import {
  ApiAuthErrors,
  ApiDataResponse,
  ApiErrorResponses,
  ApiPaginatedResponse,
} from '../../common/decorators/api_response.decorator';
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
  constructor(private readonly billing_service: BillingService) {}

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
  async approve(@Param('id', ParseUUIDPipe) id: string) {
    return { success: true, data: await this.billing_service.approve(id) };
  }

  @Patch(':id/reject')
  @ApiOperation({ summary: 'Sorovni rad etish' })
  @ApiDataResponse(PaymentRequestEntity)
  @ApiErrorResponses([400, 'Sorov allaqachon korib chiqilgan'], [404, 'Topilmadi'])
  async reject(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RejectPaymentRequestDto) {
    return { success: true, data: await this.billing_service.reject(id, dto.note) };
  }
}
