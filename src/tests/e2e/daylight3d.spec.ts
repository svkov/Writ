/// <reference types="node" />
import { join } from 'node:path';
import { expect, test, type Page } from 'playwright/test';
import { CLOCK_STORAGE_KEY } from '../../core/storageRegistry';
import { e2eStorageKeys, unlockedProfileSave } from './helpers';

// Sample the rendered scene, including the sky behind the transparent WebGL canvas.
async function brightness(page: Page, id: string) {
  const png = await page.screenshot({
    path: process.env.WRIT_SHOTS ? join(process.env.WRIT_SHOTS, 'light-' + id + '.png') : undefined,
  });
  return page.evaluate(async (data) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + data;
    await img.decode();
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const pixels = ctx.getImageData(30, 20, 240, 85).data;
    let total = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      total += 0.21 * pixels[i] + 0.72 * pixels[i + 1] + 0.07 * pixels[i + 2];
    }
    return total / (pixels.length / 4);
  }, png.toString('base64'));
}

test('Арден · в лагере, на карте и в сцене встречи одно время суток', async ({ page }) => {
  test.setTimeout(150000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(
    ({ keys, save, clock }) => {
      localStorage.setItem(keys.analyticsNoTrack, '1');
      localStorage.setItem(clock, location.search === '?night' ? '900' : '300');
      localStorage.setItem(
        'writ3d:' + keys.roster,
        JSON.stringify({
          ...save,
          firstOrderConfirmed: true,
          states: save.states.map((hero) => ({ ...hero, unlocked: ['archer', 'healer'].includes(hero.id) })),
        }),
      );
      localStorage.setItem(
        'writ3d:' + keys.worldMap,
        JSON.stringify({ nodes: { s1: 'completed', s2: 'available' } }),
      );
    },
    { keys: e2eStorageKeys, save: unlockedProfileSave, clock: CLOCK_STORAGE_KEY },
  );

  async function visit(time: 'day' | 'night') {
    await page.goto('/3d/?' + time);
    await expect(page.locator('[data-title-action=continue]')).toBeVisible({ timeout: 25000 });
    const camp = await brightness(page, time + '-camp');
    await page.locator('[data-title-action=continue]').click();
    await expect(page.locator('[data-world-map-start]')).toBeVisible({ timeout: 25000 });
    await expect(page.locator('.atlas .location small')).toContainText(time === 'day' ? 'День · ' : 'Ночь · ');
    const world = await brightness(page, time + '-world');
    await page.locator('[data-world-map-action=workshop]').click();
    await page.locator('[data-workshop-roster=healer]').click();
    await page.locator('[data-hero-memory=healer]').click();
    await expect(page.locator('[data-arrival=healer] .writ-view')).toBeVisible();
    const memory = await brightness(page, time + '-memory');
    if (time === 'night') {
      await page.setViewportSize({ width: 360, height: 720 });
      await expect(page.locator('[data-arrival=healer] strong')).toHaveText('Фрея', { timeout: 15000 });
      const heading = await page.locator('.writ-arrival header span').boundingBox();
      const skip = await page.locator('.writ-arrival button').boundingBox();
      expect(heading!.x + heading!.width).toBeLessThan(skip!.x);
      if (process.env.WRIT_SHOTS) await brightness(page, 'night-phone');
    }
    return { camp, world, memory };
  }

  const day = await visit('day');
  const night = await visit('night');
  for (const scene of ['camp', 'world', 'memory'] as const) {
    expect(night[scene], scene).toBeGreaterThan(15);
    expect(day[scene] - night[scene], scene).toBeGreaterThan(8);
  }
  expect(errors).toEqual([]);
});
