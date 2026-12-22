import { expect, test } from '@playwright/test';
import { ERAS, enter, state, travel, unreachable, watch } from './helpers';

test('every era is offered on the timeline', async ({ page }) => {
  await enter(page);
  expect(await page.evaluate(() => window.__tm!.destinations())).toEqual(ERAS);
  await page.keyboard.press('KeyT');
  await expect(page.locator('#panel-timeline .rail button')).toHaveCount(ERAS.length);
});

for (const id of ERAS) {
  test(`${id}: round trip, content and reachability`, async ({ page }) => {
    const errors = watch(page);
    await enter(page);
    await travel(page, id);
    const w = await page.evaluate(() => window.__tm!.world());
    expect(w.pois.length, 'sites').toBeGreaterThanOrEqual(6);
    expect(w.collectibles.length, 'shards').toBeGreaterThanOrEqual(5);
    expect(new Set([...w.pois, ...w.collectibles].map((p) => p.id)).size, 'unique ids').toBe(w.pois.length + w.collectibles.length);
    for (const p of w.pois) {
      if (p.status === 'evidence') expect(p.sources, `${p.id} cites a source`).toBeGreaterThan(0);
    }
    expect(await page.evaluate(([x, z]) => window.__tm!.free(x!, z!), [w.spawn.x, w.spawn.z]), 'spawn is clear').toBe(true);
    expect(await unreachable(page)).toEqual([]);
    const blocked = await page.evaluate(() => {
      const tm = window.__tm!;
      return tm.world().routes.flatMap((path, n) => path.flatMap(([ax, az], i) => {
        const [bx, bz] = path[(i + 1) % path.length]!;
        const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.3);
        for (let k = 0; k <= steps; k++) {
          const x = ax + ((bx - ax) * k) / Math.max(1, steps), z = az + ((bz - az) * k) / Math.max(1, steps);
          if (!tm.free(x, z)) return [`route ${n} leg ${i} at ${x.toFixed(1)},${z.toFixed(1)}`];
        }
        return [];
      }));
    });
    expect.soft(blocked, 'NPC routes are clear').toEqual([]);
    for (const weather of w.weather) {
      await page.evaluate((k) => window.__tm!.setWeather(k), weather);
      await page.waitForTimeout(250);
    }
    for (const hour of [0, 6, 12, 18]) {
      await page.evaluate((h) => window.__tm!.setHour(h), hour);
      await page.waitForTimeout(200);
    }
    const info = await page.evaluate(() => window.__tm!.info());
    expect(info.calls, 'draw call budget').toBeLessThan(900);
    // Walk back through the portal with real key input.
    await page.evaluate(([x, z]) => window.__tm!.teleport(x!, z! - 2.8, Math.PI), [w.portal[0], w.portal[2]]);
    await expect.poll(async () => (await state(page)).focus).toBe('Return to the laboratory');
    await page.keyboard.press('KeyE');
    await expect.poll(async () => { const s = await state(page); return !s.warping && s.dest === null; }, { timeout: 90_000 }).toBe(true);
    expect(errors).toEqual([]);
  });
}

test('memory does not grow across repeated trips to every era', async ({ page }) => {
  test.setTimeout(900_000);
  await enter(page);
  const rounds: { geometries: number; textures: number }[] = [];
  for (let round = 0; round < 3; round++) {
    for (const id of ERAS) await travel(page, id);
    await travel(page, null);
    await page.waitForTimeout(1500);
    rounds.push(await page.evaluate(() => window.__tm!.info()));
  }
  console.log('lab memory per round', JSON.stringify(rounds.map((r) => [r.geometries, r.textures])));
  expect(rounds[2]!.geometries).toBeLessThanOrEqual(rounds[1]!.geometries + 3);
  expect(rounds[2]!.textures).toBeLessThanOrEqual(rounds[1]!.textures + 3);
});
