import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { BEARER_AUTH_NAME } from '../../common/constants';
import {
  ApiAuthErrors,
  ApiDataResponse,
  ApiErrorResponses,
} from '../../common/decorators/api_response.decorator';
import { MessageResponseDto } from '../../common/dtos/error_response.dto';
import { SuperAdminAuthGuard } from '../../super_admin/guards/super_admin_auth.guard';
import { SendTestSmsDto, SmsSettingsDto, UpdateSmsSettingsDto } from '../dtos/sms_settings.dto';
import { SmsService } from '../services/sms.service';
import { SmsSettingsService } from '../services/sms_settings.service';

@ApiTags('SMS settings')
@Controller('sms-settings')
@UseGuards(SuperAdminAuthGuard)
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
export class SmsSettingsController {
  constructor(
    private readonly settings_service: SmsSettingsService,
    private readonly sms_service: SmsService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'SMS (Eskiz) sozlamalari (super admin)' })
  @ApiDataResponse(SmsSettingsDto)
  async get() {
    return { success: true, data: await this.settings_service.getView() };
  }

  @Patch()
  @ApiOperation({
    summary: 'SMS (Eskiz) sozlamalarini saqlash (super admin)',
    description: 'Parol bosh yuborilsa, eskisi saqlanib qoladi. Javobda parol qaytmaydi.',
  })
  @ApiDataResponse(SmsSettingsDto)
  @ApiErrorResponses([400, 'Validatsiya xatosi yoki Eskiz uchun email/parol yoq'])
  async update(@Body() dto: UpdateSmsSettingsDto) {
    return { success: true, data: await this.settings_service.update(dto) };
  }

  @Post('test')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Sinov SMS yuborish (super admin)',
    description:
      'Saqlangan sozlamalar bilan shablon boyicha 123456 kodini yuboradi. ' +
      'Xato bolsa, Eskiz javobi xabarda qaytadi.',
  })
  @ApiDataResponse(MessageResponseDto)
  @ApiErrorResponses([400, 'Eskiz xatosi'])
  async test(@Body() dto: SendTestSmsDto) {
    const { driver } = await this.sms_service.sendTest(dto.phone_number);

    return {
      success: true,
      message: driver === 'console' ? 'SMS server logiga yozildi' : 'SMS yuborildi',
    };
  }
}
