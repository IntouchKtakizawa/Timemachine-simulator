import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  timeout: 240_000,
  workers: 1, // one GPU: parallel pages would distort timing
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    headless: true,
    channel: 'chromium',
    baseURL: 'http://localhost:4331/Timemachine-simulator/',
    viewport: { width: 1280, height: 720 },
    launchOptions: { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] },
    screenshot: 'only-on-failure',
  },
  webServer: {
    // Production build served under the GitHub Pages sub-path.
    command: 'npm run build && npx vite preview --base /Timemachine-simulator/ --port 4331 --strictPort',
    url: 'http://localhost:4331/Timemachine-simulator/',
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
