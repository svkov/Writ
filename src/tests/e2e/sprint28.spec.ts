import { expect, Page, test } from 'playwright/test';

async function waitForApp(page: Page) {
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => (window as Window & { __AUTO_RPG_READY__?: boolean }).__AUTO_RPG_READY__ === true);
}

async function openWorkshop(page: Page, setup: {
  unlockCharIds?: string[];
  initialSection?: 'characters' | 'skills' | 'equipment' | 'recruits';
} = {}) {
  await waitForApp(page);
  await page.evaluate(async ({ unlockCharIds, initialSection }) => {
    const [{ roster }, { showWorkshopScreen }] = await Promise.all([
      // @ts-expect-error browser-side Vite source import
      import('/src/core/roster.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/ui/workshopScreen.ts'),
    ]);

    localStorage.clear();
    roster.reset();
    unlockCharIds?.forEach(charId => roster.unlock(charId));

    const worldOverlay = Array.from(document.body.children).find((element) =>
      element.textContent?.includes('ГЛАВА') &&
      window.getComputedStyle(element).position === 'fixed',
    );
    worldOverlay?.remove();

    void showWorkshopScreen({ initialSection: initialSection ?? 'characters' });
  }, setup);

  await page.waitForSelector('[data-workshop-tab]');
}

test.describe('Спринт 28 — мастерская читабельна и глобальна', () => {
  test('payoff навыка человекочитаемый и без дублей', async ({ page }) => {
    await openWorkshop(page, { initialSection: 'skills' });

    const detailCard = page.locator('[data-skill-node-detail="true"]');
    const initialText = await detailCard.textContent();
    const atkMatches = initialText?.match(/\+2 ATK/g) ?? [];
    expect(atkMatches).toHaveLength(1);

    await page.locator('[data-skill-node="archer_volley_2"]').click();
    await expect(detailCard).toContainText('🪓 Осколки: 120% ATK по врагу с максимальной DEF');
    await expect(detailCard).toContainText('Открывает команду редактора: использовать «Осколки»');
    await expect(detailCard).not.toContainText('action:');
    await expect(detailCard).not.toContainText('shrapnel');

    await page.locator('[data-skill-node="archer_shadow_2"]').click();
    await expect(detailCard).toContainText('Открывает условие редактора: цель помечена');
    await expect(detailCard).not.toContainText('condition:');
    await expect(detailCard).not.toContainText('marked');
  });

  test('Рекруты отделены как глобальный раздел ростера и не сбрасывают героя', async ({ page }) => {
    await openWorkshop(page, {
      unlockCharIds: ['healer'],
      initialSection: 'characters',
    });

    await page.locator('[data-workshop-roster="healer"]').click();
    await expect(page.locator('[data-workshop-hero="true"]')).toContainText('Фрея');
    await expect(page.locator('[data-workshop-tabgroup-label="hero"]')).toContainText('ВЫБРАННЫЙ ГЕРОЙ');
    await expect(page.locator('[data-workshop-tabgroup-label="roster"]')).toContainText('РОСТЕР');

    await page.locator('[data-workshop-tab="recruits"]').click();
    await expect(page.locator('[data-workshop-roster-scope="true"]')).toContainText('весь ростер');
    await expect(page.locator('[data-workshop-roster-scope="true"]')).toContainText('Выбранный слева герой не меняется');

    await page.locator('[data-workshop-tab="characters"]').click();
    await expect(page.locator('[data-workshop-hero="true"]')).toContainText('Фрея');
  });
});
