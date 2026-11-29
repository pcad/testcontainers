import { defineConfig, devices } from '@playwright/test';

if (!process.env.E2E_IMAGE || !process.env.E2E_PORT) {
  throw new Error('Run npm run test:e2e to prepare the app image and test database.');
}
const baseURL = `http://127.0.0.1:${process.env.E2E_PORT}`;

export default defineConfig({
  testDir: './e2e',
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
    ['allure-playwright', { resultsDir: 'test-results/allure-results' }],
  ],
  use: { baseURL, screenshot: 'on', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'docker compose up --no-deps --no-build --pull never --exit-code-from app app',
    url: `${baseURL}/readyz`,
    reuseExistingServer: false,
    stdout: 'pipe',
    stderr: 'pipe',
  },
});
