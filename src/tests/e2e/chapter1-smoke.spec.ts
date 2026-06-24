import { expect, Page, test } from 'playwright/test';
import {
  closeResultOverlay,
  forceVictory,
  openPreparation,
  startBattleFromPreparation,
  unlockedProfileSave,
  waitForAppReady,
  waitForWorldMap,
} from './helpers';

async function clickSceneEntity(page: Page, entityName: string) {
  const point = await page.evaluate(async (name: string) => {
    // @ts-expect-error browser-side Vite source import
    const { ecs } = await import('/src/core/ecs.ts');
    const entity = ecs.getEntities().find((candidate: { components: Map<string, { name?: string }> }) =>
      candidate.components.get('name')?.name === name,
    );
    const transform = entity?.components.get('transform');
    const canvas = document.querySelector('canvas');
    if (!transform || !(canvas instanceof HTMLCanvasElement)) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: (transform.x + transform.width / 2) * (rect.width / window.innerWidth),
      y: (transform.y + transform.height / 2) * (rect.height / window.innerHeight),
    };
  }, entityName);
  if (!point) throw new Error(`Не найдена сущность на сцене: ${entityName}`);
  await page.locator('canvas').click({ position: point });
}

test.describe('Спринт 26 — smoke Chapter 1', () => {
  test.setTimeout(180000);

  test('новый профиль проходит кор-состояния Главы 1 от L1 до выхода в Главу 2', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.clear();
      // Пометить firstAutoWinShown заранее: smoke-тест проверяет прогрессию Гл.1,
      // а не celebration-момент; без этого первая авто-победа после L4 блокирует overlay.
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify({
        states: [], inventory: [], essence: 0,
        automationUnlocked: false, firstAutoWinShown: true,
      }));
    });
    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');

    await openPreparation(page, 'Дорога разбойников');
    await expect(page.locator('[data-automation-locked="true"]')).toHaveCount(0);
    await startBattleFromPreparation(page);
    await expect(page.locator('#battle-script-panel')).toContainText('Сначала честный ручной бой одним героем');
    await forceVictory(page);
    await expect(page.locator('#result-title')).toContainText('ПОБЕДА');
    await closeResultOverlay(page, 'ГЛАВА 1');

    await openPreparation(page, 'Лагерь с лекарем');
    await expect(page.locator('[data-automation-locked="true"]')).toHaveCount(0);
    // Sprint 42 D: compact threats убран — карточка врага через canvas-hover.
    await clickSceneEntity(page, 'Лекарь');
    await expect(page.locator('[data-enemy-scene-card="true"]')).toContainText('Лечит');
    await expect(page.locator('[data-enemy-scene-card="true"]')).toContainText('Сначала выбери его целью');
    await startBattleFromPreparation(page);
    await forceVictory(page);
    await expect(page.locator('#result-detail')).toContainText('P1: Лекарь');
    await closeResultOverlay(page, 'ГЛАВА 1');

    await openPreparation(page, 'Логово громил');
    await expect(page.locator('[data-automation-locked="true"]')).toHaveCount(0);
    await clickSceneEntity(page, 'Лекарь');
    await expect(page.locator('[data-enemy-scene-card="true"]')).toContainText('Лечит');
    await startBattleFromPreparation(page);
    await forceVictory(page);
    await closeResultOverlay(page, 'ГЛАВА 1');

    await openPreparation(page, 'Два лекаря');
    await expect(page.locator('[data-automation-locked="true"]')).toHaveCount(0);
    await startBattleFromPreparation(page);
    await expect(page.locator('#battle-script-panel')).toContainText('Последний ручной бой перед автоматизацией');
    await forceVictory(page);
    await expect(page.locator('#result-detail')).toContainText('Автоматизация открыта');
    await closeResultOverlay(page, 'ГЛАВА 1');

    await openPreparation(page, 'Страж у ворот');
    await expect(page.locator('[data-automation-locked="true"]')).toHaveCount(0);
    await clickSceneEntity(page, 'Страж');
    await expect(page.locator('[data-enemy-scene-card="true"]')).toContainText('Мешает');
    await startBattleFromPreparation(page, { autoMode: true });
    await forceVictory(page);
    await closeResultOverlay(page, 'ГЛАВА 1');

    await openPreparation(page, 'Командир крепости');
    await expect(page.locator('[data-automation-locked="true"]')).toHaveCount(0);
    await page.locator('.tab-btn[data-tab="script"]').click();
    await expect(page.locator('#priority-summary')).toContainText('P1');
    await startBattleFromPreparation(page, { autoMode: true });
    const autoModeRunning = await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { scriptEngine } = await import('/src/core/scriptEngine.ts');
      return scriptEngine.isRunning();
    });
    expect(autoModeRunning).toBe(true);
    await forceVictory(page);
    await closeResultOverlay(page, 'ГЛАВА 2');

    await expect(page.locator('text=ГЛАВА 2')).toBeVisible();
  });

  test('старый профиль с открытой автоматизацией не получает onboarding первого правила заново', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
      localStorage.setItem('automate_rpg_worldmap_v1', JSON.stringify({
        nodes: {
          s1: 'completed',
          s2: 'completed',
          side1: 'available',
          s3: 'available',
        },
      }));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Логово громил');

    await expect(page.locator('[data-skill-automation-lesson="true"]')).toHaveCount(0);
    await page.locator('.tab-btn[data-tab="script"]').click();
    await expect(page.locator('#priority-summary')).toContainText('P1');
  });
});
