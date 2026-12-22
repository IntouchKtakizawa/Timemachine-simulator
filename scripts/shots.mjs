/**
 * Screenshot review. Usage:
 *   node scripts/shots.mjs egypt "x,z,yaw,pitch,hour[,weather]" ...
 * With no views given: spawn at 9:00, 17.5 and 23:00.
 */
import { mkdirSync } from 'node:fs';
import { open, travel } from './harness.mjs';

const [id = 'lab', ...views] = process.argv.slice(2);
mkdirSync('shots', { recursive: true });
const { page, errors, close } = await open({ port: 4200 + Math.floor(Math.random() * 500) });
await page.screenshot({ path: 'shots/title.png' });
await page.click('#enter');
if (id !== 'lab') await travel(page, id);
await page.waitForTimeout(6000);
const w = await page.evaluate(() => window.__tm.world());
const list = views.length ? views : [9, 17.5, 23].map((h) => `${w.spawn.x},${w.spawn.z},${w.spawn.yaw},0.04,${h}`);
let i = 0;
for (const v of list) {
  const [x, z, yaw, pitch, hour, weather] = v.split(',');
  await page.evaluate(([x, z, yaw, pitch, hour, weather]) => {
    window.__tm.teleport(+x, +z, +yaw, +pitch);
    if (hour) window.__tm.setHour(+hour);
    if (weather) window.__tm.setWeather(weather);
  }, [x, z, yaw, pitch, hour, weather]);
  await page.waitForTimeout(weather ? 5000 : 1200);
  await page.screenshot({ path: `shots/${id}-${i++}.png` });
}
console.log(JSON.stringify({ state: await page.evaluate(() => window.__tm.state()), info: await page.evaluate(() => window.__tm.info()) }));
console.log(errors.length ? errors.slice(0, 15).join('\n') : 'no console errors');
await close();
