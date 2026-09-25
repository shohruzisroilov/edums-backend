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
  Put,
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
  ApiArrayResponse,
  ApiAuthErrors,
  ApiDataResponse,
  ApiErrorResponses,
} from '../../common/decorators/api_response.decorator';
import { MessageResponseDto } from '../../common/dtos/error_response.dto';
import { JwtAuthGuard } from '../../common/guards/jwt_auth.guard';
import { ActorAccess } from '../../common/types/auth.types';
import { personName } from '../../common/utils/names';
import {
  CreateSalaryPayoutDto,
  ListSalaryPayoutsDto,
  SalaryMonthDto,
  SalaryPayoutResponseDto,
  SalarySheetDto,
  SetSalaryRateDto,
} from '../dtos/salary.dto';
import { SalariesService } from '../services/salaries.service';

@ApiTags('Salaries')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
@ApiErrorResponses([403, 'Ruxsat yetmaydi'])
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('salaries')
export class SalariesController {
  constructor(
    private readonly salaries_service: SalariesService,
    private readonly audit_service: AuditService,
  ) {}

  @Get()
  @RequirePermissions('salaries.view')
  @ApiOperation({
    summary: 'Oylik varaqasi',
    description:
      'Stavkasi bor, faol guruhda oqituvchi yoki shu oy oylik olgan xodimlar: guruhlar, ' +
      'oquvchilar, tushum, hisoblangan, tolangan, qoldiq.',
  })
  @ApiDataResponse(SalarySheetDto)
  async sheet(@Query() query: SalaryMonthDto, @CurrentAccess() access: ActorAccess) {
    return {
      success: true,
      data: await this.salaries_service.getSheet(query.month, access.education_id),
    };
  }

  @Put('rates/:user_id')
  @RequirePermissions('salaries.manage')
  @ApiOperation({
    summary: 'Oylik stavkasini qoyish',
    description:
      'fixed — oyiga summa; percent — guruhlari tushumidan % (0–100); per_student — har ' +
      'bir oquvchi uchun summa.',
  })
  @ApiDataResponse(MessageResponseDto)
  @ApiErrorResponses([400, 'Xodim topilmadi yoki qiymat notogri'])
  async setRate(
    @Param('user_id', ParseUUIDPipe) user_id: string,
    @Body() dto: SetSalaryRateDto,
    @CurrentAccess() access: ActorAccess,
  ) {
    await this.salaries_service.setRate(user_id, dto, access.education_id);
    await this.audit_service.record(
      { access },
      { action: 'salary.rate', entity_id: user_id, summary: dto.type, details: dto },
    );

    return { success: true, message: 'Salary rate saved' };
  }

  @Delete('rates/:user_id')
  @RequirePermissions('salaries.manage')
  @ApiOperation({ summary: 'Oylik stavkasini olib tashlash' })
  @ApiDataResponse(MessageResponseDto)
  @ApiErrorResponses([404, 'Stavka yoq'])
  async removeRate(
    @Param('user_id', ParseUUIDPipe) user_id: string,
    @CurrentAccess() access: ActorAccess,
  ) {
    await this.salaries_service.removeRate(user_id, access.education_id);
    await this.audit_service.record(
      { access },
      { action: 'salary.rate', entity_id: user_id, summary: '—', details: { removed: true } },
    );

    return { success: true, message: 'Salary rate removed' };
  }

  @Get('payouts')
  @RequirePermissions('salaries.view')
  @ApiOperation({ summary: 'Oylik tolovlari', description: 'Oy (standart — joriy) va xodim.' })
  @ApiArrayResponse(SalaryPayoutResponseDto)
  async payouts(@Query() query: ListSalaryPayoutsDto, @CurrentAccess() access: ActorAccess) {
    return {
      success: true,
      data: await this.salaries_service.findPayouts(query, access.education_id),
    };
  }

  @Post('payouts')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('salaries.manage')
  @ApiOperation({
    summary: 'Oylik tolash',
    description: 'Tolov bilan birga "oylik" toifasidagi xarajat yoziladi (bitta tranzaksiya).',
  })
  @ApiDataResponse(SalaryPayoutResponseDto, { status: 201 })
  @ApiErrorResponses([400, 'Xodim topilmadi yoki faol emas'])
  async pay(@Body() dto: CreateSalaryPayoutDto, @CurrentAccess() access: ActorAccess) {
    const payout = await this.salaries_service.pay(dto, access);
    await this.audit_service.record(
      { access },
      {
        action: 'salary.pay',
        entity_id: payout.id,
        summary: personName(payout.user),
        details: { amount: payout.amount, month: payout.month, paid_at: payout.paid_at },
      },
    );

    return { success: true, data: payout };
  }

  @Delete('payouts/:id')
  @RequirePermissions('salaries.manage')
  @ApiOperation({ summary: 'Oylik tolovini bekor qilish', description: 'Xarajati ham ochadi.' })
  @ApiDataResponse(MessageResponseDto)
  @ApiErrorResponses([404, 'Payout not found'])
  async cancel(@Param('id', ParseUUIDPipe) id: string, @CurrentAccess() access: ActorAccess) {
    const payout = await this.salaries_service.cancelPayout(id, access.education_id);
    await this.audit_service.record(
      { access },
      {
        action: 'salary.cancel',
        entity_id: payout.id,
        summary: personName(payout.user),
        details: { amount: payout.amount, month: payout.month },
      },
    );

    return { success: true, message: 'Salary payout cancelled' };
  }
}
