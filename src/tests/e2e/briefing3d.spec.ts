/// <reference types="node" />
import { join } from 'node:path';
import { expect, test, type Page } from 'playwright/test';
import { e2eStorageKeys, unlockedProfileSave } from './helpers';
import { encounter, onRoad, speakTo } from './roam';

async function shot(page: Page, name: string) {
  if (!process.env.WRIT_SHOTS) return;
  await page.waitForTimeout(380);
  await page.screenshot({ path: join(process.env.WRIT_SHOTS, 'briefing-' + name + '.png') });
}

async function setup(page: Page, completed: number) {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.addInitScript(
    ({ keys, save, completed, journey }) => {
      localStorage.setItem(keys.analyticsNoTrack, '1');
      localStorage.setItem(
        'writ3d:' + keys.roster,
        JSON.stringify({
          ...save,
          states: save.states.map((hero) => ({ ...hero, unlocked: true })),
          firstOrderConfirmed: true,
          skillAutomationLessonSeen: true,
          targetPriorityLessonSeen: true,
          reactiveHealLessonSeen: true,
        }),
      );
      const finished = Array.from({ length: completed }, (_, n) => 's' + (n + 1));
      if (completed >= 4) finished.push('boss1', 's4b');
      const nodes = Object.fromEntries(finished.map((id) => [id, 'completed']));
      nodes['s' + (completed + 1)] = 'available';
      localStorage.setItem('writ3d:' + keys.worldMap, JSON.stringify({ nodes, journey }));
    },
    { keys: e2eStorageKeys, save: unlockedProfileSave, completed,
      journey: onRoad(completed === 6 ? 'npc_trial_lyra' : 's2') },
  );
  await page.goto('/3d/');
  await page.locator('[data-title-action=continue]').click();
  return errors;
}

test('Сбор отряда · выбор героя и резерва, разведка, цель и приказы на телефоне', async ({ page }) => {
  test.setTimeout(155000);
  const errors = await setup(page, 1);
  await encounter(page);
  const members = page.locator('[data-prep-char][data-selected=true]');
  const start = page.locator('[data-start-battle]');
  const scout = page.locator('[data-plan-target]');
  await expect(members).toHaveCount(6);
  await expect(scout).toHaveValue('Лекарь');
  await shot(page, 'party');
  await page.locator('[data-prep-focus=paladin]').click();
  await expect(page.locator('[data-prep-char=paladin]')).toHaveAttribute('data-focused', 'true');
  await expect(members).toHaveCount(6);
  await page.locator('[data-prep-toggle=healer]').click();
  await expect(members).toHaveCount(5);
  await page.locator('[data-prep-toggle=healer]').click();
  await expect(members).toHaveCount(6);
  await page.locator('[data-prep-focus=archer]').click();
  await page.locator('[data-prep-step="1"]').click();
  await expect(scout).not.toHaveValue('Лекарь');
  await page.locator('[data-prep-step="-1"]').click();
  await expect(scout).toHaveValue('Лекарь');
  await page.locator('[data-plan-apply]').click();
  await expect(page.locator('[data-plan-status]')).toContainText('Лекарь');
  await page.locator('[data-plan-mode=manual]').click();
  await expect(page.locator('[data-plan-apply]')).toBeHidden();
  await page.locator('[data-plan-mode=auto]').click();

  for (const [width, height] of [
    [1440, 900],
    [800, 390],
    [430, 860],
    [360, 740],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(start).toBeInViewport({ ratio: 0.99 });
    await expect(page.locator('[data-prep-back]')).toBeInViewport({ ratio: 0.99 });
    await expect(page.locator('[data-plan-mode=auto]')).toBeInViewport({ ratio: 0.99 });
    await shot(page, String(width));
  }
  await page.locator('[data-plan-edit]').click();
  await expect(page.locator('#tab-script .orders-board')).toBeVisible();
  await expect(page.locator('.writ-plan')).toBeHidden();
  await expect(start).toBeInViewport({ ratio: 0.99 });
  await shot(page, 'mobile-orders');
  await page.locator('[data-tab=party]').click();
  await expect(members).toHaveCount(6);
  await page.locator('[data-prep-back]').click();
  await expect(page.locator('[data-world-map-screen]')).toBeVisible();
  expect(errors).toEqual([]);
});

test('Испытание Лиры · одна участница, награда и ранние манёвры', async ({ page }) => {
  test.setTimeout(95000);
  const errors = await setup(page, 6);
  await speakTo(page, 'trial_lyra');
  await page.locator('[data-page-action]').click();
  await expect(page.locator('[data-prep-solo=archer]')).toContainText('За первую победу', { timeout: 20000 });
  await expect(page.locator('[data-prep-char]')).toHaveCount(1);
  await expect(page.locator('[data-prep-toggle]')).toHaveCount(0);
  await expect(page.locator('[data-prep-focus=archer]')).toBeVisible();
  await shot(page, 'trial');
  await page.locator('[data-plan-edit]').click();
  await expect(page.locator('[data-quick-add=distance]')).toBeVisible();
  await shot(page, 'trial-orders');
  expect(errors).toEqual([]);
});
