/// <reference types="node" />
import { join } from 'node:path';
import { expect, test } from 'playwright/test';
import { stashes } from '../../core/roadsideLoot';
import { e2eStorageKeys, unlockedProfileSave } from './helpers';

test('Арден · сундук в стороне от дороги, новая вещь и отметка после перезагрузки', async ({ page }) => {
  test.setTimeout(110000);
  const chest = stashes.find((s) => s.id === 'ranger')!;
  await page.addInitScript(
    ({ keys, save, chest }) => {
      localStorage.setItem(keys.analyticsNoTrack, '1');
      const map = 'writ3d:' + keys.worldMap;
      if (localStorage.getItem(map)) return;
      localStorage.setItem(
        'writ3d:' + keys.roster,
        JSON.stringify({ ...save, firstOrderConfirmed: true, inventory: [], essence: 45 }),
      );
      localStorage.setItem(
        map,
        JSON.stringify({
          nodes: { s1: 'completed', s2: 'completed' },
          journey: { position: { x: chest.x, z: chest.z + 5 }, scenes: ['intro'], quests: [] },
        }),
      );
    },
    { keys: e2eStorageKeys, save: unlockedProfileSave, chest },
  );
  await page.goto('/3d/');
  const enter = async () => {
    await page.locator('[data-title-action=continue]').click();
    await expect(page.locator('.atlas[data-x]')).toBeVisible({ timeout: 30000 });
  };
  await enter();
  if (process.env.WRIT_SHOTS) await page.screenshot({ path: join(process.env.WRIT_SHOTS, 'arden-loot.png') });
  await page.keyboard.down('KeyW');
  await expect(page.locator('[data-loot=ranger]')).toBeVisible({ timeout: 15000 });
  await page.keyboard.up('KeyW');
  await expect(page.locator('body')).toHaveClass(/workshop-news/);
  const inventory = () =>
    page.evaluate((k) => JSON.parse(localStorage.getItem('writ3d:' + k)!), e2eStorageKeys.roster);
  expect((await inventory()).inventory).toEqual([chest.item]);
  await page.reload();
  await enter();
  await page.locator('[data-journal]').click();
  await expect(page.locator('[data-stash-log]')).toContainText('1 из 12');
  expect((await inventory()).essence).toBe(45);
  expect((await inventory()).inventory).toEqual([chest.item]);
});
