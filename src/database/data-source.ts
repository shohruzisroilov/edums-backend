import '../load-env';
import { DataSource } from 'typeorm';
import { getDatabaseOptions } from '../config/database.config';

/**
 * Standalone DataSource for the TypeORM CLI and the seed runner.
 * The running application uses TypeOrmModule.forRootAsync() instead.
 */
// A single export only: the TypeORM CLI refuses a file that exports more than
// one DataSource, and a re-export as `default` counts as a second one.
export const AppDataSource = new DataSource(getDatabaseOptions());
