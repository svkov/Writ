/// <reference types="node" />
import { join } from 'node:path';
import { expect, test } from 'playwright/test';
import { places } from '../../core/kingdom';
import { landmarks } from '../../core/landmarks';
import { e2eStorageKeys, unlockedProfileSave } from './helpers';

test('Путевые заметки · открытие мельницы без остановки похода и возврат через дневник', async ({ page }) => {
  test.setTimeout(100000);
  await page.setViewportSize({ width: 430, height: 860 });
  await page.addInitScript(
    ({ keys, save, start }) => {
      localStorage.setItem(keys.analyticsNoTrack, '1');
      const key = 'writ3d:' + keys.worldMap;
      if (localStorage.getItem(key)) return;
      localStorage.setItem('writ3d:' + keys.roster, JSON.stringify({ ...save, firstOrderConfirmed: true }));
      localStorage.setItem(
        key,
        JSON.stringify({
          nodes: { s1: 'completed' },
          journey: { position: start, scenes: ['intro'], quests: [], track: 's2' },
        }),
      );
    },
    { keys: e2eStorageKeys, save: unlockedProfileSave, start: places.start },
  );
  const mill = landmarks.find(({ id }) => id === 'mill')!;
  const journal = page.locator('[data-journal]');
  const note = page.locator('[data-note=mill]');
  await page.goto('/3d/');
  await page.locator('[data-title-action=continue]').click();
  await page.locator('[data-overview]').click();
  const chart = page.locator('.chart');
  await expect(chart).toBeVisible();
  await expect(chart.locator('.chart-relief')).toBeVisible();
  await expect(chart.locator('[data-kind=landmark]')).toHaveCount(0);
  const bounds = (await chart.boundingBox())!;
  await chart.click({
    position: {
      x: (mill.viewpoint.x / 200) * bounds.width,
      y: (mill.viewpoint.z / 160) * bounds.height,
    },
  });
  await expect(journal).toHaveClass(/unread/, { timeout: 25000 });
  await expect(page.locator('.atlas')).not.toHaveClass(/walking/);
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.locator('[data-world-map-start]')).toHaveAttribute('data-goal', 's2');
  await page.keyboard.down('KeyS');
  await page.waitForFunction(() => Number(document.querySelector<HTMLElement>('.atlas')?.dataset.z) > 129);
  await page.keyboard.up('KeyS');
  await journal.click();
  await expect(note.locator('p')).toHaveText(mill.note);
  if (process.env.WRIT_SHOTS)
    await page.screenshot({
      path: join(process.env.WRIT_SHOTS, 'landmark-journal.png'),
      animations: 'disabled',
    });
  await note.locator('[data-show-site=mill]').click();
  await expect(chart.locator('[data-place=mill]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.site-detail h3')).toHaveText(mill.name);
  if (process.env.WRIT_SHOTS)
    await page.screenshot({
      path: join(process.env.WRIT_SHOTS, 'landmark-chart.png'),
      animations: 'disabled',
    });
  await page.locator('[data-revisit=mill]').click();
  await expect
    .poll(
      async () => {
        const z = await page.locator('.atlas').getAttribute('data-z');
        return Math.abs(Number(z) - mill.viewpoint.z);
      },
      { timeout: 20000 },
    )
    .toBeLessThan(0.05);
  await expect(page.locator('[data-world-map-start]')).toHaveAttribute('data-goal', 's2');
  await page.reload();
  await page.locator('[data-title-action=continue]').click();
  await expect(journal).toBeVisible({ timeout: 30000 });
  await expect(journal).not.toHaveClass(/unread/);
  await journal.click();
  await expect(page.locator('[data-note]')).toHaveCount(1);
  await expect(note).toContainText(mill.name);
});
