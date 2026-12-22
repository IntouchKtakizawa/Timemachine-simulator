/** Night, worst weather and a figure close-up for every era, tiled per shot type. */
import { mkdirSync } from 'node:fs';
import { open, travel } from './harness.mjs';

const ERAS = ['prehistoric', 'egypt', 'athens', 'rome', 'medieval', 'japan', 'london', 'newyork', 'tokyo', 'future'];
mkdirSync('shots', { recursive: true });
const { page, errors, close } = await open({ port: 4611 });
await page.click('#enter');
for (const id of ERAS) {
  await travel(page, id);
  await page.waitForTimeout(1000);
  const w = await page.evaluate(() => window.__tm.world());
  const view = async (name, fn, arg, wait) => {
    await page.evaluate(fn, arg);
    await page.waitForTimeout(wait);
    await page.screenshot({ path: `shots/review-${name}-${id}.png` });
  };
  await view('night', (w) => { window.__tm.setHour(22.5); window.__tm.teleport(w.spawn.x, w.spawn.z, w.spawn.yaw, 0.05); }, w, 1500);
  const worst = ['storm', 'snow', 'dust', 'rain', 'fog', 'ash'].find((k) => w.weather.includes(k)) ?? w.weather.at(-1);
  await view('weather', (k) => { window.__tm.setHour(13); window.__tm.setWeather(k); }, worst, 6000);
  const p = w.routes[0]?.[0] ?? [w.spawn.x, w.spawn.z - 3];
  await view('close', ([x, z]) => { window.__tm.setHour(11); window.__tm.setWeather(window.__tm.world().weather[0]); window.__tm.teleport(x, z + 2.4, 0, -0.08); }, p, 1800);
}
console.log(errors.join('\n') || 'no console errors');
await close();
