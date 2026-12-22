/** Shared headless launcher: serves dist/ under the Pages sub-path and opens the game. */
import { chromium } from 'playwright';
import { createServer, preview } from 'vite';

export const BASE = '/Timemachine-simulator/';
export const LAUNCH_ARGS = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'];

export async function open({ port = 4173, width = 1280, height = 720, preset } = {}) {
  // DEV=1 serves source lazily (no build step, safe while other destinations are being edited).
  if (process.env.DEV) process.env.VITE_CACHE ??= `node_modules/.vite-${port}`;
  const server = process.env.DEV
    ? await createServer({ server: { port, strictPort: false, open: false, hmr: false, watch: null }, logLevel: 'silent' }).then((s) => s.listen())
    : await preview({ base: BASE, preview: { port, strictPort: false, open: false }, logLevel: 'silent' });
  const url = server.resolvedUrls.local[0];
  const browser = await chromium.launch({ headless: true, channel: 'chromium', args: LAUNCH_ARGS });
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  if (preset) await page.addInitScript((p) => localStorage.setItem('devfoundy.timemachine.v1', JSON.stringify({ settings: { preset: p } })), preset);
  await page.goto(url);
  await page.waitForFunction(() => window.__tm, null, { timeout: 30000 });
  return { page, errors, url, close: async () => { await browser.close(); await server.close(); } };
}

export async function travel(page, id) {
  await page.evaluate((d) => window.__tm.travel(d), id);
  await page.waitForFunction((d) => { const s = window.__tm.state(); return !s.warping && s.dest === d; }, id, { timeout: 90000 });
}
