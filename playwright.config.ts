import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

// Local only, never in CI: it needs tonalli-api and its Postgres running on this machine.
// The made-up user and its password live in .env.e2e, which git ignores (see .env.e2e.example).
if (existsSync('.env.e2e')) process.loadEnvFile('.env.e2e');

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  // One user and one database: the tests run one after the other.
  workers: 1,
  fullyParallel: false,
  forbidOnly: true,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-failure',
    locale: 'es-MX',
    timezoneId: 'America/Mexico_City',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 900 },
        // A Chromium already on the machine, instead of the one of `playwright install`.
        launchOptions: process.env.E2E_CHROMIUM ? { executablePath: process.env.E2E_CHROMIUM } : {},
      },
    },
  ],
  webServer: {
    command: 'pnpm dev --port 5173 --strictPort',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
  },
});
