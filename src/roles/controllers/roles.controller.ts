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
import {
  RequireAnyPermission,
  RequirePermissions,
} from '../../access/decorators/require_permissions.decorator';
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
import { CreateRoleDto, ListRolesDto, RoleResponseDto, UpdateRoleDto } from '../dtos/role.dto';
import { RolesService } from '../services/roles.service';

@ApiTags('Roles')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
@ApiErrorResponses([403, 'Ruxsat yetmaydi'])
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('roles')
export class RolesController {
  constructor(
    private readonly roles_service: RolesService,
    private readonly audit_service: AuditService,
  ) {}

  @Get()
  @RequireAnyPermission('roles.view', 'users.create', 'users.update')
  @ApiOperation({
    summary: 'Markaz rollari',
    description:
      'Owner birinchi, qolganlari yaratilgan tartibda. Har birida users_count. ' +
      'roles.view, users.create yoki users.update dan biri yetarli — foydalanuvchi ' +
      'formasida rol tanlash uchun kerak.',
  })
  @ApiArrayResponse(RoleResponseDto)
  async findAll(@Query() query: ListRolesDto, @CurrentAccess() access: ActorAccess) {
    return { success: true, data: await this.roles_service.findAll(query, access) };
  }

  @Get(':id')
  @RequirePermissions('roles.view')
  @ApiOperation({ summary: 'Rolni ID boyicha olish' })
  @ApiDataResponse(RoleResponseDto)
  @ApiErrorResponses([404, 'Role not found'])
  async findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentAccess() access: ActorAccess) {
    return { success: true, data: await this.roles_service.findOne(id, access) };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('roles.create')
  @ApiOperation({
    summary: 'Yangi rol yaratish',
    description: 'Rolga faqat yaratuvchining ozida bor ruxsatlarni berish mumkin.',
  })
  @ApiDataResponse(RoleResponseDto, { status: 201, description: 'Rol yaratildi' })
  @ApiErrorResponses([400, 'Validatsiya xatosi'], [409, 'Bu nomdagi rol mavjud'])
  async create(@Body() dto: CreateRoleDto, @CurrentAccess() access: ActorAccess) {
    const role = await this.roles_service.create(dto, access);
    await this.audit_service.record(
      { access },
      {
        action: 'role.create',
        entity_id: role.id,
        summary: role.name,
        details: { permissions: role.permissions },
      },
    );

    return { success: true, data: role };
  }

  @Patch(':id')
  @RequirePermissions('roles.update')
  @ApiOperation({
    summary: 'Rolni tahrirlash',
    description:
      'permissions yuborilsa, royxat toliq almashtiriladi. Owner rolini tahrirlab bolmaydi. ' +
      'Ozgarish shu rolga ega barcha foydalanuvchilarga darhol tasir qiladi.',
  })
  @ApiDataResponse(RoleResponseDto, { description: 'Rol yangilandi' })
  @ApiErrorResponses(
    [400, 'Validatsiya xatosi'],
    [404, 'Role not found'],
    [409, 'Bu nomdagi rol mavjud'],
  )
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRoleDto,
    @CurrentAccess() access: ActorAccess,
  ) {
    const role = await this.roles_service.update(id, dto, access);
    await this.audit_service.record(
      { access },
      { action: 'role.update', entity_id: role.id, summary: role.name, details: dto },
    );

    return { success: true, data: role };
  }

  @Delete(':id')
  @RequirePermissions('roles.delete')
  @ApiOperation({
    summary: 'Rolni ochirish',
    description: 'Faqat hech kimga biriktirilmagan rol ochiriladi. Owner rolini ochirib bolmaydi.',
  })
  @ApiDataResponse(MessageResponseDto, { description: 'Rol ochirildi' })
  @ApiErrorResponses([404, 'Role not found'], [409, 'Rol foydalanuvchilarga biriktirilgan'])
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentAccess() access: ActorAccess) {
    const role = await this.roles_service.remove(id, access);
    await this.audit_service.record(
      { access },
      { action: 'role.delete', entity_id: role.id, summary: role.name },
    );

    return { success: true, message: 'Role deleted' };
  }
}
