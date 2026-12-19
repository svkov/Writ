import { expect, test } from 'playwright/test';
import { dismissDialogs, forceVictory, loadBattleDirect } from './helpers';

test.describe('Спринт 22 — Реиграбельность', () => {
  test('после обычного боя result overlay открывает replay screen', async ({ page }) => {
    await loadBattleDirect(page);
    await forceVictory(page);
    await dismissDialogs(page);

    await expect(page.locator('#result-overlay')).toBeVisible();
    await expect(page.locator('#result-replay-btn')).toBeVisible();
    await page.locator('#result-replay-btn').click();

    await expect(page.getByRole('button', { name: 'Закрыть' })).toBeVisible();
    await expect(page.locator('input[type="range"]')).toBeVisible();
    await page.locator('button').filter({ hasText: '2x' }).last().click();
    await page.getByRole('button', { name: 'Закрыть' }).click();

    await expect(page.locator('#result-overlay')).toBeVisible();
  });
});
