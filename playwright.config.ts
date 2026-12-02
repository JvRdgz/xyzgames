import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  fullyParallel: true,
  reporter: [['list']],
  use: { baseURL: 'http://127.0.0.1:4322' },
  webServer: {
    // Own preview of the freshly built dist/ on a dedicated port: never an old or dev server.
    command: 'node node_modules/astro/bin/astro.mjs preview --host 127.0.0.1 --port 4322',
    url: 'http://127.0.0.1:4322/es/',
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
