/// <reference types="node" />
import { join } from 'node:path';
import { expect, test, type Page } from 'playwright/test';
import { e2eStorageKeys, unlockedProfileSave } from './helpers';

async function shot(page: Page, name: string) {
  if (!process.env.WRIT_SHOTS) return;
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(process.env.WRIT_SHOTS, 'writ-skill-' + name + '.png') });
}

test('3D · граф навыков показывает путь к вершине, сохраняет покупку и возвышение', async ({ page }) => {
  test.setTimeout(155000);
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.addInitScript(
    ({ keys, save }) => {
      localStorage.setItem(keys.analyticsNoTrack, '1');
      const storage = 'writ3d:' + keys.roster;
      if (localStorage.getItem(storage)) return;
      localStorage.setItem(
        storage,
        JSON.stringify({
          ...save,
          essence: 100,
          firstOrderConfirmed: true,
          states: save.states.map((unit) => ({
            ...unit,
            level: 6,
            unlocked: true,
            skillPoints: unit.id === 'paladin' ? 0 : 3,
            unlockedNodes: unit.id === 'archer' ? ['archer_accuracy_1', 'archer_accuracy_2'] : [],
          })),
        }),
      );
      localStorage.setItem(
        'writ3d:' + keys.worldMap,
        JSON.stringify({ nodes: { s1: 'completed', s2: 'available' } }),
      );
    },
    { keys: e2eStorageKeys, save: unlockedProfileSave },
  );
  const open = async () => {
    await page.goto('/3d/');
    await page.locator('[data-title-action=continue]').click();
    await page.locator('[data-world-map-action=workshop]').click();
    await page.locator('[data-workshop-tab=skills]').click();
  };
  await open();
  const graph = page.locator('[data-skill-graph]');
  const nodes = graph.locator('[data-skill-node]');
  const learn = graph.locator('[data-skill-learn]');
  const step = (n: number) => graph.locator('[data-skill-node=archer_accuracy_' + n + ']');
  await expect(nodes).toHaveCount(15);
  await expect(graph.locator('[data-skill-edge]')).toHaveCount(15);
  await expect(step(3)).toHaveAttribute('data-skill-node-state', 'available');
  await expect(graph.locator('[data-character-preview-ready]')).toBeVisible();
  await shot(page, 'graph');
  await step(5).click();
  await expect(learn).toBeDisabled();
  await expect(graph.locator('[data-path=true]')).toHaveCount(5);
  await graph.locator('[data-skill-requirement=archer_accuracy_3]').click();
  await expect(step(3)).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(step(2)).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('ArrowRight');
  await expect(step(3)).toHaveAttribute('aria-pressed', 'true');
  await graph.getByRole('button', { name: 'Увеличить' }).click();
  await expect(graph.locator('[data-zoomed=true]')).toBeVisible();
  await graph.getByRole('button', { name: 'Показать весь граф' }).click();
  for (const n of [3, 4, 5]) {
    await step(n).click();
    await expect(learn).toBeEnabled();
    await learn.click();
    await expect(step(n)).toHaveAttribute('data-skill-node-state', 'unlocked');
  }
  await graph.locator('[data-branch-ascension-buy=accuracy]').click();
  await expect(graph.locator('[data-branch-ascension-step=accuracy]')).toContainText('1/3');
  await expect(page.locator('[data-workshop-essence]')).toContainText('20');
  await page.locator('[data-workshop-roster=paladin]').click();
  await expect(nodes).toHaveCount(20);
  await expect(learn).toBeDisabled();
  await shot(page, 'paladin');
  await page.setViewportSize({ width: 430, height: 860 });
  await page.locator('[data-workshop-roster=healer]').click();
  await expect(graph).toHaveAttribute('data-skill-graph', 'healer');
  await expect(nodes).toHaveCount(15);
  await expect(learn).toBeEnabled();
  await shot(page, 'mobile');
  await page.setViewportSize({ width: 1280, height: 800 });
  await open();
  await expect(step(5)).toHaveAttribute('data-skill-node-state', 'unlocked');
  await expect(page.locator('[data-workshop-essence]')).toContainText('20');
  expect(errors).toEqual([]);
});
