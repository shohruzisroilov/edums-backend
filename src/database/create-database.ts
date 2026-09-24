import '../load-env';
import { Client } from 'pg';

/**
 * `npm run db:create` — creates the DB_NAME database if it does not exist yet.
 *
 * Connects to the always-present `postgres` maintenance database, because the
 * target one cannot be connected to before it exists. Safe to run repeatedly.
 */
async function run(): Promise<void> {
  const database = process.env.DB_NAME || 'edums_dev';
  const client = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: 'postgres',
  });

  await client.connect();

  try {
    const { rowCount } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [
      database,
    ]);

    if (rowCount) {
      console.log(`Database "${database}" already exists — skipping`);
      return;
    }

    // Identifiers cannot be bound as parameters; quote it by hand instead.
    await client.query(`CREATE DATABASE "${database.replace(/"/g, '""')}" ENCODING 'UTF8'`);
    console.log(`Database "${database}" created`);
  } finally {
    await client.end();
  }
}

run().catch((err) => {
  console.error('Creating the database failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
