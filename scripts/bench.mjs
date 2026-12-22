/**
 * Headless benchmark at a Retina laptop viewport. Frame times are vsync-capped, so read
 * p95/max and dropped frames, not the average. Also saves each era's arrival view.
 *   node scripts/bench.mjs [preset ...]   (default: high)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { BASE, LAUNCH_ARGS } from './harness.mjs';

const presets = process.argv.slice(2).length ? process.argv.slice(2) : ['high'];
const ERAS = ['prehistoric', 'egypt', 'athens', 'rome', 'medieval', 'japan', 'london', 'newyork', 'tokyo', 'future'];
mkdirSync('shots', { recursive: true });
const server = await preview({ base: BASE, preview: { port: 4399, open: false }, logLevel: 'silent' });
const browser = await chromium.launch({ headless: true, channel: 'chromium', args: LAUNCH_ARGS });
const results = [];
let gpu = 'unknown';
for (const preset of presets) {
  const page = await browser.newPage({ viewport: { width: 1512, height: 982 }, deviceScaleFactor: 2 });
  await page.addInitScript((p) => localStorage.setItem('devfoundy.timemachine.v1', JSON.stringify({ settings: { preset: p } })), preset);
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => window.__tm);
  await page.click('#enter');
  gpu = await page.evaluate(() => window.__tm.gpu());
  await page.waitForTimeout(2500);
  for (const id of ERAS) {
    await page.evaluate((d) => { window.__tm.frames(true); window.__tm.travel(d); }, id);
    await page.waitForFunction((d) => { const s = window.__tm.state(); return !s.warping && s.dest === d; }, id, { timeout: 90000 });
    const travel = await page.evaluate(() => window.__tm.frames(true));
    await page.waitForTimeout(1500);
    await page.evaluate(() => window.__tm.frames(true));
    // Turn on the spot so every direction is measured.
    for (let i = 0; i < 8; i++) {
      await page.evaluate((i) => { const w = window.__tm.world(); window.__tm.teleport(w.spawn.x, w.spawn.z, (i * Math.PI) / 4); }, i);
      await page.waitForTimeout(750);
    }
    const { frames, info } = await page.evaluate(() => ({ frames: window.__tm.frames(), info: window.__tm.info() }));
    frames.sort((a, b) => a - b);
    const q = (p) => +frames[Math.min(frames.length - 1, Math.floor(frames.length * p))].toFixed(1);
    results.push({
      preset, era: id, fps: +(1000 / (frames.reduce((a, b) => a + b, 0) / frames.length)).toFixed(1), p50: q(0.5), p95: q(0.95), max: q(1),
      slow: frames.filter((f) => f > 25).length, frames: frames.length, travelMaxMs: Math.round(Math.max(...travel)), calls: info.calls, triangles: info.triangles,
    });
    if (preset === presets[0]) {
      await page.evaluate(() => { const w = window.__tm.world(); window.__tm.teleport(w.spawn.x, w.spawn.z, w.spawn.yaw, 0.05); });
      await page.waitForTimeout(800);
      await page.screenshot({ path: `shots/bench-${id}.png`, scale: 'css' });
    }
  }
  await page.close();
}
await browser.close();
await server.close();
writeFileSync('shots/bench.json', JSON.stringify({ gpu, viewport: '1512x982 @2x', results }, null, 2));
console.log(gpu);
console.table(results);
