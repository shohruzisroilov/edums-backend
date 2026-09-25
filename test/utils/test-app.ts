// Must stay first: populates process.env (.env.test, then .env) before any
// application module reads it.
import '../../src/load-env';

import { Type } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AddressInfo } from 'net';
import { Client } from 'pg';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { getDatabaseOptions } from '../../src/config/database.config';
import { seed_super_admin } from '../../src/database/seeds/super_admin.seed';
import { TestApi } from './test-api';

export interface TestApp {
  api: TestApi;
  /** The application's own connection — for arranging states the API cannot reach. */
  data_source: DataSource;
  /** A provider of the running app — for jobs no endpoint triggers (the scheduler). */
  get: <T>(type: Type<T>) => T;
  close: () => Promise<void>;
}

/**
 * A fresh database for every test file: dropped, rebuilt by the migrations
 * (not by synchronize), checked for drift against the entities, seeded with
 * the super admin, and served on a random port.
 */
export async function createTestApp(): Promise<TestApp> {
  await recreateDatabase();
  await migrate();

  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: ['error'],
  });
  await configureApp(app);
  await app.listen(0, '127.0.0.1');

  const data_source = app.get(DataSource);
  await seed_super_admin(data_source);

  const { port } = app.getHttpServer().address() as AddressInfo;

  return {
    api: new TestApi(`http://127.0.0.1:${port}/api`),
    data_source,
    get: (type) => app.get(type),
    close: () => app.close(),
  };
}

/** Refuses anything that does not look like a test database. */
async function recreateDatabase(): Promise<void> {
  const name = process.env.DB_NAME ?? '';

  if (!name.includes('test')) {
    throw new Error(`Refusing to reset "${name}": DB_NAME for tests must contain "test"`);
  }

  const client = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: 'postgres',
  });

  await client.connect();
  try {
    await client.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await client.query(`CREATE DATABASE "${name}" ENCODING 'UTF8'`);
  } finally {
    await client.end();
  }
}

/**
 * Builds the schema the way production does, then fails if the entities
 * describe anything the migrations did not create — the app itself would
 * paper over that gap with synchronize.
 */
async function migrate(): Promise<void> {
  const data_source = new DataSource({
    ...getDatabaseOptions(),
    synchronize: false,
    logging: false,
  });

  await data_source.initialize();
  try {
    await data_source.runMigrations();

    const { upQueries } = await data_source.driver.createSchemaBuilder().log();

    if (upQueries.length) {
      throw new Error(
        'Migrations are behind the entities — run migration:generate. Missing:\n' +
          upQueries.map((query) => query.query).join('\n'),
      );
    }
  } finally {
    await data_source.destroy();
  }
}
