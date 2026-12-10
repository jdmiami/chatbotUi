import { defineConfig, devices } from '@playwright/test';
import { existsSync } from 'node:fs';

/**
 * Open Studio (../openhiggsfield, served by the site at /open/) on emulated iPhones and iPads.
 * Chromium only, like playwright.config.ts. Run: npx playwright test -c playwright.open.config.ts
 */
const sandboxChromium = '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
const executablePath = process.env.PW_CHROMIUM_PATH || (existsSync(sandboxChromium) ? sandboxChromium : undefined);
const port = Number(process.env.OPEN_E2E_PORT || 4183);

const chromiumWith = (device: (typeof devices)[string]) => ({
  ...device,
  browserName: 'chromium' as const,
  defaultBrowserType: 'chromium' as const,
  launchOptions: executablePath ? { executablePath } : {},
});

export default defineConfig({
  testDir: 'tests/open',
  fullyParallel: true,
  retries: 0,
  reporter: [['list']],
  timeout: 45_000,
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    contextOptions: { reducedMotion: 'reduce' },
  },
  projects: [
    { name: 'iphone-portrait', use: chromiumWith(devices['iPhone 14 Pro Max']) },
    { name: 'iphone-landscape', use: chromiumWith(devices['iPhone 14 Pro Max landscape']) },
    { name: 'ipad-portrait', use: chromiumWith(devices['iPad Pro 11']) },
    { name: 'ipad-landscape', use: chromiumWith(devices['iPad Pro 11 landscape']) },
  ],
  webServer: {
    command: `npx vite build --outDir dist-e2e/open --emptyOutDir && npx vite preview --outDir dist-e2e/open --port ${port} --strictPort`,
    cwd: '../openhiggsfield',
    url: `http://localhost:${port}/open/`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
