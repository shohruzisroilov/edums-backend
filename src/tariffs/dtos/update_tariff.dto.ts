import { PartialType } from '@nestjs/swagger';
import { CreateTariffDto } from './create_tariff.dto';

export class UpdateTariffDto extends PartialType(CreateTariffDto) {}
