import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e/tests',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: 'list',
  outputDir: '../.scratch/playwright-results',
  use: {
    baseURL: 'http://127.0.0.1:3102',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
      },
    },
  ],
  webServer: {
    command: 'yarn dev --hostname 127.0.0.1 --port 3102',
    env: {
      NEXT_TELEMETRY_DISABLED: '1',
      STANDIN_API_URL: 'http://127.0.0.1:3101',
    },
    port: 3102,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
