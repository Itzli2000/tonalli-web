import { execFileSync } from 'node:child_process';

/** The Postgres of tonalli-api's docker-compose.yml. seed.sql refuses any other one. */
const LOCAL_DATABASE = 'postgres://tonalli:tonalli@localhost:5433/tonalli';

/** Loads the made-up data again before each run: a rebuild of the API replaces the rows of daily_summary. */
export default function globalSetup() {
  const email = process.env.E2E_EMAIL;
  if (!email || !process.env.E2E_PASSWORD) {
    throw new Error('Set E2E_EMAIL and E2E_PASSWORD in .env.e2e (see .env.e2e.example).');
  }
  execFileSync(
    process.env.E2E_PSQL ?? 'psql',
    [process.env.E2E_DATABASE_URL ?? LOCAL_DATABASE, '-X', '-q', '-v', `email=${email}`, '-f', 'e2e/seed.sql'],
    { stdio: 'inherit' },
  );
}
