import { defineConfig, devices } from '@playwright/test';

/**
 * Pruebas funcionales. Se compila el juego y se sirve bajo una subruta, como en
 * GitHub Pages. Usa Chromium; con CHROME_CHANNEL=chrome se usa el Chrome instalado.
 */
const channel = process.env.CHROME_CHANNEL;
const launchOptions = { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] };

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4180/blockquest-math-adventure/',
    trace: 'off',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm run build && node tests/e2e/server.mjs',
    url: 'http://localhost:4180/blockquest-math-adventure/',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], ...(channel ? { channel } : {}), launchOptions },
      testIgnore: /mobile\.spec\.ts/,
    },
    {
      name: 'mobile',
      use: { ...devices['Pixel 7'], ...(channel ? { channel } : {}), launchOptions },
      testMatch: /mobile\.spec\.ts/,
    },
  ],
});
