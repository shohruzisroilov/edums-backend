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
import { CreateExpenseDto, ExpenseResponseDto, ListExpensesDto } from '../dtos/expense.dto';
import { ExpensesService } from '../services/expenses.service';

@ApiTags('Expenses')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
@ApiErrorResponses([403, 'Ruxsat yetmaydi'])
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('expenses')
export class ExpensesController {
  constructor(
    private readonly expenses_service: ExpensesService,
    private readonly audit_service: AuditService,
  ) {}

  @Get()
  @RequirePermissions('expenses.view')
  @ApiOperation({
    summary: 'Xarajatlar',
    description:
      'Yangisi birinchi. Toifa, filial, sana oraligi boyicha filter. Qoshimcha `sum` — ' +
      'barcha mos xarajatlar yigindisi. Oylik tolovlari ham shu yerda (salary).',
  })
  @ApiPaginatedResponse(ExpenseResponseDto)
  findAll(@Query() query: ListExpensesDto, @CurrentAccess() access: ActorAccess) {
    return this.expenses_service.findAll(query, access.education_id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('expenses.manage')
  @ApiOperation({ summary: 'Xarajat qoshish', description: 'Oylik toifasi — oyliklar orqali.' })
  @ApiDataResponse(ExpenseResponseDto, { status: 201 })
  @ApiErrorResponses([400, 'Validatsiya xatosi yoki filial topilmadi'])
  async create(@Body() dto: CreateExpenseDto, @CurrentAccess() access: ActorAccess) {
    const expense = await this.expenses_service.create(dto, access);
    await this.audit_service.record(
      { access },
      {
        action: 'expense.create',
        entity_id: expense.id,
        summary: expense.note ?? expense.category,
        details: { category: expense.category, amount: expense.amount, date: expense.spent_at },
      },
    );

    return { success: true, data: expense };
  }

  @Delete(':id')
  @RequirePermissions('expenses.manage')
  @ApiOperation({
    summary: 'Xarajatni ochirish',
    description: 'Oylik tolovining xarajati — 400: uni oylik tolovi bilan bekor qiling.',
  })
  @ApiDataResponse(MessageResponseDto)
  @ApiErrorResponses([400, 'Oylik xarajati'], [404, 'Expense not found'])
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentAccess() access: ActorAccess) {
    const expense = await this.expenses_service.remove(id, access.education_id);
    await this.audit_service.record(
      { access },
      {
        action: 'expense.delete',
        entity_id: expense.id,
        summary: expense.note ?? expense.category,
        details: { category: expense.category, amount: expense.amount, date: expense.spent_at },
      },
    );

    return { success: true, message: 'Expense deleted' };
  }
}
