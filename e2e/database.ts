import { execFileSync, type ExecFileSyncOptions } from 'node:child_process';

/** The Postgres of tonalli-api's docker-compose.yml. seed.sql refuses any other one. */
const LOCAL_DATABASE = 'postgres://tonalli:tonalli@localhost:5433/tonalli';

const psql = (args: string[], options: ExecFileSyncOptions) =>
  execFileSync(
    process.env.E2E_PSQL ?? 'psql',
    [process.env.E2E_DATABASE_URL ?? LOCAL_DATABASE, '-X', '-q', '-v', `email=${process.env.E2E_EMAIL}`, ...args],
    options,
  );

/** Loads the made-up data of seed.sql. */
export const loadSeed = () => psql(['-f', 'e2e/seed.sql'], { stdio: 'inherit' });

/**
 * How many days of Health and workouts of Hevy seed.sql made. They are counted in daily_summary, which the
 * seed fills too: the API counts them in the tables of each source.
 */
export function seededCounts(): { health: number; hevy: number } {
  const input = `SELECT count(weight_kg), sum(workouts) FROM daily_summary
                  WHERE user_id = (SELECT id FROM users WHERE email = :'email');`;
  const [health, hevy] = psql(['-At'], { input }).toString().trim().split('|').map(Number);
  return { health, hevy };
}
