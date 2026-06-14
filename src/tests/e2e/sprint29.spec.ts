import { expect, Page, test } from 'playwright/test';

async function waitForApp(page: Page) {
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => (window as Window & { __AUTO_RPG_READY__?: boolean }).__AUTO_RPG_READY__ === true);
}

async function openWorkshopShowcase(page: Page) {
  await waitForApp(page);
  await page.evaluate(async () => {
    const [{ roster }, { showWorkshopScreen }] = await Promise.all([
      // @ts-expect-error browser-side Vite source import
      import('/src/core/roster.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/ui/workshopScreen.ts'),
    ]);

    localStorage.clear();
    roster.reset();
    roster.unlock('healer');
    roster.unlock('paladin');
    roster.addEssence(400);
    roster.recruit('zara');
    roster.recruit('kaios');
    roster.recruit('grim');

    document.querySelector('[data-title-screen="true"]')?.remove();
    const worldOverlay = Array.from(document.body.children).find((element) =>
      element.textContent?.includes('ГЛАВА') &&
      window.getComputedStyle(element).position === 'fixed',
    );
    worldOverlay?.remove();

    void showWorkshopScreen({ initialSection: 'characters' });
  });

  await page.waitForSelector('[data-workshop-hero="true"]');
}

test.describe('Спринт 29 — титул и лицо героев', () => {
  test('титул показывает имя Writ, one-liner и правильный набор кнопок для нового профиля', async ({ page }) => {
    await page.addInitScript(() => localStorage.clear());
    await waitForApp(page);

    await expect(page.locator('[data-title-screen="true"]')).toBeVisible();
    await expect(page.locator('[data-title-logo="true"]')).toContainText('WRIT');
    await expect(page.locator('[data-title-oneliner="true"]')).toContainText('Пиши своей пати приказы боя');
    await expect(page.locator('[data-title-action="continue"]')).toHaveCount(0);
    await expect(page.locator('[data-title-action="new"]')).toBeVisible();
    await expect(page.locator('[data-title-action="sandbox"]')).toBeVisible();
    await expect.poll(() => page.title()).toBe('Writ');

    await page.evaluate(() => {
      (document.querySelector('[data-title-action="new"]') as HTMLButtonElement | null)?.click();
    });
    await expect(page.locator('[data-title-screen="true"]')).toHaveCount(0);
    await expect(page.locator('text=ГЛАВА 1')).toBeVisible();
  });

  test('сохранённый профиль даёт Continue, а мастерская показывает портреты всех шести героев', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify({
        states: [
          { id: 'archer', level: 1, xp: 50, maxHp: 200, atk: 12, def: 8, cd: 1.2, unlocked: true, skillPoints: 0, unlockedNodes: [], equipment: { weapon: null, armor: null, relic: null } },
          { id: 'healer', level: 1, xp: 0, maxHp: 80, atk: 5, def: 3, cd: 2, unlocked: false, skillPoints: 0, unlockedNodes: [], equipment: { weapon: null, armor: null, relic: null } },
          { id: 'paladin', level: 1, xp: 0, maxHp: 300, atk: 8, def: 20, cd: 1.8, unlocked: false, skillPoints: 0, unlockedNodes: [], equipment: { weapon: null, armor: null, relic: null } },
          { id: 'zara', level: 1, xp: 0, maxHp: 110, atk: 18, def: 4, cd: 1.9, unlocked: false, skillPoints: 0, unlockedNodes: [], equipment: { weapon: null, armor: null, relic: null } },
          { id: 'kaios', level: 1, xp: 0, maxHp: 240, atk: 20, def: 6, cd: 1.4, unlocked: false, skillPoints: 0, unlockedNodes: [], equipment: { weapon: null, armor: null, relic: null } },
          { id: 'grim', level: 1, xp: 0, maxHp: 140, atk: 11, def: 8, cd: 1.8, unlocked: false, skillPoints: 0, unlockedNodes: [], equipment: { weapon: null, armor: null, relic: null } },
        ],
        inventory: [],
        essence: 0,
        automationUnlocked: true,
        firstAutoWinShown: true,
      }));
    });
    await waitForApp(page);

    await expect(page.locator('[data-title-action="continue"]')).toBeVisible();

    await openWorkshopShowcase(page);

    for (const hero of [
      { id: 'archer', name: 'Лира' },
      { id: 'healer', name: 'Фрея' },
      { id: 'paladin', name: 'Эйтан' },
      { id: 'zara', name: 'Зара' },
      { id: 'kaios', name: 'Кайос' },
      { id: 'grim', name: 'Грим' },
    ]) {
      await page.locator(`[data-workshop-roster="${hero.id}"]`).click();
      await expect(page.locator('[data-workshop-hero="true"]')).toContainText(hero.name);
      await expect(page.locator(`[data-hero-portrait="${hero.id}"]`)).toBeVisible();
    }
  });
});
