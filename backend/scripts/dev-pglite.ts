/**
 * Runs the real backend on an in-memory PGlite database — no Docker / PostgreSQL needed.
 * Data lives only while the process runs. Useful for frontend development and demos:
 *
 *   npm run dev:pglite            # API on http://localhost:3000
 *   cd ../frontend && npm run dev # SPA on http://localhost:5173 (proxies /api → :3000)
 *
 * Bootstrap admin: ADMIN_EMAIL / ADMIN_PASSWORD (defaults below).
 * Demo data (users, venues, events, registrations) is seeded on start; SEED_DEMO_DATA=false turns it off.
 */
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { buildApp } from '../src/app.js';
import { loadConfig } from '../src/shared/config/env.js';
import type { Database } from '../src/shared/infrastructure/db/database.js';
import { MIGRATIONS_DIR } from '../src/shared/infrastructure/db/postgres.js';
import { runDemoSeedIfEnabled } from '../src/dev/demo-seed.js';

const client = new PGlite();
const db = drizzle({ client });
await migrate(db, { migrationsFolder: MIGRATIONS_DIR });

const config = loadConfig({
  ...process.env,
  NODE_ENV: 'development',
  SCHEDULER_ENABLED: process.env.SCHEDULER_ENABLED ?? 'false',
  ADMIN_EMAIL: process.env.ADMIN_EMAIL ?? 'admin@example.com',
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD ?? 'change-me-admin',
  SEED_DEMO_DATA: process.env.SEED_DEMO_DATA ?? 'true',
});

const app = await buildApp({ config, database: db as unknown as Database });
app.addHook('onClose', () => client.close());
await app.listen({ host: config.host, port: config.port });
await runDemoSeedIfEnabled(app, db as unknown as Database, config);
