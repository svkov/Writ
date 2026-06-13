import { test, expect } from 'playwright/test';
import { navigateToBattle } from './helpers';

/** Дожидается итогового story-overlay, закрывая возможные нарративные диалоги. */
async function waitForStoryResult(
  page: import('playwright/test').Page,
  targetSelector: string,
  timeout = 75000,
) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const targetVisible = await page.evaluate((sel: string) => {
      const el = document.querySelector(sel) as HTMLElement | null;
      return el ? window.getComputedStyle(el).display !== 'none' : false;
    }, targetSelector);
    if (targetVisible) return;

    // Закрыть диалог нарратива если виден
    const dialogueVisible = await page.evaluate(() => {
      const el = document.getElementById('dialogue-overlay');
      return el ? window.getComputedStyle(el).display !== 'none' : false;
    });
    if (dialogueVisible) {
      await page.evaluate(() => (document.querySelector('#dialogue-overlay button') as HTMLElement)?.click());
      await page.waitForTimeout(350);
      continue;
    }

    await page.waitForTimeout(500);
  }
  throw new Error(`Timeout: ${targetSelector} не появился за ${timeout}ms`);
}

test.describe('Спринт 16 — Аналитика и визуал', () => {
  test.setTimeout(120000);

  test('экран статистики боя появляется после победы', async ({ page }) => {
    await navigateToBattle(page, { autoMode: true, nodeName: 'Дорога', ensureRules: false });
    await page.waitForTimeout(1000);
    await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { battleSystem } = await import('/src/core/battleSystem.ts');
      void battleSystem.onVictory?.();
    });

    // Ждём единый result overlay и переключаемся в статистику внутри него
    await waitForStoryResult(page, '#result-overlay');
    await page.getByRole('button', { name: 'Статистика' }).click();

    // Единый overlay виден и содержит деталь статистики
    const overlay = page.locator('#result-overlay');
    await expect(overlay).toBeVisible();

    // Заголовок итогового экрана присутствует
    await expect(page.locator('#result-title')).toContainText('ПОБЕДА');
    await expect(page.locator('.bstats-name').first()).toBeVisible();
  });

  test('таблица статистики содержит строки с данными героев', async ({ page }) => {
    await navigateToBattle(page, { autoMode: true, nodeName: 'Дорога', ensureRules: false });
    await page.waitForTimeout(1000);
    await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { battleSystem } = await import('/src/core/battleSystem.ts');
      void battleSystem.onVictory?.();
    });

    await waitForStoryResult(page, '#result-overlay');
    await page.getByRole('button', { name: 'Статистика' }).click();

    // Должна быть хотя бы одна строка с именем персонажа
    const nameCell = page.locator('.bstats-name').first();
    await expect(nameCell).toBeVisible();
    const name = await nameCell.textContent();
    expect(name).toBeTruthy();
  });

  test('процедурный фон — canvas отрисован (размер > 0)', async ({ page }) => {
    await navigateToBattle(page, { autoMode: false, nodeName: 'Дорога', ensureRules: false });

    // Проверяем что canvas существует и не пустой
    const canvasExists = await page.evaluate(() => {
      const canvas = document.querySelector('canvas');
      return canvas && canvas.width > 0 && canvas.height > 0;
    });
    expect(canvasExists).toBe(true);
  });
});
