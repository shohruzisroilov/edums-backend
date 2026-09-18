import { ApiProperty } from '@nestjs/swagger';
import { UploadEntity } from '../entities/upload.entity';

/**
 * The stored row. `url` lives on the entity itself, derived by an @AfterLoad
 * hook, so there is nothing to add here.
 */
export class UploadedFileDto extends UploadEntity {}

export class UploadResultDto extends UploadedFileDto {
  @ApiProperty({
    example: false,
    description:
      'true bolsa, ayni shu mazmundagi fayl allaqachon mavjud edi va yangi nusxa yaratilmadi',
  })
  is_duplicate: boolean;
}

export class FileExistsDto {
  @ApiProperty({ example: '/a1/b2/a1b2c3d4e5f6ff.png' })
  path: string;

  @ApiProperty({ example: '/uploads/a1/b2/a1b2c3d4e5f6ff.png' })
  url: string;

  @ApiProperty({ example: true, description: 'Bazada yozuv bor va diskda fayl mavjud' })
  exists: boolean;

  @ApiProperty({ example: true, description: 'Bazada yozuv bormi' })
  registered: boolean;

  @ApiProperty({ example: true, description: 'Diskda fayl bormi' })
  on_disk: boolean;
}
