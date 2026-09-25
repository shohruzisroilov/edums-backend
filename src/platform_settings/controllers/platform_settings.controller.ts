import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { BEARER_AUTH_NAME } from '../../common/constants';
import {
  ApiAuthErrors,
  ApiDataResponse,
  ApiErrorResponses,
} from '../../common/decorators/api_response.decorator';
import { SuperAdminAuthGuard } from '../../super_admin/guards/super_admin_auth.guard';
import {
  PlatformSettingsDto,
  PublicPlatformSettingsDto,
  UpdatePlatformSettingsDto,
} from '../dtos/platform_settings.dto';
import { PlatformSettingsService } from '../services/platform_settings.service';

@ApiTags('Platform settings')
@Controller('platform-settings')
export class PlatformSettingsController {
  constructor(private readonly settings_service: PlatformSettingsService) {}

  @Get('public')
  @ApiOperation({
    summary: 'Ochiq sozlamalar',
    description: 'Login talab qilinmaydi — landing va royxatdan otish sahifasi uchun.',
  })
  @ApiDataResponse(PublicPlatformSettingsDto)
  async findPublic() {
    const { trial_days } = await this.settings_service.get();

    return { success: true, data: { trial_days } };
  }

  @Get()
  @UseGuards(SuperAdminAuthGuard)
  @ApiBearerAuth(BEARER_AUTH_NAME)
  @ApiAuthErrors()
  @ApiOperation({ summary: 'Platforma sozlamalari (super admin)' })
  @ApiDataResponse(PlatformSettingsDto)
  async find() {
    return { success: true, data: toView(await this.settings_service.get()) };
  }

  @Patch()
  @UseGuards(SuperAdminAuthGuard)
  @ApiBearerAuth(BEARER_AUTH_NAME)
  @ApiAuthErrors()
  @ApiOperation({
    summary: 'Platforma sozlamalarini saqlash (super admin)',
    description:
      'trial_days faqat bundan keyin ochiladigan markazlarga tasir qiladi — ' +
      'boshlangan sinovlar ozgarmaydi.',
  })
  @ApiDataResponse(PlatformSettingsDto)
  @ApiErrorResponses([400, 'Validatsiya xatosi'])
  async update(@Body() dto: UpdatePlatformSettingsDto) {
    return { success: true, data: toView(await this.settings_service.update(dto)) };
  }
}

function toView({
  trial_days,
  payment_instructions,
  updated_at,
}: PlatformSettingsDto): PlatformSettingsDto {
  return { trial_days, payment_instructions, updated_at };
}
