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
import { TariffsService } from '../services/tariffs.service';
import { TariffEntity } from '../entities/tariff.entity';
import { CreateTariffDto } from '../dtos/create_tariff.dto';
import { ListTariffsDto } from '../dtos/list_tariffs.dto';
import { UpdateTariffDto } from '../dtos/update_tariff.dto';

@ApiTags('Tariffs (Super Admin)')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
@UseGuards(SuperAdminAuthGuard)
@Controller('tariffs')
export class TariffsController {
  constructor(private readonly tariffs_service: TariffsService) {}

  @Get()
  @ApiOperation({
    summary: 'Tariflar ro‘yxati',
    description: 'Nom bo‘yicha qidiruv va faollik filtri.',
  })
  @ApiPaginatedResponse(TariffEntity)
  async findAll(@Query() query: ListTariffsDto) {
    return this.tariffs_service.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Tarifni ID bo‘yicha olish' })
  @ApiDataResponse(TariffEntity)
  @ApiErrorResponses([404, 'Tariff not found'])
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return { success: true, data: await this.tariffs_service.findOne(id) };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Yangi tarif yaratish' })
  @ApiDataResponse(TariffEntity, { status: 201, description: 'Tarif yaratildi' })
  @ApiErrorResponses([400, 'Validatsiya xatosi'], [409, 'Bunday nomli tarif mavjud'])
  async create(@Body() dto: CreateTariffDto) {
    return { success: true, data: await this.tariffs_service.create(dto) };
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Tarifni tahrirlash' })
  @ApiDataResponse(TariffEntity, { description: 'Tarif yangilandi' })
  @ApiErrorResponses(
    [400, 'Validatsiya xatosi'],
    [404, 'Tariff not found'],
    [409, 'Bunday nomli tarif mavjud'],
  )
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateTariffDto) {
    return { success: true, data: await this.tariffs_service.update(id, dto) };
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Tarifni o‘chirish',
    description: 'Soft delete — tarifga bog‘langan markazlar saqlanib qoladi.',
  })
  @ApiDataResponse(MessageResponseDto, { description: 'Tarif o‘chirildi' })
  @ApiErrorResponses([404, 'Tariff not found'])
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    await this.tariffs_service.remove(id);

    return { success: true, message: 'Tariff deleted' };
  }
}
