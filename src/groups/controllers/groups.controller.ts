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
import { ANY_PERMISSIONS_KEY, RequireAnyPermission, RequirePermissions } from '../../access/decorators/require_permissions.decorator';
import { PermissionsGuard } from '../../access/guards/permissions.guard';
import { AuditService } from '../../audit/services/audit.service';
import { BEARER_AUTH_NAME } from '../../common/constants';
import {
  ApiArrayResponse,
  ApiAuthErrors,
  ApiDataResponse,
  ApiErrorResponses,
  ApiPaginatedResponse,
} from '../../common/decorators/api_response.decorator';
import { MessageResponseDto } from '../../common/dtos/error_response.dto';
import { JwtAuthGuard } from '../../common/guards/jwt_auth.guard';
import { ActorAccess } from '../../common/types/auth.types';
import {
  CreateGroupDto,
  GroupResponseDto,
  ListGroupsDto,
  ScheduleQueryDto,
  UpdateGroupDto,
} from '../dtos/group.dto';
import { GroupsService } from '../services/groups.service';

@ApiTags('Groups')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
@ApiErrorResponses([403, 'Ruxsat yetmaydi'])
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('groups')
export class GroupsController {
  constructor(
    private readonly groups_service: GroupsService,
    private readonly audit_service: AuditService,
  ) {}

  @Get()
  @RequireAnyPermission('groups.view', 'groups.view_own')
  @ApiOperation({
    summary: 'Guruhlar',
    description: 'Nomi boyicha qidiruv; filial, kurs, oqituvchi va holat boyicha filter.',
  })
  @ApiPaginatedResponse(GroupResponseDto)
  findAll(@Query() query: ListGroupsDto, @CurrentAccess() access: ActorAccess) {
    return this.groups_service.findAll(query, access);
  }

  // Declared before ':id' so that "schedule" is not parsed as an id.
  @Get('schedule')
  @RequireAnyPermission('groups.view', 'groups.view_own')
  @ApiOperation({
    summary: 'Dars jadvali',
    description: 'Barcha faol guruhlar (sahifalanmaydi), dars vaqti boyicha tartiblangan.',
  })
  @ApiArrayResponse(GroupResponseDto)
  async findSchedule(@Query() query: ScheduleQueryDto, @CurrentAccess() access: ActorAccess) {
    return {
      success: true,
      data: await this.groups_service.findSchedule(query, access),
    };
  }

  @Get(':id')
  @RequireAnyPermission('groups.view', 'groups.view_own')
  @ApiOperation({ summary: 'Guruhni ID boyicha olish' })
  @ApiDataResponse(GroupResponseDto)
  @ApiErrorResponses([404, 'Group not found'])
  async findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentAccess() access: ActorAccess) {
    return { success: true, data: await this.groups_service.findOne(id, access) };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('groups.create')
  @ApiOperation({
    summary: 'Guruh ochish',
    description:
      'Narx berilmasa — kurs narxi. Xona yoki oqituvchi shu vaqtda boshqa faol guruhda ' +
      'band bolsa — 409.',
  })
  @ApiDataResponse(GroupResponseDto, { status: 201 })
  @ApiErrorResponses(
    [400, 'Validatsiya xatosi; kurs, filial, xona yoki oqituvchi yaroqsiz'],
    [409, 'Xona yoki oqituvchi band'],
  )
  async create(@Body() dto: CreateGroupDto, @CurrentAccess() access: ActorAccess) {
    const group = await this.groups_service.create(dto, access.education_id);
    await this.audit_service.record(
      { access },
      { action: 'group.create', entity_id: group.id, summary: group.name, details: dto },
    );

    return { success: true, data: group };
  }

  @Patch(':id')
  @RequirePermissions('groups.update')
  @ApiOperation({
    summary: 'Guruhni tahrirlash',
    description: 'status: finished — guruh jadvaldan va band vaqtlar tekshiruvidan chiqadi.',
  })
  @ApiDataResponse(GroupResponseDto)
  @ApiErrorResponses([404, 'Group not found'], [409, 'Xona yoki oqituvchi band'])
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateGroupDto,
    @CurrentAccess() access: ActorAccess,
  ) {
    const group = await this.groups_service.update(id, dto, access.education_id);
    await this.audit_service.record(
      { access },
      { action: 'group.update', entity_id: group.id, summary: group.name, details: dto },
    );

    return { success: true, data: group };
  }

  @Delete(':id')
  @RequirePermissions('groups.delete')
  @ApiOperation({
    summary: 'Guruhni ochirish',
    description: 'Oquvchilari yoki tolovlari bor guruh — 409; uni tugatilgan deb belgilash mumkin.',
  })
  @ApiDataResponse(MessageResponseDto)
  @ApiErrorResponses([404, 'Group not found'], [409, 'Guruhda oquvchilar bor'])
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentAccess() access: ActorAccess) {
    const group = await this.groups_service.remove(id, access.education_id);
    await this.audit_service.record(
      { access },
      { action: 'group.delete', entity_id: group.id, summary: group.name },
    );

    return { success: true, message: 'Group deleted' };
  }
}
