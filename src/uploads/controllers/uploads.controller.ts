import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UploadedFile,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { BEARER_AUTH_NAME } from '../../common/constants';
import { CurrentUser } from '../../common/decorators/current_user.decorator';
import {
  ApiArrayResponse,
  ApiAuthErrors,
  ApiDataResponse,
  ApiErrorResponses,
  ApiPaginatedResponse,
} from '../../common/decorators/api_response.decorator';
import { MessageResponseDto } from '../../common/dtos/error_response.dto';
import { JwtAuthGuard } from '../../common/guards/jwt_auth.guard';
import { AuthTokenPayload } from '../../common/types/auth.types';
import { UploadsService } from '../services/uploads.service';
import { ListUploadsDto } from '../dtos/list_uploads.dto';
import { StoredPathDto, UploadFileBodyDto, UploadFilesBodyDto } from '../dtos/upload_file.dto';
import { FileExistsDto, UploadResultDto, UploadedFileDto } from '../dtos/upload_response.dto';

@ApiTags('Uploads')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
@UseGuards(JwtAuthGuard)
@Controller('uploads')
export class UploadsController {
  constructor(private readonly uploads_service: UploadsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({ type: UploadFileBodyDto })
  @ApiOperation({
    summary: 'Fayl yuklash (dedup bilan)',
    description:
      'Fayl mazmuni sha256 bilan hashlanadi. Ayni shu mazmun allaqachon mavjud bolsa, ' +
      'yangi nusxa yaratilmaydi va mavjud yozuv qaytariladi (is_duplicate: true). ' +
      'Path hashdan olinadi: /a1/b2/<hash><ext>.',
  })
  @ApiDataResponse(UploadResultDto, { status: 201, description: 'Fayl yuklandi' })
  @ApiErrorResponses(
    [400, 'Fayl yuborilmadi yoki turi qo‘llab-quvvatlanmaydi'],
    [413, 'Fayl hajmi MAX_UPLOAD_SIZE_MB dan katta'],
  )
  async upload(@UploadedFile() file: Express.Multer.File, @CurrentUser() user: AuthTokenPayload) {
    if (!file) {
      throw new BadRequestException('No file was uploaded (field name must be "file")');
    }

    return { success: true, data: await this.uploads_service.saveWithDedup(file, user) };
  }

  @Post('many')
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(FilesInterceptor('files', 10))
  @ApiConsumes('multipart/form-data')
  @ApiBody({ type: UploadFilesBodyDto })
  @ApiOperation({ summary: 'Bir nechta fayl yuklash (maksimum 10 ta)' })
  @ApiArrayResponse(UploadResultDto, { status: 201, description: 'Fayllar yuklandi' })
  @ApiErrorResponses([400, 'Fayl yuborilmadi yoki turi qo‘llab-quvvatlanmaydi'])
  async uploadMany(
    @UploadedFiles() files: Express.Multer.File[],
    @CurrentUser() user: AuthTokenPayload,
  ) {
    if (!files?.length) {
      throw new BadRequestException('No files were uploaded (field name must be "files")');
    }

    // Sequential, not Promise.all: two identical files in one request would
    // otherwise race each other into the same unique-hash insert.
    const results = [];
    for (const file of files) {
      results.push(await this.uploads_service.saveWithDedup(file, user));
    }

    return { success: true, data: results };
  }

  @Get()
  @ApiOperation({ summary: 'Yuklangan fayllar ro‘yxati' })
  @ApiPaginatedResponse(UploadedFileDto)
  async findAll(@Query() query: ListUploadsDto) {
    return this.uploads_service.findAll(query);
  }

  @Get('exists')
  @ApiOperation({
    summary: 'Path bo‘yicha fayl mavjudligini tekshirish',
    description: 'Baza yozuvi va disk‘dagi fayl alohida ko‘rsatiladi.',
  })
  @ApiDataResponse(FileExistsDto)
  @ApiErrorResponses([400, 'Path formati noto‘g‘ri'])
  async exists(@Query() query: StoredPathDto) {
    return { success: true, data: await this.uploads_service.checkExists(query.path) };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Fayl yozuvini ID bo‘yicha olish' })
  @ApiDataResponse(UploadedFileDto)
  @ApiErrorResponses([404, 'Upload not found'])
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return { success: true, data: await this.uploads_service.findOne(id) };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Faylni ID bo‘yicha o‘chirish' })
  @ApiDataResponse(MessageResponseDto, { description: 'Fayl o‘chirildi' })
  @ApiErrorResponses([404, 'Upload not found'])
  async removeById(@Param('id', ParseUUIDPipe) id: string) {
    await this.uploads_service.removeById(id);

    return { success: true, message: 'File deleted' };
  }

  @Delete()
  @ApiOperation({ summary: 'Faylni path bo‘yicha o‘chirish' })
  @ApiDataResponse(MessageResponseDto, { description: 'Fayl o‘chirildi' })
  @ApiErrorResponses([400, 'Path formati noto‘g‘ri'], [404, 'File not found'])
  async removeByPath(@Body() dto: StoredPathDto) {
    await this.uploads_service.removeByPath(dto.path);

    return { success: true, message: 'File deleted' };
  }
}
