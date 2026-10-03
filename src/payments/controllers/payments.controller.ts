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
  Query,
  UseGuards,
} from '@nestjs/common';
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
  ApiPaginatedResponse,
} from '../../common/decorators/api_response.decorator';
import { MessageResponseDto } from '../../common/dtos/error_response.dto';
import { JwtAuthGuard } from '../../common/guards/jwt_auth.guard';
import { ActorAccess } from '../../common/types/auth.types';
import { personName } from '../../common/utils/names';
import { StudentsService } from '../../students/services/students.service';
import {
  CreateStudentPaymentDto,
  DebtorDto,
  ListDebtorsDto,
  ListStudentPaymentsDto,
  StudentBalanceDto,
  StudentPaymentResponseDto,
} from '../dtos/payment.dto';
import { BalancesService } from '../services/balances.service';
import { PaymentsService } from '../services/payments.service';

@ApiTags('Student payments')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
@ApiErrorResponses([403, 'Ruxsat yetmaydi'])
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller()
export class PaymentsController {
  constructor(
    private readonly payments_service: PaymentsService,
    private readonly balances_service: BalancesService,
    private readonly students_service: StudentsService,
    private readonly audit_service: AuditService,
  ) {}

  @Get('payments')
  @RequirePermissions('payments.view')
  @ApiOperation({
    summary: 'Oquvchi tolovlari (kassa)',
    description:
      'Yangisi birinchi. Filtrlar: oquvchi, guruh, filial, usul, sana oraligi. ' +
      'Javobda qoshimcha `sum` — barcha mos tolovlar yigindisi (faqat shu sahifa emas).',
  })
  @ApiPaginatedResponse(StudentPaymentResponseDto)
  findAll(@Query() query: ListStudentPaymentsDto, @CurrentAccess() access: ActorAccess) {
    return this.payments_service.findAll(query, access.education_id);
  }

  @Post('payments')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('payments.create')
  @ApiOperation({
    summary: 'Tolov qabul qilish',
    description:
      'Faqat oquvchi oqigan yoki oqiyotgan guruh uchun. Qabul qilgan — joriy foydalanuvchi.',
  })
  @ApiDataResponse(StudentPaymentResponseDto, { status: 201 })
  @ApiErrorResponses([400, 'Validatsiya xatosi yoki oquvchi bu guruhda oqimagan'])
  async create(@Body() dto: CreateStudentPaymentDto, @CurrentAccess() access: ActorAccess) {
    const payment = await this.payments_service.create(dto, access);
    await this.audit_service.record(
      { access },
      {
        action: 'payment.create',
        entity_id: payment.id,
        summary: personName(payment.student),
        details: {
          amount: payment.amount,
          method: payment.method,
          group: payment.group.name,
          paid_at: payment.paid_at,
        },
      },
    );

    return { success: true, data: payment };
  }

  @Delete('payments/:id')
  @RequirePermissions('payments.delete')
  @ApiOperation({ summary: 'Tolovni ochirish', description: 'Xato kiritilgan tolov uchun.' })
  @ApiDataResponse(MessageResponseDto)
  @ApiErrorResponses([404, 'Payment not found'])
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentAccess() access: ActorAccess) {
    const payment = await this.payments_service.remove(id, access.education_id);
    await this.audit_service.record(
      { access },
      {
        action: 'payment.delete',
        entity_id: payment.id,
        summary: personName(payment.student),
        details: { amount: payment.amount, group: payment.group.name, paid_at: payment.paid_at },
      },
    );

    return { success: true, message: 'Payment deleted' };
  }

  @Get('debtors')
  @RequirePermissions('payments.view')
  @ApiOperation({
    summary: 'Qarzdorlar',
    description:
      'Har bir (oquvchi, guruh) juftligi — hisoblangan > tolangan. Kop qarz birinchi. ' +
      'Javobda qoshimcha `total_debt` — barcha mos qarzlar yigindisi.',
  })
  @ApiPaginatedResponse(DebtorDto)
  findDebtors(@Query() query: ListDebtorsDto, @CurrentAccess() access: ActorAccess) {
    return this.balances_service.findDebtors(query, access.education_id);
  }

  @Get('students/:id/balance')
  @RequirePermissions('payments.view')
  @ApiOperation({
    summary: 'Oquvchi balansi',
    description:
      'Har bir guruh boyicha: hisoblangan (davr oylari × oylik narx), tolangan va balans ' +
      '(manfiy — qarz).',
  })
  @ApiDataResponse(StudentBalanceDto)
  @ApiErrorResponses([404, 'Student not found'])
  async getBalance(@Param('id', ParseUUIDPipe) id: string, @CurrentAccess() access: ActorAccess) {
    await this.students_service.findEntity(id, {
      education_id: access.education_id,
      is_owner: true,
    } as ActorAccess);

    return {
      success: true,
      data: await this.balances_service.getStudentBalance(id, access.education_id),
    };
  }
}
