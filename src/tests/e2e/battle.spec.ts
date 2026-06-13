import { test, expect } from 'playwright/test';
import { navigateToBattle, dismissDialogs } from './helpers';

test.describe('Combat log', () => {
  test('panel is visible and shows attack entries in collapsed view', async ({ page }) => {
    await navigateToBattle(page);
    await page.waitForTimeout(3000);

    const panel = page.locator('#combat-log-panel');
    await expect(panel).toBeVisible();

    const items = page.locator('#combat-log-list > div');
    const count = await items.count();
    expect(count).toBeGreaterThan(0);

    // Свёрнутый вид не показывает скрипт-записи (цвет #555 = rgb(85,85,85))
    const colors = await items.evaluateAll(els =>
      els.map(el => window.getComputedStyle(el).color),
    );
    expect(colors.some(c => c === 'rgb(85, 85, 85)')).toBe(false);
  });

  test('expands to 160px and shows timestamps + script entries', async ({ page }) => {
    await navigateToBattle(page);

    // Используем evaluate чтобы не блокироваться на возможных оверлеях
    await page.evaluate(() => document.getElementById('combat-log-toggle')?.click());

    const panel = page.locator('#combat-log-panel');
    await expect(panel).toHaveCSS('height', '160px');

    await page.waitForFunction(
      () => {
        const items = document.querySelectorAll('#combat-log-list > div');
        return [...items].some(
          el => window.getComputedStyle(el).color === 'rgb(85, 85, 85)',
        );
      },
      { timeout: 8000 },
    );

    const items = page.locator('#combat-log-list > div');
    const count = await items.count();
    expect(count).toBeGreaterThan(4);

    // Временны́е метки [M:SS]
    const first = await items.first().textContent();
    expect(first).toMatch(/\[\d+:\d{2}\]/);

    // Есть хотя бы одна скрипт-запись (серый)
    const colors = await items.evaluateAll(els =>
      els.map(el => window.getComputedStyle(el).color),
    );
    expect(colors.some(c => c === 'rgb(85, 85, 85)')).toBe(true);
  });

  test('collapses back to 46px', async ({ page }) => {
    await navigateToBattle(page);
    await page.waitForTimeout(2000);

    await page.evaluate(() => document.getElementById('combat-log-toggle')?.click()); // expand
    await page.waitForTimeout(200);
    await page.evaluate(() => document.getElementById('combat-log-toggle')?.click()); // collapse

    await expect(page.locator('#combat-log-panel')).toHaveCSS('height', '46px');
  });

  test('death entry appears in red when enemy dies', async ({ page }) => {
    await navigateToBattle(page);

    // Ждём пока кто-нибудь умрёт (max 30s)
    await page.waitForFunction(
      () => {
        const list = document.getElementById('combat-log-list');
        return list && [...list.children].some(
          el => window.getComputedStyle(el).color === 'rgb(231, 76, 60)',
        );
      },
      { timeout: 30000 },
    );

    // Закрыть возможный экран победы / levelup перед кликом
    await dismissDialogs(page);
    await page.evaluate(() => {
      document.getElementById('result-btn')?.click();
      document.getElementById('levelup-bonuses')?.querySelector('button')?.click();
    });
    await page.waitForTimeout(300);

    // Используем evaluate — обходит блокировку оверлея
    await page.evaluate(() => document.getElementById('combat-log-toggle')?.click());
    await page.waitForTimeout(300);

    const items = page.locator('#combat-log-list > div');
    const colors = await items.evaluateAll(els =>
      els.map(el => window.getComputedStyle(el).color),
    );
    expect(colors.some(c => c === 'rgb(231, 76, 60)')).toBe(true);
  });
});

test.describe('Debug indicators', () => {
  test('rule indicators show emoji when auto script runs', async ({ page }) => {
    await navigateToBattle(page);
    await page.waitForTimeout(2000);

    // В боевом режиме nodeEditor по умолчанию в flow-view — переключаем на список
    await page.evaluate(() => document.getElementById('view-list-btn')?.click());
    await page.waitForTimeout(500);

    // Ждём пока хотя бы один индикатор получит содержимое
    await page.waitForFunction(
      () => {
        const indicators = document.querySelectorAll('#tab-script .rule-indicator');
        return indicators.length > 0 &&
          [...indicators].some(el => el.textContent?.trim().length > 0);
      },
      { timeout: 8000 },
    );

    const indicators = page.locator('#tab-script .rule-indicator');
    const texts = await indicators.allTextContents();
    const hasIndicator = texts.some(t => ['🟢', '🔴', '⚪', '🟡'].includes(t.trim()));
    expect(hasIndicator).toBe(true);
  });
});
