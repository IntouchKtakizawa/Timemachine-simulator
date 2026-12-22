import { expect, type Page } from '@playwright/test';
import type { Debug } from '../src/main';

declare global { interface Window { __tm?: Debug } }

export const ERAS = ['prehistoric', 'egypt', 'athens', 'rome', 'medieval', 'japan', 'london', 'newyork', 'tokyo', 'future'];

export function watch(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('requestfailed', (r) => errors.push(`request failed: ${r.url()}`));
  return errors;
}

export async function enter(page: Page): Promise<void> {
  await page.goto('./');
  await page.click('#enter');
}

export const state = (page: Page) => page.evaluate(() => window.__tm!.state());

export async function travel(page: Page, id: string | null): Promise<void> {
  await page.evaluate((d) => window.__tm!.travel(d), id);
  await expect.poll(async () => { const s = await state(page); return !s.warping && s.dest === id; }, { timeout: 90_000 }).toBe(true);
}

/** Flood fill from the spawn point; returns the targets that cannot be approached on foot. */
export function unreachable(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const tm = window.__tm!, w = tm.world(), step = 0.5;
    const key = (i: number, j: number) => `${i},${j}`;
    const start = [Math.round(w.spawn.x / step), Math.round(w.spawn.z / step)] as const;
    const seen = new Set([key(...start)]);
    const queue: (readonly [number, number])[] = [start];
    while (queue.length) {
      const [i, j] = queue.pop()!;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const a = i + di, b = j + dj, x = a * step, z = b * step, k = key(a, b);
        if (seen.has(k) || x < w.bounds.minX || x > w.bounds.maxX || z < w.bounds.minZ || z > w.bounds.maxZ || !tm.free(x, z)) continue;
        seen.add(k);
        queue.push([a, b]);
      }
    }
    const cells = [...seen].map((k) => k.split(',').map((n) => +n * step));
    const near = (x: number, z: number, r: number) => cells.some(([cx, cz]) => Math.hypot(cx! - x, cz! - z) <= r);
    return [
      ...w.pois.filter((p) => !near(p.position[0], p.position[2], p.radius - 0.3)).map((p) => `site ${p.id}`),
      ...w.collectibles.filter((c) => !near(c.position[0], c.position[2], 2)).map((c) => `shard ${c.id}`),
      ...(near(w.portal[0], w.portal[2], 3) ? [] : ['return portal']),
    ];
  });
}
