/// <reference types="node" />
import { join } from 'node:path';
import { expect, test, type Page } from 'playwright/test';
import { e2eStorageKeys, unlockedProfileSave } from './helpers';

const inventory = [
  'hunter_bow',
  'pathfinder_bow',
  'demon_hunter_bow',
  'restoration_wand',
  'wasteland_shield',
  'leather_jerkin',
  'scale_mail',
  'sage_cloak',
  'bloodstone',
  'speed_rune',
  'hunter_sigil',
];

async function shot(page: Page, name: string) {
  if (!process.env.WRIT_SHOTS) return;
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(process.env.WRIT_SHOTS, 'writ-' + name + '.png') });
}

test('3D · примерка, надевание и смена комплекта на арене', async ({ page }) => {
  test.setTimeout(150000);
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(
    ({ keys, save, items }) => {
      localStorage.setItem(keys.analyticsNoTrack, '1');
      localStorage.setItem(
        'writ3d:' + keys.roster,
        JSON.stringify({
          ...save,
          inventory: items,
          firstOrderConfirmed: true,
          skillAutomationLessonSeen: true,
          targetPriorityLessonSeen: true,
        }),
      );
      localStorage.setItem(
        'writ3d:' + keys.worldMap,
        JSON.stringify({ nodes: { s1: 'completed', s2: 'available' } }),
      );
    },
    { keys: e2eStorageKeys, save: unlockedProfileSave, items: inventory },
  );

  const loadout = () =>
    page.evaluate(
      (key) => JSON.parse(localStorage.getItem('writ3d:' + key)!).states[0].equipment,
      e2eStorageKeys.roster,
    );
  await page.goto('/3d/');
  await page.locator('[data-title-action=continue]').click();
  await page.locator('[data-world-map-start]').click();
  await page.locator('[data-prep-workshop]').click();
  await page.locator('[data-workshop-tab=equipment]').click();
  const panel = page.locator('[data-workshop-equipment]');
  const frame = panel.locator('[data-character-preview-ready] canvas');
  const snapshot = () => frame.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
  const item = (id: string) => panel.locator('[data-item-card="' + id + '"]');
  const icons = panel.locator('[data-item-card] [data-item-icon]');
  await expect(icons).toHaveCount(inventory.length);
  expect(await icons.evaluateAll((list) => new Set(list.map((svg) => svg.innerHTML)).size)).toBe(
    inventory.length,
  );
  const original = await snapshot();
  const bow = item('demon_hunter_bow');
  await bow.hover();
  await expect(panel.locator('[data-preview-item]')).toHaveAttribute('data-preview-item', 'demon_hunter_bow');
  expect(await loadout()).toMatchObject({ weapon: null });
  const preview = await snapshot();
  expect(preview !== original).toBe(true);
  await shot(page, 'gear-fitting');
  await bow.click();
  await expect(bow).toHaveAttribute('data-item-state', 'equipped');
  expect((await snapshot()) === preview).toBe(true);
  await item('scale_mail').click();
  const armoured = await snapshot();
  expect(armoured !== preview).toBe(true);
  await item('speed_rune').click();
  expect((await snapshot()) !== armoured).toBe(true);
  await panel.locator('[data-equipped-slot=relic]').click();
  expect(await loadout()).toMatchObject({ relic: null });
  await item('bloodstone').click();
  await expect(panel.locator('[data-equipped-slot] [data-item-icon]')).toHaveCount(3);
  const kit = { weapon: 'demon_hunter_bow', armor: 'scale_mail', relic: 'bloodstone' };
  expect(await loadout()).toEqual(kit);
  await expect(frame).toBeVisible();
  await shot(page, 'gear');
  await page.locator('[data-workshop-tab=characters]').click();
  await expect(page.locator('[data-workshop-hero] [data-item-icon]')).toHaveCount(3);
  await page.locator('.writ-workshop > :first-child > button').click();
  await expect(page.locator('[data-start-battle]')).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => {
        type Fighter = { enemy: boolean; actor: import('../../edition/actors').Actor };
        const debug = (
          window as Window & {
            __AUTO_RPG_DEBUG__?: { getRenderSystem: () => { arena: { actors: Map<string, Fighter> } } };
          }
        ).__AUTO_RPG_DEBUG__!;
        return [...debug.getRenderSystem().arena.actors.values()].find((unit) => !unit.enemy)?.actor.equipment
          ?.loadout;
      }),
    )
    .toEqual(kit);
  await shot(page, 'gear-arena');
  expect(errors).toEqual([]);
});
