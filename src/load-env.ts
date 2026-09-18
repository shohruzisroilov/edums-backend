/**
 * Side-effect module that loads environment variables.
 *
 * MUST be the first import of any entry point (main.ts, seed runners, CLI
 * scripts). ES module imports are evaluated before the importing module's
 * body, so calling dotenv.config() inside bootstrap() would run *after*
 * app.module.ts has already read process.env.
 */
import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';

const nodeEnv = process.env.NODE_ENV || 'development';

// `.env.<NODE_ENV>` takes precedence; `.env` fills in whatever it leaves unset.
// dotenv never overwrites an already-defined variable, so order matters here.
for (const file of [`.env.${nodeEnv}`, '.env']) {
  const fullPath = path.resolve(process.cwd(), file);
  if (fs.existsSync(fullPath)) {
    dotenv.config({ path: fullPath });
  }
}
