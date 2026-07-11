import { expect, test } from 'playwright/test';
import { fastGoto } from './helpers';

test.describe('Sprint 55 text copy registry surfaces', () => {
  test('title and world map expose stable text ids', async ({ page }) => {
    await page.addInitScript(() => localStorage.clear());
    await fastGoto(page);

    await expect(page.locator('[data-title-logo="true"][data-text-id="title.logo"]')).toHaveText('WRIT');
    await expect(page.locator('[data-title-oneliner="true"][data-text-id="title.oneLiner"]')).toBeVisible();
    await expect(page.locator('[data-title-action="new"] [data-text-id="title.action.new.label"]')).toBeVisible();

    await page.locator('[data-title-action="new"]').click();
    await expect(page.locator('[data-world-map-screen="true"][data-world-map-chapter="1"]')).toBeVisible();
    await expect(page.locator('[data-text-id="worldmap.chapter.1.title"]')).toContainText('ГЛАВА 1');
    await expect(page.locator('[data-text-id="worldmap.subtitle"]')).toHaveText('Выбери миссию');
    await expect(page.locator('[data-world-map-action="workshop"][data-text-id="worldmap.action.workshop"]')).toBeVisible();
    await expect(page.locator('[data-world-map-action="sandbox"][data-text-id="worldmap.action.sandbox"]')).toBeVisible();
  });

  test('sandbox shell copy comes from registry-backed controls', async ({ page }) => {
    await page.addInitScript(() => localStorage.clear());
    await fastGoto(page);

    await page.locator('[data-title-action="sandbox"]').click();
    await expect(page.locator('[data-text-id="sandbox.title"]')).toHaveText('СВОБОДНЫЙ БОЙ');
    await expect(page.locator('[data-text-id="sandbox.party.label"]')).toHaveText('МОЙ ОТРЯД');
    await expect(page.locator('[data-text-id="sandbox.enemies.label"]')).toHaveText('ВРАГИ');
    await expect(page.locator('[data-text-id="sandbox.action.back"]')).toHaveText('Назад');
    await expect(page.locator('[data-text-id="sandbox.action.start"]')).toContainText('Запустить');
  });
});
