import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PlatformSettingsController } from './controllers/platform_settings.controller';
import { PlatformSettingsEntity } from './entities/platform_settings.entity';
import { PlatformSettingsService } from './services/platform_settings.service';

@Module({
  imports: [TypeOrmModule.forFeature([PlatformSettingsEntity])],
  controllers: [PlatformSettingsController],
  providers: [PlatformSettingsService],
  exports: [PlatformSettingsService],
})
export class PlatformSettingsModule {}
