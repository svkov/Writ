import { expect, test, type Page } from 'playwright/test';
import {
  addStorageInitScript,
  advancePostBattleToSlide,
  closeResultOverlay,
  fastGoto,
  forceVictory,
  openPreparation,
  startBattleFromPreparation,
  waitForAppReady,
  waitForWorldMap,
} from './helpers';

async function selectWorldMapNode(page: Page, nodeName: string) {
  await page.evaluate((name: string) => {
    const nodes = [...document.querySelectorAll<HTMLElement>('[style*="cursor: pointer"]')];
    const node = nodes.find(candidate => candidate.textContent?.includes(name));
    node?.click();
  }, nodeName);
}

async function openWorkshopForFreya(page: Page) {
  await fastGoto(page);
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
    const healer = roster.getState('healer');
    if (healer) healer.skillPoints = 1;

    const worldOverlay = Array.from(document.body.children).find((element) =>
      element.textContent?.includes('ГЛАВА') &&
      window.getComputedStyle(element).position === 'fixed',
    );
    worldOverlay?.remove();

    void showWorkshopScreen({
      initialCharId: 'healer',
      initialSection: 'skills',
    });
  });

  await page.waitForSelector('[data-workshop-hero="true"]');
}

test.describe('Sprint 44 — linear Chapter 1 and honest skill branches', () => {
  test.setTimeout(180000);

  test('новый профиль идёт к Для прохождения главы этот бой не обязателен без захода на Арену', async ({ page }) => {
    await addStorageInitScript(page, {
      roster: {
        states: [],
        inventory: [],
        essence: 0,
        automationUnlocked: false,
        firstAutoWinShown: true,
      },
    });
    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');

    await openPreparation(page, 'Дорога разбойников');
    await startBattleFromPreparation(page);
    await forceVictory(page);
    await advancePostBattleToSlide(page, 'summary');
    await expect(page.locator('[data-postbattle-card="next-step"]')).toContainText('Лагерь с лекарем');
    await expect(page.locator('#result-btn')).toContainText('К следующему бою');
    await closeResultOverlay(page, 'ГЛАВА 1');

    await openPreparation(page, 'Лагерь с лекарем');
    await startBattleFromPreparation(page);
    await forceVictory(page);
    await closeResultOverlay(page, 'ГЛАВА 1');

    await openPreparation(page, 'Логово громил');
    await startBattleFromPreparation(page);
    await forceVictory(page);
    await closeResultOverlay(page, 'ГЛАВА 1');

    await selectWorldMapNode(page, 'Арена');
    await expect(page.locator('[data-worldmap-optional="true"]')).toContainText('Здесь можно набрать опыт');
    await expect(page.locator('[data-worldmap-optional="true"]')).toContainText('Для прохождения главы этот бой не обязателен');

    await openPreparation(page, 'Два лекаря');
    await startBattleFromPreparation(page);
    await forceVictory(page);
    await advancePostBattleToSlide(page, 'summary');
    await expect(page.locator('[data-postbattle-card="next-step"]')).toContainText('Страж у ворот');
    await closeResultOverlay(page, 'ГЛАВА 1');

    await openPreparation(page, 'Страж у ворот');
    await startBattleFromPreparation(page, { autoMode: true });
    await forceVictory(page);
    await advancePostBattleToSlide(page, 'summary');
    await expect(page.locator('[data-postbattle-card="next-step"]')).toContainText('Командир крепости');
    await closeResultOverlay(page, 'ГЛАВА 1');

    await openPreparation(page, 'Командир крепости');
    await expect(page.locator('[data-automation-locked="true"]')).toHaveCount(0);
  });

  test('Фрея может изучить Природу без recommended-подсветки конкретного узла', async ({ page }) => {
    await openWorkshopForFreya(page);

    await expect(page.locator('[data-workshop-hero="true"]')).toContainText('Фрея');
    await expect(page.locator('[data-skill-node-recommended="true"]')).toHaveCount(0);
    await expect(page.locator('[data-skill-node="healer_nature_1"]')).toHaveAttribute('data-skill-node-state', 'available');

    await page.locator('[data-skill-node="healer_nature_1"]').click();
    await expect(page.locator('[data-skill-node-detail="true"]')).toContainText('Групповой настрой');
    await expect(page.locator('[data-skill-node-detail="true"] button')).toBeEnabled();
    await page.locator('[data-skill-node-detail="true"] button').click();

    await expect(page.locator('[data-skill-node="healer_nature_1"]')).toHaveAttribute('data-skill-node-state', 'unlocked');
    await expect(page.locator('[data-skill-node="healer_light_1"]')).not.toHaveAttribute('data-skill-node-state', 'unlocked');
  });
});
