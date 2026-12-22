import { readFileSync, statSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { enter, state, travel, watch } from './helpers';

test('movement: WASD walks, arrows and drag look, solid things block', async ({ page }) => {
  await enter(page);
  await travel(page, 'egypt');
  const hold = async (key: string, ms = 600) => { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); };
  for (const [key, axis, sign] of [['KeyW', 'z', -1], ['KeyS', 'z', 1], ['KeyA', 'x', -1], ['KeyD', 'x', 1]] as const) {
    await page.evaluate(() => window.__tm!.teleport(0, 28, 0));
    const a = (await state(page)).pos;
    await hold(key);
    const b = (await state(page)).pos;
    expect((b[axis] - a[axis]) * sign, key).toBeGreaterThan(1);
  }
  const yaw = (await state(page)).yaw;
  await hold('ArrowLeft', 300);
  expect((await state(page)).yaw).toBeGreaterThan(yaw + 0.2);
  const before = (await state(page)).yaw;
  await page.mouse.move(640, 360);
  await page.mouse.down();
  await page.mouse.move(840, 360, { steps: 8 });
  await page.mouse.up();
  expect((await state(page)).yaw).not.toBeCloseTo(before, 2);
  // Walking into the capsule-side wall of a house must not pass through it.
  await page.evaluate(() => window.__tm!.teleport(-12, 14, Math.PI / 2));
  await hold('KeyW', 2500);
  expect((await state(page)).pos.x).toBeGreaterThan(-16);
});

test('discovery: examine a site, collect a shard, read the journal', async ({ page }) => {
  const errors = watch(page);
  await enter(page);
  await travel(page, 'egypt');
  await page.evaluate(() => window.__tm!.teleport(12, 10.5, 0));
  await expect.poll(async () => (await state(page)).focus).toContain('ledger');
  await page.keyboard.press('KeyE');
  await expect(page.locator('#panel-poi .tag')).toHaveText('Reconstruction');
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__tm!.teleport(16, -4.6, 0));
  await expect.poll(async () => (await state(page)).focus).toContain('Collect');
  await page.keyboard.press('KeyE');
  expect((await state(page)).journal).toBe(2);
  await page.keyboard.press('KeyJ');
  await expect(page.locator('#panel-journal .entry')).toHaveCount(2);
  await page.reload();
  await page.click('#enter');
  expect((await state(page)).journal, 'progress persists').toBe(2);
  expect(errors).toEqual([]);
});

test('settings: every control changes something real', async ({ page }) => {
  await enter(page);
  await travel(page, 'egypt');
  await page.keyboard.press('KeyO');
  for (const bus of ['master', 'ambience', 'effects', 'footsteps', 'cinematic']) {
    await page.locator(`#vol-${bus}`).fill('0.25');
    await expect.poll(async () => (await page.evaluate(() => window.__tm!.audio())).gains[bus]).toBeCloseTo(0.25, 1);
  }
  await page.locator('#hour').fill('3');
  expect((await state(page)).hour).toBeCloseTo(3, 0);
  await page.selectOption('#weather', 'dust');
  expect((await state(page)).weather).toBe('dust');
  for (const [preset, shadows] of [['low', false], ['medium', true], ['ultra', true], ['high', true]] as const) {
    await page.selectOption('#preset', preset);
    await expect.poll(async () => (await state(page)).preset).toBe(preset);
    await page.waitForTimeout(1500);
    expect((await state(page)).shadows, preset).toBe(shadows);
  }
  await page.selectOption('#preset', 'low');
  await expect.poll(async () => (await state(page)).pixelRatio).toBe(0.75);
});

test('audio produces signal', async ({ page }) => {
  await enter(page);
  await travel(page, 'egypt');
  await expect.poll(async () => (await page.evaluate(() => window.__tm!.audio())).rms, { timeout: 20_000 }).toBeGreaterThan(0.001);
  expect((await page.evaluate(() => window.__tm!.audio())).state).toBe('running');
});

test('photo mode saves a real PNG and restores the HUD', async ({ page }, info) => {
  await enter(page);
  await travel(page, 'egypt');
  await page.keyboard.press('KeyP');
  await expect(page.locator('#map')).toBeHidden();
  await page.locator('#photo-fov').fill('35');
  await expect.poll(async () => (await state(page)).fov).toBe(35);
  await page.selectOption('#photo-filter', '1');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#shoot')]);
  const path = info.outputPath('photo.png');
  await download.saveAs(path);
  expect(readFileSync(path).subarray(1, 4).toString()).toBe('PNG');
  expect(statSync(path).size, 'not a blank frame').toBeGreaterThan(100_000);
  await page.keyboard.press('Escape');
  await expect(page.locator('#map')).toBeVisible();
  await expect.poll(async () => (await state(page)).fov).toBe(72);
});

test('minimap is drawn and follows the player', async ({ page }) => {
  await enter(page);
  await travel(page, 'egypt');
  const grab = () => page.locator('#map').evaluate((c) => (c as HTMLCanvasElement).toDataURL());
  const a = await grab();
  await page.evaluate(() => window.__tm!.teleport(-20, -20, 1));
  await page.waitForTimeout(300);
  expect(await grab()).not.toBe(a);
});

test('return button and R key work', async ({ page }) => {
  await enter(page);
  await travel(page, 'egypt');
  const home = () => expect.poll(async () => { const s = await state(page); return !s.warping && s.dest === null; }, { timeout: 90_000 }).toBe(true);
  await page.click('#btn-return');
  await home();
  await travel(page, 'egypt');
  await page.keyboard.press('KeyR');
  await home();
});

test('leaving photo mode through another panel restores everything', async ({ page }) => {
  await enter(page);
  await travel(page, 'egypt');
  for (const key of ['KeyJ', 'KeyO']) {
    await page.keyboard.press('KeyP');
    await page.locator('#photo-fov').fill('30');
    await page.locator('#view').focus();
    await page.keyboard.press(key);
    await page.keyboard.press('Escape');
    await expect(page.locator('#map'), key).toBeVisible();
    await expect.poll(async () => (await state(page)).fov, { message: key }).toBe(72);
  }
});

test('weather changes by itself and a manual choice holds', async ({ page }) => {
  await enter(page);
  await travel(page, 'egypt');
  const first = (await state(page)).weather;
  await page.evaluate(() => window.__tm!.setWeatherInterval(1));
  await expect.poll(async () => (await state(page)).weather, { timeout: 10_000 }).not.toBe(first);
  await page.evaluate(() => window.__tm!.setWeather('fog'));
  await page.waitForTimeout(2500);
  expect((await state(page)).weather).toBe('fog');
});
