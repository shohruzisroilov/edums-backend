import '../../load-env';
import { AppDataSource } from '../data-source';
import { seed_platform_settings } from './platform_settings.seed';
import { seed_super_admin } from './super_admin.seed';
import { seed_tariffs } from './tariffs.seed';
import { seed_test_users } from './test_users.seed';

/**
 * Entry point for `npm run seed`. Seeds must be idempotent — this runs against
 * existing databases as well as fresh ones.
 */
async function run(): Promise<void> {
  await AppDataSource.initialize();

  try {
    await seed_super_admin(AppDataSource);
    await seed_tariffs(AppDataSource);
    await seed_platform_settings(AppDataSource);
    const testInfo = await seed_test_users(AppDataSource);
    console.log('Seeding complete. Test accounts created:', testInfo);
  } finally {
    await AppDataSource.destroy();
  }
}

run().catch((err) => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
