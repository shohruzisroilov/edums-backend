import { DataSource } from 'typeorm';
import { PLATFORM_SETTINGS_ID, PlatformSettingsEntity } from '../../platform_settings/entities/platform_settings.entity';

export const DEFAULT_PAYMENT_INSTRUCTIONS = `💳 To'lov qilish bo'yicha ko'rsatma:

1. Quyidagi bank kartasiga tanlangan tarif summasini o'tkazing:
   • Karta raqami: 9860 1901 1079 9466
   • Karta egasi: Shohruz Isroilov

2. ⚠️ MUHIM: To'lov o'tkazishda izoh (kommentariy) qismiga o'quv markazingiz nomini yozing.
   (Masalan: "Ideal Study markazi uchun")

3. To'lovni amalga oshirgach, to'lov chekini Telegram orqali yuboring:
   👉 Telegram: @Shohruz_Isroilov

4. Tizimda «So'rov yuborish» tugmasini bosing. Chek va so'rov tekshirilgach, obunangiz darhol faollashtiriladi.`;

export async function seed_platform_settings(data_source: DataSource): Promise<void> {
  const settings_repository = data_source.getRepository(PlatformSettingsEntity);

  let settings = await settings_repository.findOne({ where: { id: PLATFORM_SETTINGS_ID } });

  if (!settings) {
    settings = settings_repository.create({
      id: PLATFORM_SETTINGS_ID,
      trial_days: 30,
      payment_instructions: DEFAULT_PAYMENT_INSTRUCTIONS,
    });
  } else {
    settings.trial_days = 30;
    settings.payment_instructions = DEFAULT_PAYMENT_INSTRUCTIONS;
  }

  await settings_repository.save(settings);
  console.log('Platform settings seeded successfully (updated with Telegram @Shohruz_Isroilov)');
}
