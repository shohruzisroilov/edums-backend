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
import {
  ApiAuthErrors,
  ApiDataResponse,
  ApiErrorResponses,
  ApiPaginatedResponse,
} from '../../common/decorators/api_response.decorator';
import { MessageResponseDto } from '../../common/dtos/error_response.dto';
import { SuperAdminAuthGuard } from '../../super_admin/guards/super_admin_auth.guard';
import { UserService } from '../services/users.service';
import { UserEntity } from '../entities/user.entity';
import { CreateOwnerDto } from '../dtos/create_owner.dto';
import { ListUsersDto } from '../dtos/list_users.dto';
import { UpdateUserDto } from '../dtos/update_user.dto';

@ApiTags('Users (Super Admin)')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
@UseGuards(SuperAdminAuthGuard)
@Controller('users')
export class UserController {
  constructor(private readonly user_service: UserService) {}

  @Get()
  @ApiOperation({
    summary: 'Foydalanuvchilar royxati',
    description: 'Ism/familiya/telefon boyicha qidiruv; rol, tashkilot va markaz boyicha filter.',
  })
  @ApiPaginatedResponse(UserEntity)
  async findAll(@Query() query: ListUsersDto) {
    return this.user_service.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Foydalanuvchini ID boyicha olish' })
  @ApiDataResponse(UserEntity)
  @ApiErrorResponses([404, 'User not found'])
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return { success: true, data: await this.user_service.findOne(id) };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Yangi owner yaratish',
    description:
      'Super admin faqat owner qoshadi — role avtomatik owner, faqat education_id ' +
      'yuboriladi. Owner butun tashkilotni, ya’ni barcha filiallarni qamraydi, ' +
      'shuning uchun unga filial biriktirilmaydi. Administrator va teacher hisoblari ' +
      'tashkilot ichida — POST /api/education_centers/:id/staff orqali ochiladi.',
  })
  @ApiDataResponse(UserEntity, { status: 201, description: 'Owner yaratildi' })
  @ApiErrorResponses(
    [400, 'Validatsiya xatosi yoki education_id korsatilmagan'],
    [404, 'Education topilmadi'],
    [409, 'Bu telefon raqami band'],
  )
  async create(@Body() dto: CreateOwnerDto) {
    return { success: true, data: await this.user_service.createOwner(dto) };
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Foydalanuvchini tahrirlash',
    description:
      'role, education_id va filial biriktiruvi bu yerda ozgartirilmaydi — filiallar ' +
      '/api/education_centers/:id/staff/:user_id orqali boshqariladi.',
  })
  @ApiDataResponse(UserEntity, { description: 'Foydalanuvchi yangilandi' })
  @ApiErrorResponses(
    [400, 'Validatsiya xatosi'],
    [404, 'User not found'],
    [409, 'Bu telefon raqami band'],
  )
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateUserDto) {
    return { success: true, data: await this.user_service.update(id, dto) };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Foydalanuvchini ochirish', description: 'Soft delete.' })
  @ApiDataResponse(MessageResponseDto, { description: 'Foydalanuvchi ochirildi' })
  @ApiErrorResponses([404, 'User not found'])
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    await this.user_service.remove(id);

    return { success: true, message: 'User deleted' };
  }
}
