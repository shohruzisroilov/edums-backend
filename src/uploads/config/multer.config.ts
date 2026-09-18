import { BadRequestException } from '@nestjs/common';
import { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';
import { diskStorage } from 'multer';
import { ALLOWED_MIME_TYPES, getMaxUploadBytes } from './upload.config';
import { buildTempFilename, ensureDirectory, getTempDir } from './upload_path.util';

/**
 * multer writes to the staging directory, not the final location: the content
 * hash that decides where a file belongs is only known once every byte has
 * been received. The service hashes the staged file and then either moves it
 * into place or deletes it as a duplicate.
 */
export function createMulterOptions(): MulterOptions {
  return {
    storage: diskStorage({
      destination: (_req, _file, callback) => {
        const temp_dir = getTempDir();

        ensureDirectory(temp_dir)
          .then(() => callback(null, temp_dir))
          .catch((error: Error) => callback(error, ''));
      },
      filename: (_req, _file, callback) => {
        callback(null, buildTempFilename());
      },
    }),
    limits: {
      fileSize: getMaxUploadBytes(),
      files: 10,
    },
    fileFilter: (_req, file, callback) => {
      if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
        callback(new BadRequestException(`Unsupported file type: ${file.mimetype}`), false);
        return;
      }
      callback(null, true);
    },
  };
}
