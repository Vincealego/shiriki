import { config } from 'dotenv';
import { resolve } from 'path';

// e2e tests always run against the separate TEST database, never dev/prod.
config({ path: resolve(__dirname, '../.env.test'), override: true });
if (!process.env.DATABASE_URL?.includes('test')) {
  throw new Error('Refusing to run e2e tests: DATABASE_URL in .env.test must point at a *test* database');
}
