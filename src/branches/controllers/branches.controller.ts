import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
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
import { CreateBranchDto, UpdateBranchDto } from '../dtos/branch.dto';
import { BranchEntity } from '../entities/branch.entity';
import { BranchesService } from '../services/branches.service';

@ApiTags('Branches')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
@ApiErrorResponses([403, 'Ruxsat yetmaydi'])
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('branches')
export class BranchesController {
  constructor(
    private readonly branches_service: BranchesService,
    private readonly audit_service: AuditService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Markaz filiallari',
    description:
      'Login yetarli: filial tanlash guruh, oquvchi va boshqa formalarda kerak. ' +
      'Faollari birinchi.',
  })
  @ApiArrayResponse(BranchEntity)
  async findAll(@CurrentAccess() access: ActorAccess) {
    return { success: true, data: await this.branches_service.findAll(access.education_id) };
  }

  @Get(':id')
  @RequirePermissions('branches.view')
  @ApiOperation({ summary: 'Filialni ID boyicha olish' })
  @ApiDataResponse(BranchEntity)
  @ApiErrorResponses([404, 'Branch not found'])
  async findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentAccess() access: ActorAccess) {
    return { success: true, data: await this.branches_service.findOne(id, access.education_id) };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('branches.create')
  @ApiOperation({ summary: 'Filial qoshish' })
  @ApiDataResponse(BranchEntity, { status: 201 })
  @ApiErrorResponses([400, 'Validatsiya xatosi'], [409, 'Bu nomdagi filial mavjud'])
  async create(@Body() dto: CreateBranchDto, @CurrentAccess() access: ActorAccess) {
    const branch = await this.branches_service.create(dto, access.education_id);
    await this.audit_service.record(
      { access },
      { action: 'branch.create', entity_id: branch.id, summary: branch.name, details: dto },
    );

    return { success: true, data: branch };
  }

  @Patch(':id')
  @RequirePermissions('branches.update')
  @ApiOperation({
    summary: 'Filialni tahrirlash',
    description: 'is_active: false — filial yangi guruh va oquvchilar uchun tanlanmaydi.',
  })
  @ApiDataResponse(BranchEntity)
  @ApiErrorResponses([404, 'Branch not found'], [409, 'Bu nomdagi filial mavjud'])
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateBranchDto,
    @CurrentAccess() access: ActorAccess,
  ) {
    const branch = await this.branches_service.update(id, dto, access.education_id);
    await this.audit_service.record(
      { access },
      { action: 'branch.update', entity_id: branch.id, summary: branch.name, details: dto },
    );

    return { success: true, data: branch };
  }

  @Delete(':id')
  @RequirePermissions('branches.delete')
  @ApiOperation({
    summary: 'Filialni ochirish',
    description:
      'Oxirgi filial va guruh, xona yoki oquvchilari bor filial ochirilmaydi (409) — ' +
      'uni nofaol qilish mumkin.',
  })
  @ApiDataResponse(MessageResponseDto)
  @ApiErrorResponses([404, 'Branch not found'], [409, 'Oxirgi filial yoki filial band'])
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentAccess() access: ActorAccess) {
    const branch = await this.branches_service.remove(id, access.education_id);
    await this.audit_service.record(
      { access },
      { action: 'branch.delete', entity_id: branch.id, summary: branch.name },
    );

    return { success: true, message: 'Branch deleted' };
  }
}
