import { ApiProperty } from '@nestjs/swagger';
import { UploadEntity } from '../entities/upload.entity';

/** Swagger-only: describes the multipart body so the UI renders a file picker. */
export class UploadFileBodyDto {
  @ApiProperty({ type: 'string', format: 'binary' })
  file: unknown;
}

export class UploadResultDto extends UploadEntity {
  @ApiProperty({
    example: false,
    description:
      'true bolsa, ayni shu mazmundagi fayl allaqachon mavjud edi va yangi nusxa yaratilmadi',
  })
  is_duplicate: boolean;
}
