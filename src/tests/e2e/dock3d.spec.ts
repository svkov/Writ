/// <reference types="node" />
import { join } from 'node:path';
import { expect, test } from 'playwright/test';
import { places } from '../../core/kingdom';
import { e2eStorageKeys, unlockedProfileSave } from './helpers';
import { onRoad, speakTo } from './roam';

test('Арден · от пристани Нелы можно дойти до Затонувшего алтаря', async ({ page }) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const journey = onRoad('npc_side2');
  journey.position = { x: places.npc_side2.x + 1.5, z: places.npc_side2.z - 1.8 };
  await page.addInitScript(
    ({ keys, save, journey }) => {
      localStorage.setItem(keys.analyticsNoTrack, '1');
      localStorage.setItem('writ3d:' + keys.roster, JSON.stringify({
        ...save,
        states: save.states.map((hero) => ({ ...hero, unlocked: true })),
        firstOrderConfirmed: true,
        targetPriorityLessonSeen: true,
        reactiveHealLessonSeen: true,
      }));
      const completed = ['s1', 's2', 's3', 's4', 's4b', 'boss1', 's5'];
      localStorage.setItem('writ3d:' + keys.worldMap, JSON.stringify({
        nodes: Object.fromEntries(completed.map((id) => [id, 'completed'])),
        journey,
      }));
    },
    { keys: e2eStorageKeys, save: unlockedProfileSave, journey },
  );
  await page.goto('/3d/');
  await page.locator('[data-title-action=continue]').click();
  await expect(page.locator('[data-visit=npc_side2]')).toBeVisible({ timeout: 30000 });
  if (process.env.WRIT_SHOTS) {
    await page.screenshot({ path: join(process.env.WRIT_SHOTS, 'dock.png') });
  }
  await speakTo(page, 'side2');
  await expect(page.locator('dialog[open]')).toContainText('Лодочница Нела');
  await expect(page.locator('dialog[open]')).toContainText('Ложный звон');
  if (process.env.WRIT_SHOTS) {
    await page.waitForTimeout(600);
    await page.screenshot({ path: join(process.env.WRIT_SHOTS, 'dock-dialogue.png') });
  }
  await page.locator('[data-page-action]').click();
  const goal = page.locator('[data-world-map-start]');
  await expect(goal).toHaveAttribute('data-goal', 'side2');
  await goal.click();
  await expect(page.locator('[data-prep-actions-panel] h1')).toHaveText('Затонувший алтарь', { timeout: 60000 });
  expect(errors).toEqual([]);
});
