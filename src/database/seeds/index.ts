import '../../load-env';
import { AppDataSource } from '../data-source';
import { seed_super_admin } from './super_admin.seed';

/**
 * Entry point for `npm run seed`. Seeds must be idempotent — this runs against
 * existing databases as well as fresh ones.
 */
async function run(): Promise<void> {
  await AppDataSource.initialize();

  try {
    await seed_super_admin(AppDataSource);
    console.log('Seeding complete.');
  } finally {
    await AppDataSource.destroy();
  }
}

run().catch((err) => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
