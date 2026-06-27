import { expect, test, type Page } from 'playwright/test';
import { fastGoto } from './helpers';

async function openWorkshop(page: Page, setup: {
  unlockCharIds?: string[];
  essence?: number;
  items?: string[];
  healerSkillPoints?: number;
  initialSection?: 'characters' | 'skills' | 'equipment' | 'recruits';
} = {}) {
  await fastGoto(page);
  await page.evaluate(async ({
    unlockCharIds,
    essence,
    items,
    healerSkillPoints,
    initialSection,
  }: {
    unlockCharIds?: string[];
    essence?: number;
    items?: string[];
    healerSkillPoints?: number;
    initialSection?: 'characters' | 'skills' | 'equipment' | 'recruits';
  }) => {
    const [{ roster }, { showWorkshopScreen }] = await Promise.all([
      // @ts-expect-error browser-side Vite source import
      import('/src/core/roster.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/ui/workshopScreen.ts'),
    ]);

    localStorage.clear();
    roster.reset();
    unlockCharIds?.forEach((charId: string) => roster.unlock(charId));
    if (typeof essence === 'number' && essence > 0) roster.addEssence(essence);
    items?.forEach((itemId: string) => roster.addItem(itemId));
    const healer = roster.getState('healer');
    if (healer && typeof healerSkillPoints === 'number') healer.skillPoints = healerSkillPoints;

    const worldOverlay = Array.from(document.body.children).find((element) =>
      element.textContent?.includes('ГЛАВА') &&
      window.getComputedStyle(element).position === 'fixed',
    );
    worldOverlay?.remove();

    void showWorkshopScreen({ initialSection: initialSection ?? 'characters' });
  }, setup);

  await page.waitForSelector('[data-workshop-hero="true"]');
}

test.describe('Спринт 36 — workshop fast upgrades', () => {
  test('ростер слева даёт нанять рекрута через + Добавить и герой остаётся видимым в разных разделах', async ({ page }) => {
    await openWorkshop(page, {
      unlockCharIds: ['healer'],
      essence: 80,
      initialSection: 'characters',
    });

    await expect(page.locator('[data-workshop-hero="true"]')).toContainText('Лира');
    await page.locator('[data-workshop-tab="recruits"]').click();
    await expect(page.locator('[data-recruit-card="zara"]')).toBeVisible();
    await page.locator('[data-recruit-hire="zara"]').click();

    await expect(page.locator('[data-workshop-roster="zara"]')).toBeVisible();
    await expect(page.locator('[data-workshop-hero="true"]')).toContainText('Зара');
    await page.locator('[data-workshop-tab="skills"]').click();
    await expect(page.locator('[data-workshop-hero="true"]')).toContainText('Зара');
    await page.locator('[data-workshop-tab="equipment"]').click();
    await expect(page.locator('[data-workshop-hero="true"]')).toContainText('Зара');
  });

  test('подсветка ведёт по цепочке умение -> предмет и после апгрейда переходит к следующему действию', async ({ page }) => {
    await openWorkshop(page, {
      unlockCharIds: ['healer'],
      items: ['hunter_bow'],
      healerSkillPoints: 1,
      initialSection: 'characters',
    });

    await expect(page.locator('[data-workshop-actionable-hero="true"]')).toContainText('Фрея');
    await expect(page.locator('[data-workshop-actionable-section="true"]')).toContainText('Умения');
    await expect(page.locator('[data-workshop-actionable-node="true"]')).toBeVisible();
    await page.locator('[data-workshop-actionable-node="true"]').click();

    await expect(page.locator('[data-workshop-actionable-hero="true"]')).toContainText('Лира');
    await expect(page.locator('[data-workshop-actionable-section="true"]')).toContainText('Экипировка');
    await expect(page.locator('[data-workshop-actionable-item="true"]')).toContainText('Охотничий лук');
    await page.locator('[data-workshop-actionable-item="true"]').click();

    await expect(page.locator('[data-workshop-actionable-item="true"]')).toHaveCount(0);
    await expect(page.locator('[data-workshop-quick-path="true"]')).toHaveCount(0);
  });
});
