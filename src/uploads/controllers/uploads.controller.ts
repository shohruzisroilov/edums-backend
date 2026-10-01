import {
  BadRequestException,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { BEARER_AUTH_NAME } from '../../common/constants';
import { CurrentUser } from '../../common/decorators/current_user.decorator';
import {
  ApiAuthErrors,
  ApiDataResponse,
  ApiErrorResponses,
} from '../../common/decorators/api_response.decorator';
import { ActiveAccountGuard } from '../../common/guards/active_account.guard';
import { JwtAuthGuard } from '../../common/guards/jwt_auth.guard';
import { AuthTokenPayload } from '../../common/types/auth.types';
import { UploadsService } from '../services/uploads.service';
import { UploadFileBodyDto, UploadResultDto } from '../dtos/upload.dto';

/**
 * Only uploading. There is no listing or deleting on purpose: files are not
 * scoped to an education, so either would expose one education's files to
 * another. A picture is attached by sending the returned id as avatar_id or
 * logo_id.
 */
@ApiTags('Uploads')
@ApiBearerAuth(BEARER_AUTH_NAME)
@ApiAuthErrors()
@UseGuards(JwtAuthGuard, ActiveAccountGuard)
@Controller('uploads')
export class UploadsController {
  constructor(private readonly uploads_service: UploadsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({ type: UploadFileBodyDto })
  @ApiOperation({
    summary: 'Rasm yuklash (dedup bilan)',
    description:
      'JPEG, PNG, WEBP yoki GIF. Fayl mazmuni sha256 bilan hashlanadi: ayni shu mazmun ' +
      'allaqachon mavjud bolsa, yangi nusxa yaratilmaydi va mavjud yozuv qaytariladi ' +
      '(is_duplicate: true). Javobdagi id avatar_id yoki logo_id sifatida yuboriladi.',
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
}
