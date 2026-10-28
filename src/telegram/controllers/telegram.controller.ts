import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { BEARER_AUTH_NAME } from '../../common/constants';
import { ApiAuthErrors, ApiErrorResponses } from '../../common/decorators/api_response.decorator';
import { SuperAdminAuthGuard } from '../../super_admin/guards/super_admin_auth.guard';
import { TelegramService, type TelegramUpdate } from '../services/telegram.service';

@ApiTags('Telegram')
@Controller('telegram')
export class TelegramController {
  constructor(private readonly telegram_service: TelegramService) {}

  @Get('bot-info')
  @ApiOperation({ summary: 'Telegram bot haqida ma`lumot (ommaviy)' })
  async getBotInfo() {
    return {
      success: true,
      data: await this.telegram_service.getBotInfo(),
    };
  }

  @Get('status/:phone')
  @ApiOperation({ summary: 'Telefon raqam botga ulanganligini tekshirish' })
  async checkPhoneStatus(@Param('phone') phone: string) {
    const is_linked = await this.telegram_service.isPhoneLinked(phone);
    const botInfo = await this.telegram_service.getBotInfo();
    return {
      success: true,
      data: {
        phone_number: phone,
        is_linked,
        bot_username: botInfo.username,
      },
    };
  }

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Telegram webhook orqali yangilanishlarni qabul qilish' })
  async webhook(@Body() update: TelegramUpdate) {
    await this.telegram_service.handleUpdate(update);
    return { ok: true };
  }

  @Post('test')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SuperAdminAuthGuard)
  @ApiBearerAuth(BEARER_AUTH_NAME)
  @ApiAuthErrors()
  @ApiOperation({ summary: 'Telegram orqali sinov xabari yuborish (super admin)' })
  @ApiErrorResponses([400, 'Xatolik yoki raqam botga ulanmagan'])
  async test(@Body('target') target: string) {
    const result = await this.telegram_service.sendTestMessage(target);
    return {
      success: true,
      message: `Telegram xabari muvaffaqiyatli yuborildi (@${result.username || 'bot'})`,
    };
  }
}
