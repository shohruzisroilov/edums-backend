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
import {
  ConvertLeadDto,
  CreateLeadDto,
  LeadResponseDto,
  LeadStatsDto,
  ListLeadsDto,
  UpdateLeadDto,
} from '../dtos/lead.dto';
import { LeadsService } from '../services/leads.service';

@ApiTags('Leads')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
@ApiErrorResponses([403, 'Ruxsat yetmaydi'])
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('leads')
export class LeadsController {
  constructor(
    private readonly leads_service: LeadsService,
    private readonly audit_service: AuditService,
  ) {}

  @Get()
  @RequirePermissions('leads.view')
  @ApiOperation({
    summary: 'Lidlar',
    description: 'Yangisi birinchi. Ism/telefon qidiruv; holat, manba, filial, kurs filtri.',
  })
  @ApiPaginatedResponse(LeadResponseDto)
  findAll(@Query() query: ListLeadsDto, @CurrentAccess() access: ActorAccess) {
    return this.leads_service.findAll(query, access.education_id);
  }

  // Declared before ':id' so that "stats" is not parsed as an id.
  @Get('stats')
  @RequirePermissions('leads.view')
  @ApiOperation({ summary: 'Voronka: har bir holatdagi lidlar soni' })
  @ApiDataResponse(LeadStatsDto)
  async stats(@CurrentAccess() access: ActorAccess) {
    return { success: true, data: await this.leads_service.getStats(access.education_id) };
  }

  @Get(':id')
  @RequirePermissions('leads.view')
  @ApiOperation({ summary: 'Lidni ID boyicha olish' })
  @ApiDataResponse(LeadResponseDto)
  @ApiErrorResponses([404, 'Lead not found'])
  async findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentAccess() access: ActorAccess) {
    return { success: true, data: await this.leads_service.findOne(id, access.education_id) };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('leads.create')
  @ApiOperation({
    summary: 'Lid qoshish',
    description: 'status won bolmaydi — u faqat aylantirishda.',
  })
  @ApiDataResponse(LeadResponseDto, { status: 201 })
  @ApiErrorResponses([400, 'Validatsiya xatosi'])
  async create(@Body() dto: CreateLeadDto, @CurrentAccess() access: ActorAccess) {
    const lead = await this.leads_service.create(dto, access.education_id);
    await this.audit_service.record(
      { access },
      {
        action: 'lead.create',
        entity_id: lead.id,
        summary: personName(lead),
        details: { source: lead.source, phone_number: lead.phone_number },
      },
    );

    return { success: true, data: lead };
  }

  @Patch(':id')
  @RequirePermissions('leads.update')
  @ApiOperation({
    summary: 'Lidni tahrirlash',
    description: 'Oquvchiga aylantirilgan lidning holati ozgarmaydi.',
  })
  @ApiDataResponse(LeadResponseDto)
  @ApiErrorResponses([400, 'Validatsiya xatosi'], [404, 'Lead not found'])
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLeadDto,
    @CurrentAccess() access: ActorAccess,
  ) {
    const lead = await this.leads_service.update(id, dto, access.education_id);
    await this.audit_service.record(
      { access },
      { action: 'lead.update', entity_id: lead.id, summary: personName(lead), details: dto },
    );

    return { success: true, data: lead };
  }

  @Post(':id/convert')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('leads.update', 'students.create')
  @ApiOperation({
    summary: 'Lidni oquvchiga aylantirish',
    description:
      'Oquvchi ochiladi, group_id berilsa darhol guruhga qoshiladi (students.update ' +
      'ruxsati ham kerak), lid holati — won. Hammasi bitta tranzaksiyada.',
  })
  @ApiDataResponse(LeadResponseDto)
  @ApiErrorResponses(
    [400, 'Filial, guruh yoki oquvchi malumotlari yaroqsiz'],
    [404, 'Lead not found'],
    [409, 'Lid allaqachon aylantirilgan'],
  )
  async convert(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConvertLeadDto,
    @CurrentAccess() access: ActorAccess,
  ) {
    const lead = await this.leads_service.convert(id, dto, access);
    await this.audit_service.record(
      { access },
      {
        action: 'lead.convert',
        entity_id: lead.id,
        summary: personName(lead),
        details: { student_id: lead.student?.id, group_id: dto.group_id },
      },
    );

    return { success: true, data: lead };
  }

  @Delete(':id')
  @RequirePermissions('leads.delete')
  @ApiOperation({
    summary: 'Lidni ochirish',
    description: 'Aylantirilgan oquvchi saqlanib qoladi.',
  })
  @ApiDataResponse(MessageResponseDto)
  @ApiErrorResponses([404, 'Lead not found'])
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentAccess() access: ActorAccess) {
    const lead = await this.leads_service.remove(id, access.education_id);
    await this.audit_service.record(
      { access },
      { action: 'lead.delete', entity_id: lead.id, summary: personName(lead) },
    );

    return { success: true, message: 'Lead deleted' };
  }
}
