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
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { BEARER_AUTH_NAME } from '../../common/constants';
import {
  ApiArrayResponse,
  ApiAuthErrors,
  ApiDataResponse,
  ApiErrorResponses,
} from '../../common/decorators/api_response.decorator';
import { MessageResponseDto } from '../../common/dtos/error_response.dto';
import { SuperAdminAuthGuard } from '../../super_admin/guards/super_admin_auth.guard';
import { TariffEntity } from '../entities/tariff.entity';
import { CreateTariffDto, UpdateTariffDto } from '../dtos/tariff.dto';
import { TariffsService } from '../services/tariffs.service';

@ApiTags('Tariffs')
@Controller('tariffs')
export class TariffsController {
  constructor(private readonly tariffs_service: TariffsService) {}

  // Declared before ':id' so that "public" is not parsed as an id.
  @Get('public')
  @ApiOperation({
    summary: 'Sotuvdagi tariflar (ochiq)',
    description: 'Login talab qilinmaydi — landing page shu royxatni korsatadi.',
  })
  @ApiArrayResponse(TariffEntity)
  async findPublic() {
    return { success: true, data: await this.tariffs_service.findActive() };
  }

  @Get()
  @UseGuards(SuperAdminAuthGuard)
  @ApiBearerAuth(BEARER_AUTH_NAME)
  @ApiAuthErrors()
  @ApiOperation({ summary: 'Barcha tariflar (super admin)' })
  @ApiArrayResponse(TariffEntity)
  async findAll() {
    return { success: true, data: await this.tariffs_service.findAll() };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(SuperAdminAuthGuard)
  @ApiBearerAuth(BEARER_AUTH_NAME)
  @ApiAuthErrors()
  @ApiOperation({ summary: 'Tarif yaratish (super admin)' })
  @ApiDataResponse(TariffEntity, { status: 201 })
  @ApiErrorResponses([400, 'Validatsiya xatosi'], [409, 'Bu nomdagi tarif mavjud'])
  async create(@Body() dto: CreateTariffDto) {
    return { success: true, data: await this.tariffs_service.create(dto) };
  }

  @Patch(':id')
  @UseGuards(SuperAdminAuthGuard)
  @ApiBearerAuth(BEARER_AUTH_NAME)
  @ApiAuthErrors()
  @ApiOperation({
    summary: 'Tarifni tahrirlash (super admin)',
    description:
      'Allaqachon sotib olingan obunalar ozgarmaydi — ular shartlarning nusxasini saqlaydi.',
  })
  @ApiDataResponse(TariffEntity)
  @ApiErrorResponses([404, 'Tariff not found'], [409, 'Bu nomdagi tarif mavjud'])
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateTariffDto) {
    return { success: true, data: await this.tariffs_service.update(id, dto) };
  }

  @Delete(':id')
  @UseGuards(SuperAdminAuthGuard)
  @ApiBearerAuth(BEARER_AUTH_NAME)
  @ApiAuthErrors()
  @ApiOperation({ summary: 'Tarifni ochirish (super admin)' })
  @ApiDataResponse(MessageResponseDto)
  @ApiErrorResponses([404, 'Tariff not found'])
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    await this.tariffs_service.remove(id);

    return { success: true, message: 'Tariff deleted' };
  }
}
