import { expect, test } from 'playwright/test';
import {
  openPreparation,
  startBattleFromPreparation,
  waitForAppReady,
  waitForWorldMap,
} from './helpers';

test.describe('Спринт 30 — аналитика и фидбек-канал', () => {
  test('кнопка фидбека доступна на карте, подготовке и в бою', async ({ page }) => {
    await waitForAppReady(page);

    await expect(page.locator('[data-feedback-button="true"]')).toBeVisible();
    await waitForWorldMap(page);
    await expect(page.locator('[data-feedback-button="true"]')).toBeVisible();

    await openPreparation(page, 'Дорога');
    await expect(page.locator('[data-feedback-button="true"]')).toBeVisible();

    await startBattleFromPreparation(page, { autoMode: true });
    await expect(page.locator('[data-feedback-button="true"]')).toBeVisible();
  });

  test('отправка фидбека прикладывает screen, levelId, version и anonId', async ({ page }) => {
    let requestBody: Record<string, unknown> | null = null;

    await page.route('**/feedback', async (route) => {
      requestBody = JSON.parse(route.request().postData() ?? '{}') as Record<string, unknown>;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: '{"ok":true}',
      });
    });

    await waitForAppReady(page);
    await openPreparation(page, 'Дорога');

    await page.locator('[data-feedback-button="true"]').click();
    await page.locator('[data-feedback-category="true"]').selectOption('bug');
    await page.locator('[data-feedback-text="true"]').fill('Не понял, зачем тут отдельный экран подготовки.');
    await page.locator('[data-feedback-submit="true"]').click();

    await expect(page.locator('[data-feedback-status="true"]')).toContainText('Спасибо');
    await expect.poll(() => requestBody).not.toBeNull();
    expect(requestBody).toMatchObject({
      category: 'bug',
      levelId: 1,
      screen: 'preparation',
      version: '1.0.0',
      message: 'Не понял, зачем тут отдельный экран подготовки.',
    });
    expect(typeof requestBody?.['anonId']).toBe('string');
  });

  test('пустой фидбек не отправляется', async ({ page }) => {
    let requestCount = 0;

    await page.route('**/feedback', async (route) => {
      requestCount += 1;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: '{"ok":true}',
      });
    });

    await waitForAppReady(page);
    await waitForWorldMap(page);

    await page.locator('[data-feedback-button="true"]').click();
    await page.locator('[data-feedback-text="true"]').fill('   ');
    await page.locator('[data-feedback-submit="true"]').click();

    await expect(page.locator('[data-feedback-status="true"]')).toContainText('Пустое сообщение');
    expect(requestCount).toBe(0);
  });
});
