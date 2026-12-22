import { loadSeed } from './database';

/** Loads the made-up data again before each run: a rebuild of the API replaces the rows of daily_summary. */
export default function globalSetup() {
  if (!process.env.E2E_EMAIL || !process.env.E2E_PASSWORD) {
    throw new Error('Set E2E_EMAIL and E2E_PASSWORD in .env.e2e (see e2e/example.env).');
  }
  loadSeed();
}
