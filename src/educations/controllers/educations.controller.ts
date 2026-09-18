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
  ApiArrayResponse,
  ApiAuthErrors,
  ApiDataResponse,
  ApiErrorResponses,
  ApiPaginatedResponse,
} from '../../common/decorators/api_response.decorator';
import { MessageResponseDto } from '../../common/dtos/error_response.dto';
import { SuperAdminAuthGuard } from '../../super_admin/guards/super_admin_auth.guard';
import { UserEntity } from '../../users/entities/user.entity';
import { EducationsService } from '../services/educations.service';
import { EducationEntity } from '../entities/education.entity';
import { EducationSubscriptionEntity } from '../entities/education_subscription.entity';
import { AssignTariffDto } from '../dtos/assign_tariff.dto';
import { CreateEducationOwnerDto } from '../dtos/create_education_owner.dto';
import { CreateEducationDto } from '../dtos/create_education.dto';
import { ListEducationsDto } from '../dtos/list_educations.dto';
import { UpdateEducationDto } from '../dtos/update_education.dto';

@ApiTags('Educations (Super Admin)')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
@UseGuards(SuperAdminAuthGuard)
@Controller('educations')
export class EducationsController {
  constructor(private readonly educations_service: EducationsService) {}

  @Get()
  @ApiOperation({
    summary: 'Ta’lim tashkilotlari ro‘yxati',
    description: 'Nom/telefon boyicha qidiruv, status va tarif boyicha filter. Markazlari bilan.',
  })
  @ApiPaginatedResponse(EducationEntity)
  async findAll(@Query() query: ListEducationsDto) {
    return this.educations_service.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Tashkilotni ID boyicha olish' })
  @ApiDataResponse(EducationEntity)
  @ApiErrorResponses([404, 'Education not found'])
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return { success: true, data: await this.educations_service.findOne(id) };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Yangi tashkilot qoshish',
    description:
      'Markazlar (filiallar) keyin POST /api/education_centers orqali qoshiladi. ' +
      'tariff_id yuborilsa, obuna shu zahoti boshlanadi va subscription_ends_at hisoblanadi.',
  })
  @ApiDataResponse(EducationEntity, { status: 201, description: 'Tashkilot yaratildi' })
  @ApiErrorResponses(
    [400, 'Validatsiya xatosi yoki tarif nofaol'],
    [404, 'Tariff not found'],
    [409, 'Bu telefon raqami band'],
  )
  async create(@Body() dto: CreateEducationDto) {
    return { success: true, data: await this.educations_service.create(dto) };
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Tashkilotni tahrirlash',
    description: 'Tarif bu yerda ozgartirilmaydi — PATCH /educations/:id/tariff ishlatiladi.',
  })
  @ApiDataResponse(EducationEntity, { description: 'Tashkilot yangilandi' })
  @ApiErrorResponses([400, 'Validatsiya xatosi'], [404, 'Not found'], [409, 'Telefon band'])
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateEducationDto) {
    return { success: true, data: await this.educations_service.update(id, dto) };
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Tashkilotni ochirish',
    description: 'Soft delete — barcha markazlari ham kirish uchun yopiladi.',
  })
  @ApiDataResponse(MessageResponseDto, { description: 'Tashkilot ochirildi' })
  @ApiErrorResponses([404, 'Education not found'])
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    await this.educations_service.remove(id);

    return { success: true, message: 'Education deleted' };
  }

  @Patch(':id/tariff')
  @ApiOperation({
    summary: 'Tashkilotga tarif biriktirish',
    description:
      'Obuna butun tashkilot uchun — barcha filiallariga tegishli. Joriy davr yopiladi va ' +
      'bugundan yangi davr ochiladi; eskisi tarixda o‘zgarmasdan qoladi. ' +
      'tariff_id: null yuborilsa obuna bekor qilinadi.',
  })
  @ApiDataResponse(EducationEntity, { description: 'Tarif biriktirildi' })
  @ApiErrorResponses([400, 'Tarif nofaol'], [404, 'Education yoki tariff topilmadi'])
  async assignTariff(@Param('id', ParseUUIDPipe) id: string, @Body() dto: AssignTariffDto) {
    return { success: true, data: await this.educations_service.assignTariff(id, dto.tariff_id) };
  }

  @Get(':id/subscriptions')
  @ApiOperation({
    summary: 'Obunalar tarixi',
    description:
      'Har bir obuna davri alohida yozuv: tarif nomi, narxi va limitlari o‘sha paytdagi ' +
      'holatida saqlanadi, shuning uchun tarif keyin tahrirlansa ham tarix o‘zgarmaydi.',
  })
  @ApiArrayResponse(EducationSubscriptionEntity)
  @ApiErrorResponses([404, 'Education not found'])
  async findSubscriptions(@Param('id', ParseUUIDPipe) id: string) {
    return { success: true, data: await this.educations_service.findSubscriptions(id) };
  }

  @Get(':id/owners')
  @ApiOperation({
    summary: 'Tashkilot ownerlari royxati',
    description: 'Owner — tashkilotning asosiy roli, barcha filiallarni qamraydi.',
  })
  @ApiArrayResponse(UserEntity)
  @ApiErrorResponses([404, 'Education not found'])
  async findOwners(@Param('id', ParseUUIDPipe) id: string) {
    return { success: true, data: await this.educations_service.findOwners(id) };
  }

  @Post(':id/owners')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Tashkilotga owner qoshish',
    description:
      'role avtomatik owner, education_id esa URL dan olinadi. Owner filial ochadi, ' +
      'administrator qoshadi hamda barcha filiallarni koradi — shuning uchun ' +
      'unga alohida filial biriktirilmaydi.',
  })
  @ApiDataResponse(UserEntity, { status: 201, description: 'Owner yaratildi' })
  @ApiErrorResponses(
    [400, 'Validatsiya xatosi'],
    [404, 'Education not found'],
    [409, 'Bu telefon raqami band'],
  )
  async createOwner(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CreateEducationOwnerDto) {
    return { success: true, data: await this.educations_service.createOwner(id, dto) };
  }
}
