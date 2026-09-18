import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TariffEntity } from './entities/tariff.entity';
import { TariffsService } from './services/tariffs.service';
import { TariffsController } from './controllers/tariffs.controller';

@Module({
  imports: [TypeOrmModule.forFeature([TariffEntity])],
  controllers: [TariffsController],
  providers: [TariffsService],
  exports: [TariffsService],
})
export class TariffsModule {}
