import '../../load-env';
import { AppDataSource } from '../data-source';
import { seed_demo_center } from './demo_center.seed';

async function run(): Promise<void> {
  await AppDataSource.initialize();

  try {
    await seed_demo_center(AppDataSource);
    console.log('Demo center seeding finished successfully.');
  } finally {
    await AppDataSource.destroy();
  }
}

run().catch((err) => {
  console.error('Demo center seeding failed:', err);
  process.exit(1);
});
