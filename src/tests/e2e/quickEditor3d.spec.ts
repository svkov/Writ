/// <reference types="node" />
import { join } from 'node:path';
import { expect, test, type Page } from 'playwright/test';
import { e2eStorageKeys, unlockedProfileSave } from './helpers';

async function shot(page: Page, name: string) {
  if (!process.env.WRIT_SHOTS) return;
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(process.env.WRIT_SHOTS, 'writ-' + name + '.png') });
}

async function setupOrders(page: Page) {
  await page.addInitScript(
    ({ keys, save }) => {
      localStorage.setItem(keys.analyticsNoTrack, '1');
      localStorage.setItem(
        'writ3d:' + keys.roster,
        JSON.stringify({
          ...save,
          states: save.states.map((hero) => ({
            ...hero,
            unlocked: ['archer', 'healer', 'paladin'].includes(hero.id),
          })),
          firstOrderConfirmed: true,
          skillAutomationLessonSeen: true,
          targetPriorityLessonSeen: true,
          reactiveHealLessonSeen: true,
        }),
      );
      localStorage.setItem(
        'writ3d:' + keys.worldMap,
        JSON.stringify({ nodes: { s1: 'completed', s2: 'available' } }),
      );
    },
    { keys: e2eStorageKeys, save: unlockedProfileSave },
  );
}

async function openOrders(page: Page) {
  await page.goto('/3d/');
  await page.locator('[data-title-action=continue]').click();
  await page.locator('[data-world-map-start]').click();
  await page.locator('[data-plan-edit]').click();
  return page.locator('#tab-script .orders-board');
}

test('3D · старые приказы обновляются только по выбору игрока, перенос можно отменить', async ({ page }) => {
  test.setTimeout(100000);
  await setupOrders(page);
  await page.addInitScript((key) => {
    const priority = { type: 'enemy_class', value: 'support' };
    const script = {
      version: 1,
      rules: [
        {
          id: 'legacy-support',
          enabled: true,
          condition: { subject: 'any_enemy', predicate: 'has_class', param: priority },
          action: { type: 'switch_target', param: priority },
        },
        {
          id: 'legacy-attack',
          enabled: true,
          condition: { subject: 'current_enemy', predicate: 'exists', param: null },
          action: { type: 'attack', param: null },
        },
      ],
    };
    localStorage.setItem(
      'writ3d:' + key,
      JSON.stringify({
        archer: { active: 'legacy', presets: [{ id: 'legacy', name: 'Лира', script }] },
      }),
    );
  }, e2eStorageKeys.scriptLibrary);
  const board = await openOrders(page);
  const swap = board.locator('[data-quick-rule=legacy-support]');
  await expect(swap).toBeVisible();
  await board.getByRole('button', { name: 'Обновить формат' }).click();
  await expect(board.locator('[data-migration-preview]')).toBeVisible();
  await expect(swap).toHaveCount(1);
  await board.locator('[data-migrate-legacy]').click();
  await expect(board.locator('[data-quick-add=switch_target]')).toHaveCount(0);
  await expect(board.locator('[data-quick-target=enemy_class-support]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await board.locator('[data-quick-remove-target]').click();
  await expect(board.locator('[data-quick-remove-target]')).toHaveCount(0);
  await board.locator('[data-quick-undo]').click();
  await expect(board.locator('[data-quick-remove-target]')).toHaveCount(1);
  await board.locator('[data-quick-undo]').click();
  await expect(swap).toBeVisible();
  await expect(board.locator('[data-quick-add=switch_target]')).toHaveCount(1);
});

test('3D · добавление, перетаскивание, отмена и общий скрипт мастерской и арены', async ({ page }) => {
  test.setTimeout(185000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await setupOrders(page);
  const read = (id: string) =>
    page.evaluate(
      ({ key, id }) => {
        const hero = JSON.parse(localStorage.getItem('writ3d:' + key)!)[id];
        return hero.presets.find((p: { id: string }) => p.id === hero.active).script;
      },
      { key: e2eStorageKeys.scriptLibrary, id },
    );
  const board = await openOrders(page);
  const orders = board.locator('[data-quick-rule]');
  await expect(board).toHaveAttribute('data-quick-hero', 'archer');
  const originalAim = await board.getAttribute('data-quick-aim');
  const support = board.locator('[data-quick-target=enemy_class-support]');
  await support.hover();
  await expect(board).toHaveAttribute('data-quick-aim', /.+/);
  const supportAim = await board.getAttribute('data-quick-aim');
  expect(supportAim).not.toEqual(originalAim);
  await expect(support).toHaveAttribute('aria-pressed', 'false');
  await support.click();
  const healerPoint = await page.locator('#game-container canvas').evaluate((canvas) => {
    const rect = canvas.getBoundingClientRect();
    const plane = canvas as HTMLCanvasElement;
    return {
      x: rect.left + (610 * rect.width) / plane.width,
      y: rect.top + (350 * rect.height) / plane.height,
    };
  });
  await page.mouse.click(healerPoint.x, healerPoint.y);
  await expect(board.locator('[data-quick-target="enemy_name-Лекарь"]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await board.locator('[data-quick-undo]').click({ timeout: 5000 });
  await expect(page.locator('[data-enemy-scene-card]')).toBeHidden();
  await expect(support).toHaveAttribute('aria-pressed', 'true');
  await board.locator('[data-quick-add=precise_shot]').click();
  await expect(orders.first()).toHaveAttribute('data-quick-skill', 'precise_shot');
  const saved = await read('archer');
  expect(saved.rules[0]).toMatchObject({
    condition: { predicate: 'is_ready', param: { value: 'precise_shot' } },
    action: { type: 'use_skill', param: { value: 'precise_shot' } },
  });
  expect(saved.targetPriorities[0].selector.value).toBe('support');
  await shot(page, 'quick-first');
  await board.locator('[data-quick-all]').click();
  await expect(orders).toHaveCount(3);
  await page.keyboard.press('Control+z');
  await expect(orders).toHaveCount(2);
  await board.locator('[data-quick-redo]').click();
  await expect(orders).toHaveCount(3);
  await orders.nth(1).dragTo(orders.first());
  await expect(orders.first()).toHaveAttribute('data-quick-skill', 'volley');
  await orders.first().getByRole('button', { name: 'Выключить' }).click();
  await expect(orders.first()).toHaveAttribute('data-enabled', 'false');
  await board.locator('[data-quick-undo]').click();
  await expect(orders.first()).toHaveAttribute('data-enabled', 'true');
  await shot(page, 'quick-volley');
  await orders.first().getByRole('button', { name: 'Дублировать' }).click();
  await expect(orders).toHaveCount(4);
  await orders.nth(1).getByRole('button', { name: 'Удалить' }).click();
  await expect(orders).toHaveCount(3);
  await board.locator('[data-quick-select=healer]').click();
  await board.locator('[data-quick-add=ally_heal]').click();
  await expect(board.locator('input[type=range]')).toHaveValue('70');
  await board.locator('input[type=range]').fill('55');
  await expect(orders.first()).toContainText('55%');
  expect((await read('healer')).rules[0].condition.param.value).toBe(55);
  await shot(page, 'quick-heal');
  await board.locator('[data-quick-select=archer]').click();
  await expect(orders.first()).toHaveAttribute('data-quick-skill', 'volley');
  await expect(board.getByRole('button', { name: 'Подробно' })).toHaveCount(0);
  await orders.nth(1).locator('.qo-if').click();
  await orders.nth(1).locator('[data-quick-add-condition]').click();
  const extra = orders.nth(1).locator('[data-quick-condition="1"]');
  await extra.locator('input[type=range]').fill('42');
  expect((await read('archer')).rules[1].conditions[1].param.value).toBe(42);
  await shot(page, 'order-conditions');
  await orders.nth(1).locator('[data-quick-tactic=support]').click();
  expect((await read('archer')).rules[1].conditions[2].param.value).toBe('support');
  await board.locator('[data-quick-undo]').click();
  await orders.nth(1).locator('[data-quick-action]').selectOption('wait');
  expect((await read('archer')).rules[1].action.type).toBe('wait');
  await board.locator('[data-quick-undo]').click();
  await expect(orders.nth(1).locator('[data-quick-action]')).toHaveValue('precise_shot');
  await board.getByRole('button', { name: 'Схема' }).click();
  await expect(page.locator('#flow-view')).toBeVisible();
  await expect(page.locator('#view-list-btn')).toHaveCount(0);
  await page.locator('#view-toggle [data-quick-back]').click();
  await expect(orders).toHaveCount(3);
  await page.locator('[data-prep-workshop]').click();
  await page.locator('[data-workshop-tab=script]').click();
  const shop = page.locator('.writ-workshop .orders-board');
  await expect(shop.locator('[data-quick-rule]')).toHaveCount(3);
  await shop.locator('[data-quick-target=target_priority-lowest_hp]').click();
  await page.keyboard.press('Meta+z');
  await expect(shop.locator('[data-quick-target=enemy_class-support]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.keyboard.press('Meta+Shift+z');
  await expect(shop.locator('[data-quick-target=target_priority-lowest_hp]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await shot(page, 'quick-workshop');
  await expect(shop.getByRole('button', { name: 'Подробно' })).toHaveCount(0);
  const precise = shop.locator('[data-quick-rule][data-quick-skill=precise_shot]');
  await precise.locator('.qo-if').click();
  await expect(precise.locator('input[type=range]')).toHaveValue('42');
  await precise.locator('[data-quick-remove-condition]').last().click();
  await expect(precise.locator('input[type=range]')).toHaveCount(0);
  await shop.locator('[data-quick-undo]').click();
  await expect(precise.locator('input[type=range]')).toHaveValue('42');
  await page.locator('.writ-workshop > :first-child > button').click();
  await page.locator('.tab-btn[data-tab=script]').click();
  await expect(board.locator('[data-quick-target=target_priority-lowest_hp]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.setViewportSize({ width: 430, height: 860 });
  await shot(page, 'quick-mobile');
  await page.reload();
  await page.locator('[data-title-action=continue]').click();
  await page.locator('[data-world-map-start]').click();
  await page.locator('.tab-btn[data-tab=script]').click();
  await expect(orders.first()).toHaveAttribute('data-quick-skill', 'volley');
  await expect(board.locator('[data-quick-target=target_priority-lowest_hp]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(errors).toEqual([]);
});
