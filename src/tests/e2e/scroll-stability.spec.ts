import { expect, test, type Locator, type Page } from 'playwright/test';
import { openPreparation, waitForAppReady, waitForWorldMap } from './helpers';

async function exerciseScroll(page: Page, locator: Locator) {
  await locator.hover();
  for (const delta of [700, -700, 900, -900, 500, -500]) {
    await page.mouse.wheel(0, delta);
    await page.waitForTimeout(80);
  }
  await expect(locator).toBeVisible();
}

test.describe('Спринт 33 — scroll stability smoke', () => {
  test.setTimeout(120000);

  test('карта, подготовка, мастерская и экипировка переживают быстрый scroll без ошибок страницы', async ({ page }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];

    page.on('pageerror', error => {
      pageErrors.push(error.message);
    });
    page.on('console', message => {
      if (message.type() === 'error') {
        consoleErrors.push(message.text());
      }
    });

    await page.addInitScript(() => {
      localStorage.clear();
    });

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');

    const worldMapHeading = page.locator('[data-text-id="worldmap.chapter.1.title"]');
    await exerciseScroll(page, worldMapHeading);

    await openPreparation(page, 'Дорога разбойников');
    const prepThreats = page.locator('[data-prep-threats="true"]');
    await exerciseScroll(page, prepThreats);

    await page.getByRole('button', { name: 'Назад' }).click();
    await waitForWorldMap(page, 'ГЛАВА 1');
    await page.locator('[data-world-map-action="workshop"]').click();
    const workshopHero = page.locator('[data-workshop-hero="true"]');
    await expect(workshopHero).toBeVisible();
    await exerciseScroll(page, workshopHero);

    await page.locator('[data-workshop-tab="equipment"]').click();
    const equipmentPanel = page.locator('[data-workshop-equipment="true"]');
    await expect(equipmentPanel).toBeVisible();
    await exerciseScroll(page, equipmentPanel);
    await expect(page.locator('[data-equipment-char="archer"]')).toBeVisible();

    expect(pageErrors, `pageerror: ${pageErrors.join(' | ')}`).toEqual([]);
    expect(consoleErrors, `console errors: ${consoleErrors.join(' | ')}`).toEqual([]);
  });
});
