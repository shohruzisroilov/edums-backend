import { DataSource } from 'typeorm';
import { TariffEntity } from '../../tariffs/entities/tariff.entity';

export async function seed_tariffs(data_source: DataSource): Promise<void> {
  const tariff_repository = data_source.getRepository(TariffEntity);

  const default_tariffs = [
    {
      name: 'Bepul',
      description: "Tizim imkoniyatlari bilan tanishish uchun",
      price: 0,
      duration_days: 30,
      max_users: 100,
      sort_order: 1,
      is_active: true,
    },
    {
      name: 'Start',
      description: "Kichik o'quv markazlari uchun",
      price: 300000,
      duration_days: 30,
      max_users: 300,
      sort_order: 2,
      is_active: true,
    },
    {
      name: 'Professional',
      description: "O'rta hajmdagi o'quv markazlari uchun",
      price: 600000,
      duration_days: 30,
      max_users: 1000,
      sort_order: 3,
      is_active: true,
    },
    {
      name: 'Biznes',
      description: "Yirik markazlar va tarmoqlar uchun",
      price: 1000000,
      duration_days: 30,
      max_users: null,
      sort_order: 4,
      is_active: true,
    },
  ];

  for (const tariffData of default_tariffs) {
    const existing = await tariff_repository.findOne({ where: { name: tariffData.name } });
    if (!existing) {
      await tariff_repository.save(tariff_repository.create(tariffData));
      console.log(`Tariff created: ${tariffData.name}`);
    } else {
      await tariff_repository.update(existing.id, tariffData);
      console.log(`Tariff updated: ${tariffData.name}`);
    }
  }
}
