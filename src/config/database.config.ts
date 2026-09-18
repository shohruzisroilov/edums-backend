import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { DataSourceOptions } from 'typeorm';
import * as path from 'path';
import { isProduction } from './env.config';

/**
 * DB_SSL=true turns SSL on. Managed providers (Neon, Supabase, RDS) usually
 * need it together with DB_SSL_REJECT_UNAUTHORIZED=false, because they present
 * certificates signed by their own CA.
 */
function getSslConfig(): false | { rejectUnauthorized: boolean } {
  if (process.env.DB_SSL !== 'true') {
    return false;
  }

  return { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false' };
}

// __dirname is <src|dist>/config, so every glob has to climb one level to the
// source root. Pointing them at __dirname finds nothing at all.
const rootDir = path.join(__dirname, '..');

export const getDatabaseOptions = (): DataSourceOptions => ({
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  database: process.env.DB_NAME || 'edums_dev',
  username: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  entities: [path.join(rootDir, '**/*.entity{.ts,.js}')],
  migrations: [path.join(rootDir, 'database/migrations/*{.ts,.js}')],
  subscribers: [path.join(rootDir, '**/*.subscriber{.ts,.js}')],
  // Passed straight to node-postgres' pool. Without this the driver uses its
  // own default of 10 connections regardless of what the environment says.
  extra: {
    min: parseInt(process.env.DB_POOL_MIN || '2', 10),
    max: parseInt(process.env.DB_POOL_MAX || '10', 10),
  },
  synchronize: !isProduction(),
  logging: process.env.LOG_LEVEL === 'debug',
  // Driven by DB_SSL, not by NODE_ENV: a production database on the same host
  // (or a docker-compose postgres) speaks plain TCP, and forcing SSL there
  // fails with "The server does not support SSL connections".
  ssl: getSslConfig(),
});

export const getDatabaseConfig = (): TypeOrmModuleOptions => ({
  ...getDatabaseOptions(),
  // Belt and braces: anything registered via TypeOrmModule.forFeature() is
  // added to the DataSource even if the entity glob above misses it.
  autoLoadEntities: true,
});
