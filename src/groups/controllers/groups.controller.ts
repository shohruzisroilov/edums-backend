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
import { BEARER_AUTH_NAME } from '../../common/constants';
import { CurrentUser } from '../../common/decorators/current_user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import {
  ApiAuthErrors,
  ApiDataResponse,
  ApiErrorResponses,
  ApiPaginatedResponse,
} from '../../common/decorators/api_response.decorator';
import { MessageResponseDto } from '../../common/dtos/error_response.dto';
import { SUPER_ADMIN_ROLE, UserRole } from '../../common/enums/user_role.enum';
import { JwtAuthGuard } from '../../common/guards/jwt_auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuthTokenPayload } from '../../common/types/auth.types';
import { GroupsService } from '../services/groups.service';
import { GroupEntity } from '../entities/group.entity';
import { CreateGroupDto, ListGroupsDto, UpdateGroupDto } from '../dtos/group.dto';

@ApiTags('Groups')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
@ApiErrorResponses([403, 'Bu rol uchun ruxsat yoq'])
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('groups')
export class GroupsController {
  constructor(private readonly groups_service: GroupsService) {}

  @Get()
  @Roles(SUPER_ADMIN_ROLE, UserRole.OWNER, UserRole.ADMINISTRATOR, UserRole.TEACHER)
  @ApiOperation({
    summary: 'Guruhlar royxati',
    description:
      'Owner tashkilotning barcha guruhlarini koradi; administrator va teacher ' +
      'faqat ozi biriktirilgan filiallardagilarni. weekday bilan kun boyicha filter.',
  })
  @ApiPaginatedResponse(GroupEntity)
  findAll(@Query() query: ListGroupsDto, @CurrentUser() actor: AuthTokenPayload) {
    return this.groups_service.findAll(query, actor);
  }

  @Get(':id')
  @Roles(SUPER_ADMIN_ROLE, UserRole.OWNER, UserRole.ADMINISTRATOR, UserRole.TEACHER)
  @ApiOperation({ summary: 'Guruhni ID boyicha olish' })
  @ApiDataResponse(GroupEntity)
  @ApiErrorResponses([404, 'Group not found'])
  async findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthTokenPayload) {
    return { success: true, data: await this.groups_service.findOne(id, actor) };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(SUPER_ADMIN_ROLE, UserRole.OWNER, UserRole.ADMINISTRATOR)
  @ApiOperation({
    summary: 'Guruh yaratish',
    description:
      'Guruh kursga boglanadi va bitta filialda ochiladi. weekdays da kamida bitta kun ' +
      'bolishi shart; teacher ixtiyoriy, lekin shu filialga biriktirilgan bolishi kerak.',
  })
  @ApiDataResponse(GroupEntity, { status: 201, description: 'Guruh yaratildi' })
  @ApiErrorResponses(
    [400, 'Validatsiya xatosi, vaqt notogri yoki teacher bu filialda emas'],
    [404, 'Course yoki education center topilmadi'],
    [409, 'Bu filialda shu nomli guruh bor'],
  )
  async create(@Body() dto: CreateGroupDto, @CurrentUser() actor: AuthTokenPayload) {
    return { success: true, data: await this.groups_service.create(dto, actor) };
  }

  @Patch(':id')
  @Roles(SUPER_ADMIN_ROLE, UserRole.OWNER, UserRole.ADMINISTRATOR)
  @ApiOperation({
    summary: 'Guruhni tahrirlash',
    description:
      'Filial ozgartirilmaydi — guruhni kochirish oquvchilarni ham kochirishni bildiradi.',
  })
  @ApiDataResponse(GroupEntity, { description: 'Guruh yangilandi' })
  @ApiErrorResponses([400, 'Validatsiya xatosi'], [404, 'Not found'], [409, 'Nom band'])
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateGroupDto,
    @CurrentUser() actor: AuthTokenPayload,
  ) {
    return { success: true, data: await this.groups_service.update(id, dto, actor) };
  }

  @Delete(':id')
  @Roles(SUPER_ADMIN_ROLE, UserRole.OWNER, UserRole.ADMINISTRATOR)
  @ApiOperation({ summary: 'Guruhni ochirish', description: 'Soft delete.' })
  @ApiDataResponse(MessageResponseDto, { description: 'Guruh ochirildi' })
  @ApiErrorResponses([404, 'Group not found'])
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthTokenPayload) {
    await this.groups_service.remove(id, actor);

    return { success: true, message: 'Group deleted' };
  }
}
