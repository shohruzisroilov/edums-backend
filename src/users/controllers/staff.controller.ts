import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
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
import { UserService } from '../services/users.service';
import { UserEntity } from '../entities/user.entity';
import { ListUsersDto } from '../dtos/list_users.dto';
import { ResetPasswordDto } from '../dtos/reset_password.dto';

/**
 * Staff management from inside an organisation, as opposed to /api/users,
 * which is the super admin view of every account in the system.
 */
@ApiTags('Staff')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
@ApiErrorResponses([403, 'Bu rol uchun ruxsat yoq'])
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('staff')
export class StaffController {
  constructor(private readonly user_service: UserService) {}

  @Get()
  @Roles(SUPER_ADMIN_ROLE, UserRole.OWNER, UserRole.ADMINISTRATOR)
  @ApiOperation({
    summary: 'Xodimlar royxati',
    description:
      'Owner tashkilotning barcha xodimlarini koradi. Administrator ozi yuritadigan ' +
      'filiallardagi teacherlarni koradi.',
  })
  @ApiPaginatedResponse(UserEntity)
  findAll(@Query() query: ListUsersDto, @CurrentUser() actor: AuthTokenPayload) {
    return this.user_service.findAllForActor(query, actor);
  }

  @Get(':id')
  @Roles(SUPER_ADMIN_ROLE, UserRole.OWNER, UserRole.ADMINISTRATOR)
  @ApiOperation({ summary: 'Xodimni ID boyicha olish' })
  @ApiDataResponse(UserEntity)
  @ApiErrorResponses([403, 'Bu hisobni boshqarish huquqi yoq'], [404, 'User not found'])
  async findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthTokenPayload) {
    return { success: true, data: await this.user_service.findOneForActor(id, actor) };
  }

  @Patch(':id/password')
  @Roles(SUPER_ADMIN_ROLE, UserRole.OWNER, UserRole.ADMINISTRATOR)
  @ApiOperation({
    summary: 'Xodim parolini tiklash',
    description:
      'Yangi parol ornatiladi. Eski parolni korish mumkin emas — u bcrypt hash sifatida ' +
      'saqlanadi va oqishda umuman tanlanmaydi.',
  })
  @ApiDataResponse(UserEntity, { description: 'Parol yangilandi' })
  @ApiErrorResponses(
    [400, 'Validatsiya xatosi'],
    [403, 'Bu hisobni boshqarish huquqi yoq'],
    [404, 'User not found'],
  )
  async resetPassword(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResetPasswordDto,
    @CurrentUser() actor: AuthTokenPayload,
  ) {
    return {
      success: true,
      data: await this.user_service.resetPassword(id, dto.password, actor),
    };
  }

  @Delete(':id')
  @Roles(SUPER_ADMIN_ROLE, UserRole.OWNER, UserRole.ADMINISTRATOR)
  @ApiOperation({
    summary: 'Xodim hisobini ochirish',
    description:
      'Soft delete. Administrator faqat ozi yuritadigan filiallardagi teacherni ' +
      'ochira oladi; owner hisobini esa faqat super admin.',
  })
  @ApiDataResponse(MessageResponseDto, { description: 'Xodim ochirildi' })
  @ApiErrorResponses([403, 'Bu hisobni boshqarish huquqi yoq'], [404, 'User not found'])
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthTokenPayload) {
    await this.user_service.removeForActor(id, actor);

    return { success: true, message: 'Staff account deleted' };
  }
}
