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
  ApiArrayResponse,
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
import { UserEntity } from '../../users/entities/user.entity';
import { EducationCentersService } from '../services/education_centers.service';
import { EducationCenterEntity } from '../entities/education_center.entity';
import { CreateCenterStaffDto } from '../dtos/create_center_staff.dto';
import { CreateEducationCenterDto } from '../dtos/create_education_center.dto';
import { ListEducationCentersDto } from '../dtos/list_education_centers.dto';
import { UpdateEducationCenterDto } from '../dtos/update_education_center.dto';

@ApiTags('Education Centers')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
@ApiErrorResponses([403, 'Bu rol uchun ruxsat yoq'])
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('education_centers')
export class EducationCentersController {
  constructor(private readonly centers_service: EducationCentersService) {}

  @Get()
  @Roles(SUPER_ADMIN_ROLE, UserRole.OWNER, UserRole.ADMINISTRATOR, UserRole.TEACHER)
  @ApiOperation({
    summary: 'Filiallar royxati',
    description:
      'Owner oz tashkilotining barcha filiallarini koradi; administrator va teacher ' +
      'faqat ozi biriktirilgan filiallarni. Bu bazadan aniqlanadi, query ga bogliq emas.',
  })
  @ApiPaginatedResponse(EducationCenterEntity)
  findAll(@Query() query: ListEducationCentersDto, @CurrentUser() actor: AuthTokenPayload) {
    return this.centers_service.findAll(query, actor);
  }

  @Get(':id')
  @Roles(SUPER_ADMIN_ROLE, UserRole.OWNER, UserRole.ADMINISTRATOR, UserRole.TEACHER)
  @ApiOperation({ summary: 'Filialni ID boyicha olish' })
  @ApiDataResponse(EducationCenterEntity)
  @ApiErrorResponses([404, 'Education center not found'])
  async findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthTokenPayload) {
    return { success: true, data: await this.centers_service.findOne(id, actor) };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(SUPER_ADMIN_ROLE, UserRole.OWNER)
  @ApiOperation({
    summary: 'Yangi filial ochish',
    description:
      'Bitta talim tashkiloti bir nechta filialga ega bolishi mumkin. Filial ochish owner ' +
      'huquqida. education_id ni faqat super admin yuboradi; owner uchun tokendan olinadi.',
  })
  @ApiDataResponse(EducationCenterEntity, { status: 201, description: 'Filial yaratildi' })
  @ApiErrorResponses(
    [400, 'Validatsiya xatosi yoki super admin uchun education_id yoq'],
    [404, 'Education not found'],
    [409, 'Bu tashkilotda telefon raqami band'],
  )
  async create(@Body() dto: CreateEducationCenterDto, @CurrentUser() actor: AuthTokenPayload) {
    return { success: true, data: await this.centers_service.create(dto, actor) };
  }

  @Patch(':id')
  @Roles(SUPER_ADMIN_ROLE, UserRole.OWNER)
  @ApiOperation({ summary: 'Filialni tahrirlash' })
  @ApiDataResponse(EducationCenterEntity, { description: 'Filial yangilandi' })
  @ApiErrorResponses([400, 'Validatsiya xatosi'], [404, 'Not found'], [409, 'Telefon band'])
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateEducationCenterDto,
    @CurrentUser() actor: AuthTokenPayload,
  ) {
    return { success: true, data: await this.centers_service.update(id, dto, actor) };
  }

  @Delete(':id')
  @Roles(SUPER_ADMIN_ROLE, UserRole.OWNER)
  @ApiOperation({ summary: 'Filialni ochirish', description: 'Soft delete.' })
  @ApiDataResponse(MessageResponseDto, { description: 'Filial ochirildi' })
  @ApiErrorResponses([404, 'Education center not found'])
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthTokenPayload) {
    await this.centers_service.remove(id, actor);

    return { success: true, message: 'Education center deleted' };
  }

  @Get(':id/staff')
  @Roles(SUPER_ADMIN_ROLE, UserRole.OWNER, UserRole.ADMINISTRATOR)
  @ApiOperation({
    summary: 'Filial xodimlari royxati',
    description: 'Shu filialga biriktirilgan administrator va teacherlar.',
  })
  @ApiArrayResponse(UserEntity)
  @ApiErrorResponses([404, 'Education center not found'])
  async findStaff(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthTokenPayload) {
    return { success: true, data: await this.centers_service.findStaff(id, actor) };
  }

  @Post(':id/staff')
  @HttpCode(HttpStatus.CREATED)
  @Roles(SUPER_ADMIN_ROLE, UserRole.OWNER, UserRole.ADMINISTRATOR)
  @ApiOperation({
    summary: 'Filialga yangi xodim qoshish',
    description:
      'Owner uchun role administrator yoki teacher; administrator esa faqat teacher ' +
      'qosha oladi. Xodim shu filialdan boshlaydi; qolgan ' +
      'filiallarga POST /:id/staff/:user_id orqali biriktiriladi.',
  })
  @ApiDataResponse(UserEntity, { status: 201, description: 'Xodim yaratildi' })
  @ApiErrorResponses(
    [400, 'Validatsiya xatosi'],
    [404, 'Education center not found'],
    [409, 'Bu telefon raqami band'],
  )
  async createStaff(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateCenterStaffDto,
    @CurrentUser() actor: AuthTokenPayload,
  ) {
    return { success: true, data: await this.centers_service.createStaff(id, dto, actor) };
  }

  @Post(':id/staff/:user_id')
  @Roles(SUPER_ADMIN_ROLE, UserRole.OWNER)
  @ApiOperation({
    summary: 'Mavjud xodimni shu filialga ham biriktirish',
    description:
      'Bitta xodim bir nechta filialga masul bolishi mumkin. Xodim ayni tashkilotga tegishli ' +
      'bolishi kerak; owner biriktirilmaydi — u barcha filiallarni allaqachon qamraydi.',
  })
  @ApiDataResponse(UserEntity, { description: 'Xodim filialga biriktirildi' })
  @ApiErrorResponses(
    [400, 'Owner biriktirilmaydi yoki xodim boshqa tashkilotda'],
    [404, 'Education center yoki user topilmadi'],
  )
  async attachStaff(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('user_id', ParseUUIDPipe) user_id: string,
    @CurrentUser() actor: AuthTokenPayload,
  ) {
    return { success: true, data: await this.centers_service.attachStaff(id, user_id, actor) };
  }

  @Delete(':id/staff/:user_id')
  @ApiOperation({
    summary: 'Xodimni shu filialdan uzish',
    description:
      'Hisob ochirilmaydi, faqat filial biriktiruvi olinadi. Yagona filialini uzib bolmaydi — ' +
      'u holda hisobning ozini ochirish kerak.',
  })
  @Roles(SUPER_ADMIN_ROLE, UserRole.OWNER)
  @ApiDataResponse(UserEntity, { description: 'Biriktiruv olindi' })
  @ApiErrorResponses(
    [400, 'Bu xodimning yagona filiali'],
    [404, 'Education center yoki biriktiruv topilmadi'],
  )
  async detachStaff(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('user_id', ParseUUIDPipe) user_id: string,
    @CurrentUser() actor: AuthTokenPayload,
  ) {
    return { success: true, data: await this.centers_service.detachStaff(id, user_id, actor) };
  }
}
