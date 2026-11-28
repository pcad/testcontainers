import { defineConfig, devices } from '@playwright/test';

const api = process.env.SPELLBOOK_API;
if (!api || !process.env.ADDR) {
  throw new Error('Run npm run test:e2e to start the test database and build the API.');
}
const baseURL = `http://${process.env.ADDR}`;

export default defineConfig({
  testDir: './e2e',
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: '"$SPELLBOOK_API"',
    url: `${baseURL}/readyz`,
    reuseExistingServer: false,
    stdout: 'pipe',
    stderr: 'pipe',
  },
});
