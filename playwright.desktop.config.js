import { defineConfig } from '@playwright/test';

// `make desktop-mac`: plays the packaged app itself, so there is no web server and no browser channel.
export default defineConfig({
  testDir: './tests',
  testMatch: '**/desktop-app-smoke.spec.js',
  workers: 1,
  timeout: 180_000,
  expect: { timeout: 60_000 },
  reporter: 'list',
});
