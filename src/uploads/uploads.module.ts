import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UploadEntity } from './entities/upload.entity';
import { UploadsController } from './controllers/uploads.controller';
import { UploadsService } from './services/uploads.service';
import { createMulterOptions } from './config/multer.config';

@Module({
  imports: [
    TypeOrmModule.forFeature([UploadEntity]),
    MulterModule.registerAsync({
      // registerAsync (not register) so the size limit and upload root are read
      // from process.env at bootstrap rather than at module-import time.
      useFactory: createMulterOptions,
    }),
  ],
  controllers: [UploadsController],
  providers: [UploadsService],
  exports: [UploadsService],
})
export class UploadsModule {}
