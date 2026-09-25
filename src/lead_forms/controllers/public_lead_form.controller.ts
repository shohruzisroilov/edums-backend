import { Body, Controller, Get, Header, HttpCode, Ip, Param, Post } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import { readFileSync } from 'fs';
import * as path from 'path';
import { ApiDataResponse, ApiErrorResponses } from '../../common/decorators/api_response.decorator';
import { MessageResponseDto } from '../../common/dtos/error_response.dto';
import { PublicLeadFormDto, SubmitLeadDto } from '../dtos/lead_form.dto';
import { LeadFormsService } from '../services/lead_forms.service';

// Copied next to the compiled code by nest-cli.json "assets".
const WIDGET_PATH = path.join(__dirname, '..', 'widget', 'lead-form.js');
let widget_source: string | null = null;

/**
 * No login: these are called from the education's own website, by visitors'
 * browsers and by site builders' servers. CORS is open for everything under
 * /api/public (app.setup.ts).
 */
@ApiTags('Public lead form')
@Controller('public')
export class PublicLeadFormController {
  constructor(private readonly lead_forms_service: LeadFormsService) {}

  @Get('lead-form.js')
  @Header('Content-Type', 'application/javascript; charset=utf-8')
  @Header('Cache-Control', 'public, max-age=300')
  @ApiOperation({
    summary: 'Vidjet skripti',
    description:
      'Saytga `<script src=".../api/public/lead-form.js" data-key="KALIT">` bilan qoyiladi.',
  })
  @ApiProduces('application/javascript')
  widget(): string {
    widget_source ??= readFileSync(WIDGET_PATH, 'utf8');

    return widget_source;
  }

  @Get('lead-forms/:key')
  @ApiOperation({ summary: 'Forma malumotlari', description: 'Markaz nomi va faol kurslar.' })
  @ApiDataResponse(PublicLeadFormDto)
  @ApiErrorResponses([404, 'Kalit notogri yoki forma ochirilgan'])
  async find(@Param('key') key: string) {
    return { success: true, data: await this.lead_forms_service.findPublic(key) };
  }

  @Post('lead-forms/:key/leads')
  // 200, not 201: Tilda accepts a webhook only on 200 OK.
  @HttpCode(200)
  @ApiOperation({
    summary: 'Saytdan ariza',
    description:
      'JSON yoki form-urlencoded. Shu telefondan ochiq lid bolsa, yangisi yaratilmaydi — ' +
      'ariza osha lidning izohiga yoziladi. `test=test` (Tilda tekshiruvi) hech narsa yaratmaydi.',
  })
  @ApiBody({ type: SubmitLeadDto })
  @ApiDataResponse(MessageResponseDto)
  @ApiErrorResponses(
    [400, 'Ism yoki telefon notogri'],
    [404, 'Kalit notogri yoki forma ochirilgan'],
    [429, 'Juda kop sorov'],
  )
  async submit(@Param('key') key: string, @Body() body: Record<string, unknown>, @Ip() ip: string) {
    await this.lead_forms_service.submit(key, body, ip);

    return { success: true, message: 'Ariza qabul qilindi' };
  }
}
