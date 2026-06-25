import { defineConfig } from 'playwright/test';

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:5173';
const devServerCommand = process.env.PLAYWRIGHT_DEV_SERVER_COMMAND ?? 'npm run dev';

export default defineConfig({
  testDir: './src/tests/e2e',
  fullyParallel: false,
  retries: 0,
  workers: 2,
  reporter: 'list',
  use: {
    baseURL,
    headless: true,
    viewport: { width: 1280, height: 800 },
  },
  webServer: {
    command: devServerCommand,
    url: baseURL,
    reuseExistingServer: true,
    timeout: 30000,
  },
});
