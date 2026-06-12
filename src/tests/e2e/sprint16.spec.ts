import { test, expect } from 'playwright/test';
import { navigateToBattle } from './helpers';

/** Закрывает levelup и unlock оверлеи, пока они видны, пока не появится target-оверлей */
async function waitForOverlayDismissing(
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

    // Закрыть levelup если виден
    const levelupVisible = await page.evaluate(() => {
      const el = document.getElementById('levelup-overlay');
      return el ? window.getComputedStyle(el).display !== 'none' : false;
    });
    if (levelupVisible) {
      await page.evaluate(() => {
        const btn =
          (document.getElementById('levelup-ok-btn') as HTMLElement | null) ??
          (document.querySelector('.levelup-bonus-btn') as HTMLElement | null);
        btn?.click();
      });
      await page.waitForTimeout(400);
      continue;
    }

    // Закрыть unlock если виден
    const unlockVisible = await page.evaluate(() => {
      const el = document.getElementById('unlock-overlay');
      return el ? window.getComputedStyle(el).display !== 'none' : false;
    });
    if (unlockVisible) {
      await page.evaluate(() => (document.getElementById('unlock-btn') as HTMLElement)?.click());
      await page.waitForTimeout(400);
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

    // Ждём экрана статистики, закрывая промежуточные levelup/unlock оверлеи
    await waitForOverlayDismissing(page, '#battle-stats-overlay');

    // Экран статистики виден
    const overlay = page.locator('#battle-stats-overlay');
    await expect(overlay).toBeVisible();

    // Заголовок присутствует
    await expect(page.locator('#bstats-title')).toContainText('СТАТИСТИКА');

    // Кнопка «Далее» закрывает экран
    await page.locator('#bstats-btn').click();
    await expect(overlay).toBeHidden();

    // Теперь появился экран победы
    await expect(page.locator('#result-overlay')).toBeVisible();
  });

  test('таблица статистики содержит строки с данными героев', async ({ page }) => {
    await navigateToBattle(page, { autoMode: true, nodeName: 'Дорога', ensureRules: false });

    await waitForOverlayDismissing(page, '#battle-stats-overlay');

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
