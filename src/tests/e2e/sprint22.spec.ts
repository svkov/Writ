import { expect, Page, test } from 'playwright/test';
import { dismissDialogs, navigateToBattle } from './helpers';

async function bootstrap(page: Page) {
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => (window as Window & { __AUTO_RPG_READY__?: boolean }).__AUTO_RPG_READY__ === true);
}

async function showEndlessMap(page: Page) {
  await bootstrap(page);
  await page.evaluate(async () => {
    const [{ roster }, { worldMap }, { showWorldMap }] = await Promise.all([
      // @ts-expect-error browser-side Vite source import
      import('/src/core/roster.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/core/worldMap.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/ui/worldMapScreen.ts'),
    ]);

    localStorage.clear();
    roster.reset();
    worldMap.reset();
    worldMap.markCompleted('boss1');
    worldMap.markCompleted('s5');
    worldMap.markCompleted('s6');
    worldMap.markCompleted('s7');
    worldMap.markCompleted('s8');

    const overlay = Array.from(document.body.children).find((element) =>
      element.textContent?.includes('ГЛАВА') &&
      window.getComputedStyle(element).position === 'fixed',
    );
    overlay?.remove();

    void showWorldMap();
  });
}

async function closeBattleStats(page: Page) {
  await page.waitForSelector('#battle-stats-overlay', { state: 'visible', timeout: 20000 });
  await page.evaluate(() => {
    (document.getElementById('bstats-btn') as HTMLButtonElement | null)?.click();
  });
}

test.describe('Спринт 22 — Реиграбельность', () => {
  test('после обычного боя result overlay открывает replay screen', async ({ page }) => {
    await navigateToBattle(page, { autoMode: true, nodeName: 'Дорога' });
    await page.waitForTimeout(1200);
    await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { battleSystem } = await import('/src/core/battleSystem.ts');
      void battleSystem.onVictory?.();
    });
    await dismissDialogs(page);
    await closeBattleStats(page);

    await expect(page.locator('#result-overlay')).toBeVisible();
    await expect(page.locator('#result-replay-btn')).toBeVisible();
    await page.locator('#result-replay-btn').click();

    await expect(page.getByRole('button', { name: 'Закрыть' })).toBeVisible();
    await expect(page.locator('input[type="range"]')).toBeVisible();
    await page.locator('button').filter({ hasText: '2x' }).last().click();
    await page.getByRole('button', { name: 'Закрыть' }).click();

    await expect(page.locator('#result-overlay')).toBeVisible();
  });

  test('Натиск открывается после финала, показывает HUD и не мутирует прогрессию при поражении', async ({ page }) => {
    await showEndlessMap(page);

    await expect(page.locator('text=Натиск')).toBeVisible();

    await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { levelManager } = await import('/src/core/levelManager.ts');
      levelManager.loadEndlessRun(['archer'], 'Натиск', 'endless1');
    });

    await page.waitForFunction(
      () => document.getElementById('bottom-bar')?.classList.contains('battle-mode'),
      { timeout: 12000 },
    );
    await expect(page.locator('#endless-hud')).toBeVisible();
    await expect(page.locator('#endless-hud')).toContainText('НАТИСК');

    await page.waitForTimeout(1200);
    await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { battleSystem } = await import('/src/core/battleSystem.ts');
      void battleSystem.onDefeat?.();
    });

    await closeBattleStats(page);
    await expect(page.locator('text=НАТИСК ЗАВЕРШЁН')).toBeVisible();
    await expect(page.locator('text=Серия Натиска не даёт XP, эссенцию и трофеи.')).toBeVisible();
    await expect(page.locator('button').filter({ hasText: 'Повтор боя' }).last()).toBeVisible();

    const progress = await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { roster } = await import('/src/core/roster.ts');
      return {
        essence: roster.getEssence(),
        archerXp: roster.getState('archer')?.xp ?? null,
        items: roster.getOwnedItemIds(),
      };
    });
    expect(progress).toEqual({ essence: 0, archerXp: 0, items: [] });
  });
});
