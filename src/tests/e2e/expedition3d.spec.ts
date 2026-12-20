/// <reference types="node" />
import { join } from 'node:path';
import { expect, test, type Page } from 'playwright/test';
import { e2eStorageKeys, unlockedProfileSave } from './helpers';

type Start = { x: number; z: number; completed: string[]; scenes: string[] };
const world = '[data-world-map-screen][data-x][data-z]';
const goal = '[data-world-map-start]';
const prep = '[data-prep-actions-panel] h1';

async function shot(page: Page, name: string) {
  if (!process.env.WRIT_SHOTS) return;
  await page.waitForTimeout(380);
  await page.screenshot({ path: join(process.env.WRIT_SHOTS, 'expedition-' + name + '.png') });
}

async function begin(page: Page, start?: Start) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error' && msg.text().includes('THREE.')) errors.push(msg.text());
  });
  await page.addInitScript(
    ({ keys, save, start }) => {
      localStorage.setItem(keys.analyticsNoTrack, '1');
      if (!start) return;
      localStorage.setItem('writ3d:' + keys.roster, JSON.stringify({
        ...save,
        states: save.states.map((hero) => ({ ...hero, unlocked: true })),
        firstOrderConfirmed: true,
        targetPriorityLessonSeen: true,
        reactiveHealLessonSeen: true,
      }));
      localStorage.setItem('writ3d:' + keys.worldMap, JSON.stringify({
        nodes: Object.fromEntries(start.completed.map((id) => [id, 'completed'])),
        journey: { position: { x: start.x, z: start.z }, scenes: start.scenes, quests: [] },
      }));
    },
    { keys: e2eStorageKeys, save: unlockedProfileSave, start },
  );
  await page.goto('/3d/');
  await page.locator(start ? '[data-title-action=continue]' : '[data-title-action=new]').click();
  return errors;
}

async function position(page: Page) {
  const map = page.locator(world);
  await expect(map).toBeVisible({ timeout: 30000 });
  return map.evaluate((node: HTMLElement) => ({ x: Number(node.dataset.x), z: Number(node.dataset.z) }));
}

test('Арден · погоня, побег, встреча на тракте и продолжение пути после перезагрузки', async ({ page }) => {
  test.setTimeout(180000);
  const errors = await begin(page);
  await expect(page.locator('[data-page-action]')).toBeVisible({ timeout: 30000 });
  await shot(page, 'letter');
  await page.locator('[data-page-action]').click();
  expect(await position(page)).toEqual({ x: 18, z: 133 });
  await shot(page, 'road');
  const pursuit = page.locator('[data-pursuit]');
  await expect(pursuit).toBeHidden();

  // Reverse on the first frame of the chase, even on a fast renderer.
  await page.keyboard.down('KeyD');
  await page.waitForFunction(() => !!document.querySelector('[data-pursuit]')?.getClientRects().length);
  await page.keyboard.up('KeyD');
  await page.keyboard.down('KeyA');
  await pursuit.waitFor({ state: 'hidden' });
  await page.keyboard.up('KeyA');
  await expect(page.locator(world)).toBeVisible();
  await expect(page.locator(prep)).toHaveCount(0);

  await page.locator(goal).click();
  await expect(page.locator(prep)).toHaveText('Дорога разбойников', { timeout: 65000 });
  await page.locator('[data-prep-back]').click();
  const stopped = await position(page);
  expect(stopped.x).toBeGreaterThan(18);
  await expect(pursuit).toBeHidden();
  await page.reload();
  await page.locator('[data-title-action=continue]').click();
  expect(await position(page)).toEqual(stopped);
  await expect(page.locator('[data-page-action]')).toBeHidden();
  expect(errors).toEqual([]);
});

test('Арден · встреча с Раданом, переход в топи без смены сцены, карта и записи', async ({ page }) => {
  test.setTimeout(145000);
  const errors = await begin(page, {
    x: 98, z: 102, completed: ['s1', 's2', 'boss1'], scenes: ['intro', 'boss1'],
  });
  const map = page.locator(world);
  await expect(map).toHaveAttribute('data-world-map-chapter', '1', { timeout: 30000 });
  const canvas = page.locator('canvas.writ-view');
  const view = await canvas.evaluateHandle((node) => node);
  await page.locator('[data-visit=king]').click();
  await expect(page.locator('[data-page-action]')).toBeVisible({ timeout: 20000 });
  await shot(page, 'king');
  await page.locator('[data-page-action]').click();
  await page.keyboard.down('KeyD');
  await expect(map).toHaveAttribute('data-world-map-chapter', '2', { timeout: 20000 });
  await page.keyboard.up('KeyD');
  expect((await position(page)).x).toBeGreaterThanOrEqual(100);
  expect(await canvas.evaluate((current, original) => current === original, view)).toBe(true);
  await view.dispose();
  await shot(page, 'border');

  await page.locator('[data-overview]').click();
  const marshal = page.locator('[data-place=s8]');
  await expect(marshal).toHaveAttribute('data-place-state', 'available');
  await marshal.click();
  await expect(page.locator('[data-track=s8]')).toBeVisible();
  await shot(page, 'map');
  await page.keyboard.press('Escape');
  await expect(marshal).toBeHidden();
  await page.locator('[data-journal]').click();
  await expect(page.locator('.diary')).toContainText('Глас Железных Сердец');
  const lore = page.locator('.diary details').filter({ hasText: 'Как бьётся сердце' });
  await lore.locator('summary').click();
  await expect(lore.locator('p')).toBeVisible();
  await expect(lore.locator('p')).toContainText('железное сердце');
  await shot(page, 'journal');
  expect(errors).toEqual([]);
});

test('Арден · просьба купца у обоза ведёт к тайнику в лесу', async ({ page }) => {
  test.setTimeout(150000);
  await page.setViewportSize({ width: 430, height: 860 });
  const errors = await begin(page, { x: 36, z: 110, completed: ['s1', 's2'], scenes: ['intro'] });
  await expect(page.locator('[data-visit=npc_side1]')).toBeVisible({ timeout: 30000 });
  await shot(page, 'merchant-phone');
  await page.locator('[data-visit=npc_side1]').click();
  await expect(page.locator('[data-page-action]')).toBeVisible({ timeout: 25000 });
  await shot(page, 'task-phone');
  await page.locator('[data-page-action]').click();
  await expect(page.locator(goal)).toHaveAttribute('data-goal', 'side1');
  await page.locator(goal).click();
  await expect(page.locator(prep)).toHaveText('Тайник в лесу', { timeout: 65000 });
  expect(errors).toEqual([]);
});
