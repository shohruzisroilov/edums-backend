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
import { SubscriptionEntity } from '../../subscriptions/entities/subscription.entity';
import { SuperAdminAuthGuard } from '../../super_admin/guards/super_admin_auth.guard';
import { UserEntity } from '../../users/entities/user.entity';
import { ResetPasswordDto } from '../../users/dtos/user.dto';
import { EducationsService } from '../services/educations.service';
import { EducationEntity } from '../entities/education.entity';
import {
  CreateEducationOwnerDto,
  CreateEducationDto,
  ListEducationsDto,
  UpdateEducationDto,
  UpdateEducationOwnerDto,
} from '../dtos/education.dto';

@ApiTags('Educations (Super Admin)')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
@UseGuards(SuperAdminAuthGuard)
@Controller('educations')
export class EducationsController {
  constructor(private readonly educations_service: EducationsService) {}

  @Get()
  @ApiOperation({
    summary: 'Oquv markazlar royxati',
    description: 'Nom/telefon boyicha qidiruv, status boyicha filter.',
  })
  @ApiPaginatedResponse(EducationEntity)
  findAll(@Query() query: ListEducationsDto) {
    return this.educations_service.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Markazni ID boyicha olish' })
  @ApiDataResponse(EducationEntity)
  @ApiErrorResponses([404, 'Education not found'])
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return { success: true, data: await this.educations_service.findOne(id) };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Yangi oquv markaz qoshish',
    description:
      'Markaz bilan birga uning Owner roli va bepul sinov muddati ochiladi. Keyingi qadam — ' +
      'POST /api/educations/:id/owners orqali birinchi foydalanuvchini yaratish.',
  })
  @ApiDataResponse(EducationEntity, { status: 201, description: 'Markaz yaratildi' })
  @ApiErrorResponses([400, 'Validatsiya xatosi'], [409, 'Bu telefon raqami band'])
  async create(@Body() dto: CreateEducationDto) {
    return { success: true, data: await this.educations_service.create(dto) };
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Markazni tahrirlash',
    description: 'status active bolmasa, markaz foydalanuvchilari tizimga kira olmaydi.',
  })
  @ApiDataResponse(EducationEntity, { description: 'Markaz yangilandi' })
  @ApiErrorResponses([400, 'Validatsiya xatosi'], [404, 'Not found'], [409, 'Telefon band'])
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateEducationDto) {
    return { success: true, data: await this.educations_service.update(id, dto) };
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Markazni ochirish',
    description: 'Markaz va unga tegishli barcha malumotlar ochiriladi, telefon raqami boshaydi.',
  })
  @ApiDataResponse(MessageResponseDto, { description: 'Markaz ochirildi' })
  @ApiErrorResponses([404, 'Education not found'])
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    await this.educations_service.remove(id);

    return { success: true, message: 'Education deleted' };
  }

  @Get(':id/subscriptions')
  @ApiOperation({
    summary: 'Markaz obunalari tarixi',
    description: 'Sinov va pulli davrlar, yangisi birinchi.',
  })
  @ApiArrayResponse(SubscriptionEntity)
  @ApiErrorResponses([404, 'Education not found'])
  async findSubscriptions(@Param('id', ParseUUIDPipe) id: string) {
    return { success: true, data: await this.educations_service.findSubscriptions(id) };
  }

  @Get(':id/owners')
  @ApiOperation({ summary: 'Markaz ownerlari' })
  @ApiArrayResponse(UserEntity)
  @ApiErrorResponses([404, 'Education not found'])
  async findOwners(@Param('id', ParseUUIDPipe) id: string) {
    return { success: true, data: await this.educations_service.findOwners(id) };
  }

  @Post(':id/owners')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Markazga owner qoshish',
    description:
      'Foydalanuvchi markazning Owner roli bilan yaratiladi — u barcha ruxsatlarga ega ' +
      'va qolgan rollar hamda foydalanuvchilarni ozi yaratadi.',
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

  @Patch(':id/owners/:user_id/password')
  @ApiOperation({
    summary: 'Owner parolini tiklash',
    description: 'Faqat Owner rolidagi foydalanuvchilar uchun.',
  })
  @ApiDataResponse(UserEntity, { description: 'Parol yangilandi' })
  @ApiErrorResponses([400, 'Validatsiya xatosi'], [404, 'Education yoki owner topilmadi'])
  async resetOwnerPassword(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('user_id', ParseUUIDPipe) user_id: string,
    @Body() dto: ResetPasswordDto,
  ) {
    return {
      success: true,
      data: await this.educations_service.resetOwnerPassword(id, user_id, dto.password),
    };
  }

  @Patch(':id/owners/:user_id')
  @ApiOperation({
    summary: 'Owner maʼlumotlarini tahrirlash',
    description: 'Faqat Owner rolidagi foydalanuvchilar uchun.',
  })
  @ApiDataResponse(UserEntity, { description: 'Owner yangilandi' })
  @ApiErrorResponses(
    [400, 'Validatsiya xatosi'],
    [403, 'Markazda kamida bitta faol owner qolishi kerak'],
    [404, 'Education yoki owner topilmadi'],
    [409, 'Bu telefon raqami band'],
  )
  async updateOwner(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('user_id', ParseUUIDPipe) user_id: string,
    @Body() dto: UpdateEducationOwnerDto,
  ) {
    return {
      success: true,
      data: await this.educations_service.updateOwner(id, user_id, dto),
    };
  }

  @Delete(':id/owners/:user_id')
  @ApiOperation({
    summary: 'Ownerni ochirish',
    description:
      'Faqat Owner rolidagi foydalanuvchilar uchun. Kamida bitta faol owner qolishi shart.',
  })
  @ApiDataResponse(MessageResponseDto, { description: 'Owner ochirildi' })
  @ApiErrorResponses(
    [403, 'Markazda kamida bitta faol owner qolishi kerak'],
    [404, 'Education yoki owner topilmadi'],
  )
  async deleteOwner(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('user_id', ParseUUIDPipe) user_id: string,
  ) {
    await this.educations_service.deleteOwner(id, user_id);

    return { success: true, message: 'Owner deleted' };
  }
}
