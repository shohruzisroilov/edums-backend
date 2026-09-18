import { ApiProperty } from '@nestjs/swagger';
import { Matches } from 'class-validator';
import { STORED_PATH_REGEX } from '../config/upload.config';

/** Swagger-only: describes the multipart body so the UI renders a file picker. */
export class UploadFileBodyDto {
  @ApiProperty({ type: 'string', format: 'binary' })
  file: unknown;
}

export class UploadFilesBodyDto {
  @ApiProperty({ type: 'array', items: { type: 'string', format: 'binary' } })
  files: unknown[];
}

export class StoredPathDto {
  @ApiProperty({
    example: '/e3/b0/e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855.png',
  })
  @Matches(STORED_PATH_REGEX, {
    message: 'path must look like /<2 hex>/<2 hex>/<sha256 hex>.<ext>',
  })
  path: string;
}
