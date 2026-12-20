/// <reference types="node" />
import { join } from 'node:path';
import { test, expect } from 'playwright/test';
import { e2eStorageKeys, unlockedProfileSave } from './helpers';
import { encounter, onRoad, speakTo } from './roam';

for (const [chapter, node, hero, trophy, item] of [
  [2, 'trial_lyra', 'archer', 'trial_bow', 'Тихая тетива'],
  [3, 'trial_eitan', 'paladin', 'trial_aegis', 'Щит дозорного'],
] as const) {
  test(`Личное испытание · ${item} · разговор, подготовка, бой`, async ({ page }) => {
    test.setTimeout(110000);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(({ keys, save, journey }) => {
      localStorage.setItem(keys.analyticsNoTrack, '1');
      localStorage.setItem('writ3d:' + keys.roster, JSON.stringify({
        ...save,
        states: save.states.map(state => ({ ...state, unlocked: true })),
        firstOrderConfirmed: true, skillAutomationLessonSeen: true,
        targetPriorityLessonSeen: true, reactiveHealLessonSeen: true,
      }));
      const nodes = Object.fromEntries([...Array.from({ length: 10 }, (_, i) => 's' + (i + 1)), 'boss1', 's4b']
        .map(id => [id, 'completed']));
      localStorage.setItem('writ3d:' + keys.worldMap, JSON.stringify({ nodes, journey }));
    }, { keys: e2eStorageKeys, save: unlockedProfileSave, journey: onRoad('npc_' + node) });

    await page.goto('/3d/');
    await page.locator('[data-title-action=continue]').click();
    await expect(page.locator(`[data-world-map-chapter="${chapter}"]`)).toBeVisible({ timeout: 20000 });
    await expect(page.locator('[data-world-map-action=sandbox]')).toHaveCount(0);
    await speakTo(page, node);
    await expect(page.locator(`[data-trial-reward="${trophy}"]`)).toContainText(item);
    await expect(page.locator(`[data-trial-hero="${hero}"]`)).toBeVisible();
    if (process.env.WRIT_SHOTS) {
      await page.screenshot({path: join(process.env.WRIT_SHOTS, node + '-map.png')});
      await page.setViewportSize({width:430, height:860});
      await page.screenshot({path: join(process.env.WRIT_SHOTS, node + '-phone.png')});
      await page.setViewportSize({width:1280, height:800});
    }
    await page.locator('[data-page-action]').click();
    if (node === 'trial_eitan') await encounter(page);
    await expect(page.locator(`[data-prep-solo="${hero}"]`)).toContainText(item, { timeout: 20000 });
    if (process.env.WRIT_SHOTS) await page.screenshot({path: join(process.env.WRIT_SHOTS, node + '-plan.png')});
    await page.locator('[data-plan-mode=manual]').click();
    await page.locator('[data-start-battle]').click();
    await expect(page.locator('[data-select-fighter]')).toHaveCount(1);
    await expect(page.locator(`[data-select-fighter="${hero}"]`)).toBeVisible();
    await expect(page.locator('[data-field-warning]')).toBeVisible({timeout:20000});
    if (process.env.WRIT_SHOTS) await page.screenshot({path: join(process.env.WRIT_SHOTS, node + '-fight.png')});
    expect(errors).toEqual([]);
  });
}
