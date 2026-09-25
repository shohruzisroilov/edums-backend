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
  ApiArrayResponse,
  ApiAuthErrors,
  ApiDataResponse,
  ApiErrorResponses,
  ApiPaginatedResponse,
} from '../../common/decorators/api_response.decorator';
import { MessageResponseDto } from '../../common/dtos/error_response.dto';
import { JwtAuthGuard } from '../../common/guards/jwt_auth.guard';
import { ActorAccess } from '../../common/types/auth.types';
import { personName } from '../../common/utils/names';
import { UsersService } from '../services/users.service';
import { UserEntity } from '../entities/user.entity';
import {
  CreateUserDto,
  ListUsersDto,
  ResetPasswordDto,
  UpdateUserDto,
  UserOptionDto,
} from '../dtos/user.dto';

/**
 * Accounts of the caller's own education. Every query is scoped by the
 * education on the caller's account; another education's user is a 404.
 */
@ApiTags('Users')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
@ApiErrorResponses([403, 'Ruxsat yetmaydi'])
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('users')
export class UsersController {
  constructor(
    private readonly users_service: UsersService,
    private readonly audit_service: AuditService,
  ) {}

  @Get()
  @RequirePermissions('users.view')
  @ApiOperation({
    summary: 'Foydalanuvchilar royxati',
    description: 'Ism/familiya/telefon boyicha qidiruv; rol va holat boyicha filter.',
  })
  @ApiPaginatedResponse(UserEntity)
  findAll(@Query() query: ListUsersDto, @CurrentAccess() access: ActorAccess) {
    return this.users_service.findAll(query, access);
  }

  // Declared before ':id' so that "options" is not parsed as an id.
  @Get('options')
  @ApiOperation({
    summary: 'Faol foydalanuvchilar (tanlash uchun)',
    description:
      'Login yetarli: faqat id va ism — masalan, guruhga oqituvchi tanlash uchun. ' +
      'Telefon va rollar qaytmaydi.',
  })
  @ApiArrayResponse(UserOptionDto)
  async findOptions(@CurrentAccess() access: ActorAccess) {
    return { success: true, data: await this.users_service.findOptions(access.education_id) };
  }

  @Get(':id')
  @RequirePermissions('users.view')
  @ApiOperation({ summary: 'Foydalanuvchini ID boyicha olish' })
  @ApiDataResponse(UserEntity)
  @ApiErrorResponses([404, 'User not found'])
  async findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentAccess() access: ActorAccess) {
    return { success: true, data: await this.users_service.findOne(id, access.education_id) };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('users.create')
  @ApiOperation({
    summary: 'Yangi foydalanuvchi qoshish',
    description:
      'Kamida bitta rol. Ozingizda yoq ruxsatli rolni biriktira olmaysiz; ' +
      'Owner rolini faqat owner biriktiradi.',
  })
  @ApiDataResponse(UserEntity, { status: 201, description: 'Foydalanuvchi yaratildi' })
  @ApiErrorResponses([400, 'Validatsiya xatosi yoki rol topilmadi'], [409, 'Telefon band'])
  async create(@Body() dto: CreateUserDto, @CurrentAccess() access: ActorAccess) {
    const user = await this.users_service.create(dto, access);
    await this.audit_service.record(
      { access },
      {
        action: 'user.create',
        entity_id: user.id,
        summary: personName(user),
        details: { phone_number: dto.phone_number, roles: user.roles.map((role) => role.name) },
      },
    );

    return { success: true, data: user };
  }

  @Patch(':id')
  @RequirePermissions('users.update')
  @ApiOperation({
    summary: 'Foydalanuvchini tahrirlash',
    description:
      'role_ids yuborilsa, rollar toliq almashtiriladi. Oz rollaringiz va holatingizni ' +
      'ozgartira olmaysiz. Markazda kamida bitta faol owner qolishi shart.',
  })
  @ApiDataResponse(UserEntity, { description: 'Foydalanuvchi yangilandi' })
  @ApiErrorResponses(
    [400, 'Validatsiya xatosi yoki rol topilmadi'],
    [404, 'User not found'],
    [409, 'Telefon band'],
  )
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
    @CurrentAccess() access: ActorAccess,
  ) {
    const user = await this.users_service.update(id, dto, access);
    await this.audit_service.record(
      { access },
      { action: 'user.update', entity_id: user.id, summary: personName(user), details: dto },
    );

    return { success: true, data: user };
  }

  @Patch(':id/password')
  @RequirePermissions('users.update')
  @ApiOperation({
    summary: 'Foydalanuvchi parolini tiklash',
    description: 'Eski parolni korish mumkin emas — u bcrypt hash sifatida saqlanadi.',
  })
  @ApiDataResponse(UserEntity, { description: 'Parol yangilandi' })
  @ApiErrorResponses([400, 'Validatsiya xatosi'], [404, 'User not found'])
  async resetPassword(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResetPasswordDto,
    @CurrentAccess() access: ActorAccess,
  ) {
    const user = await this.users_service.resetPassword(id, dto.password, access);
    await this.audit_service.record(
      { access },
      { action: 'user.password_reset', entity_id: user.id, summary: personName(user) },
    );

    return { success: true, data: user };
  }

  @Delete(':id')
  @RequirePermissions('users.delete')
  @ApiOperation({ summary: 'Foydalanuvchini ochirish', description: 'Soft delete.' })
  @ApiDataResponse(MessageResponseDto, { description: 'Foydalanuvchi ochirildi' })
  @ApiErrorResponses([404, 'User not found'])
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentAccess() access: ActorAccess) {
    const user = await this.users_service.remove(id, access);
    await this.audit_service.record(
      { access },
      { action: 'user.delete', entity_id: user.id, summary: personName(user) },
    );

    return { success: true, message: 'User deleted' };
  }
}
