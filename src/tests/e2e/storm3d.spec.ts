/// <reference types="node" />
import { join } from 'node:path';
import { test, expect, type Page } from 'playwright/test';
import { e2eStorageKeys, unlockedProfileSave } from './helpers';
import { encounter, onRoad } from './roam';

async function shot(page: Page, name: string) {
  if (process.env.WRIT_SHOTS) {
    await page.screenshot({ path: join(process.env.WRIT_SHOTS, name + '.png') });
  }
}

async function reachChapter(page: Page, completed = 12) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(
    ({ keys, save, completed, journey }) => {
      localStorage.setItem(keys.analyticsNoTrack, '1');
      localStorage.setItem(
        'writ3d:' + keys.roster,
        JSON.stringify({
          ...save,
          states: save.states.map((hero) => ({ ...hero, level: 10, maxHp: 660, unlocked: true })),
          firstOrderConfirmed: true,
          skillAutomationLessonSeen: true,
          targetPriorityLessonSeen: true,
          reactiveHealLessonSeen: true,
        }),
      );
      const nodes = Object.fromEntries(
        [...Array.from({ length: completed }, (_, i) => 's' + (i + 1)), 'boss1', 's4b'].map((id) => [
          id,
          'completed',
        ]),
      );
      localStorage.setItem('writ3d:' + keys.worldMap, JSON.stringify({ nodes, journey }));
    },
    { keys: e2eStorageKeys, save: unlockedProfileSave, completed, journey: onRoad('s' + (completed + 1)) },
  );
  await page.goto('/3d/');
  await page.locator('[data-title-action=continue]').click();
  await expect(page.locator('[data-world-map-chapter="4"]')).toBeVisible({ timeout: 15000 });
  await page.locator('[data-overview]').click();
  await expect(page.locator('[data-place=s' + (completed + 1) + ']')).toHaveAttribute('data-place-state', 'available');
  await expect(page.locator('[data-place=s12]')).toHaveAttribute('data-place-state', 'completed');
  await expect(page.locator('[data-place=s16]')).toHaveAttribute('data-place-state', 'available');
  await page.keyboard.press('Escape');
  return errors;
}

test('Грозовой рубеж · замах, пауза, прерывание и повторный вход', async ({ page }) => {
  test.setTimeout(155000);
  const errors = await reachChapter(page);
  await shot(page, 'map');
  await encounter(page);
  await page.locator('[data-plan-mode=manual]').click();
  await shot(page, 'plan');
  await page.locator('[data-start-battle]').click();
  const warning = page.locator('[data-field-warning]');
  await expect(warning).toBeVisible({ timeout: 18000 });
  await page.keyboard.press('KeyZ');
  await expect(page.locator('[data-speed="0"]')).toHaveClass(/active/);
  const timer = page.locator('[data-impact-time]');
  await expect(warning).toContainText('Разряд');
  const remaining = await timer.innerText();
  await expect(page.locator('[data-select-fighter][data-danger]').first()).toBeVisible();
  await shot(page, 'warning');
  for (const [width, height] of [
    [430, 860],
    [800, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await shot(page, 'warning-' + width);
    await expect(warning).toBeInViewport({ ratio: 0.98 });
    await expect(timer).toHaveText(remaining);
  }
  await page.locator('[data-interrupt-cast]').click();
  await expect(warning).toBeHidden();
  await expect(page.locator('[data-select-fighter][data-danger]')).toHaveCount(0);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.locator('[data-battle-journal]').click();
  await expect(page.locator('dialog.writ-journal ol')).toContainText('прервано');
  await page.keyboard.press('Escape');
  await page.locator('#battle-restart-btn').click();
  await page.locator('.writ-confirm [value=ok]').click();
  if (await page.locator('[data-speed="0"].active').count()) await page.keyboard.press('KeyZ');
  await expect(warning).toBeVisible({ timeout: 20000 });
  await expect(page.locator('[data-interrupt-cast]')).toBeEnabled();
  await page.keyboard.press('KeyF');
  await expect(warning).toBeHidden();
  expect(errors).toEqual([]);
});

test('Грозовой рубеж · быстрые манёвры, смена союзника и сохранение', async ({ page }) => {
  test.setTimeout(150000);
  const errors = await reachChapter(page);
  await encounter(page);
  await page.locator('[data-plan-mode=auto]').click();
  await page.locator('[data-plan-edit]').click();
  const board = page.locator('#tab-script .orders-board');
  const add = (key: string) => board.locator('[data-quick-add=' + key + ']').click();
  await add('evade');
  await add('interrupt');
  await expect(board.locator('[data-quick-rule][data-quick-skill=evade]')).toHaveCount(1);
  await shot(page, 'orders');
  await board.locator('[data-quick-undo]').click();
  await expect(board.locator('[data-quick-rule][data-quick-skill=interrupt]')).toHaveCount(0);
  await add('interrupt');
  await board.locator('[data-quick-select=paladin]').click();
  await add('guard');
  const guard = board.locator('[data-quick-rule][data-quick-skill=guard] [data-quick-action]');
  await guard.selectOption('guard:archer');
  await expect(guard).toHaveValue('guard:archer');
  await shot(page, 'guard');
  await page.reload();
  await page.locator('[data-title-action=continue]').click();
  await encounter(page);
  await page.locator('[data-plan-edit]').click();
  await board.locator('[data-quick-select=paladin]').click();
  await expect(guard).toHaveValue('guard:archer');
  await board.locator('[data-quick-select=archer]').click();
  await expect(board.locator('[data-quick-rule][data-quick-skill=interrupt]')).toHaveCount(1);
  await page.setViewportSize({ width: 430, height: 860 });
  await shot(page, 'orders-430');
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.locator('[data-plan-mode=auto]').click();
  await page.locator('[data-start-battle]').click();
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          // @ts-expect-error Vite serves the same combat log as the journal
          const { combatLog } = await import('/src/core/combatLog.ts');
          return combatLog.getAll().some((event: { text: string }) => event.text.includes('Лира · прервано'));
        }),
      { timeout: 20000 },
    )
    .toBe(true);
  await page.locator('[data-battle-journal]').click();
  await expect(page.locator('dialog.writ-journal ol')).toContainText('Лира · прервано');
  await shot(page, 'auto');
  expect(errors).toEqual([]);
});

test('Чёрный маяк · из двух замахов прерывается ближайший, второй приходится обходить', async ({ page }) => {
  test.setTimeout(110000);
  const errors = await reachChapter(page, 15);
  await encounter(page);
  await page.locator('[data-plan-mode=manual]').click();
  await page.locator('[data-start-battle]').click();
  const warning = page.locator('[data-field-warning]');
  await expect(warning).toContainText('Омут', { timeout: 18000 });
  await expect(warning.locator('small')).toContainText('Затем Око бури', { timeout: 18000 });
  await page.keyboard.press('KeyZ');
  await expect(warning).toContainText('Омут');
  await shot(page, 'admiral');
  await page.keyboard.press('KeyF');
  await expect(warning.locator('strong')).toHaveText('Око бури');
  await expect(page.locator('[data-interrupt-cast]')).toBeDisabled();
  const endangered = page.locator('[data-select-fighter][data-danger]').first();
  const name = await endangered.getAttribute('data-select-fighter');
  await endangered.click();
  const p = await page.locator('#game-container canvas').evaluate((node: HTMLCanvasElement) => {
    const rect = node.getBoundingClientRect();
    return { x: rect.x + (rect.width * 555) / node.width, y: rect.y + (rect.height * 438) / node.height };
  });
  await page.mouse.click(p.x, p.y);
  await page.keyboard.press('KeyZ');
  await expect(page.locator('[data-select-fighter=' + name + ']')).not.toHaveAttribute('data-danger', '');
  await expect(warning).toContainText('Око бури');
  await page.keyboard.press('KeyZ');
  await shot(page, 'escape');
  expect(errors).toEqual([]);
});
