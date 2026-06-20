import { expect, test } from 'playwright/test';
import {
  closeResultOverlay,
  forceVictory,
  openPreparation,
  startBattleFromPreparation,
  unlockedProfileSave,
  waitForAppReady,
  waitForWorldMap,
} from './helpers';

test.describe('Спринт 26 — smoke Chapter 1', () => {
  test.setTimeout(180000);

  test('новый профиль проходит кор-состояния Главы 1 от L1 до выхода в Главу 2', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.clear();
      // Пометить firstAutoWinShown заранее: smoke-тест проверяет прогрессию Гл.1,
      // а не celebration-момент; без этого первая авто-победа на L3 блокирует overlay.
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify({
        states: [], inventory: [], essence: 0,
        automationUnlocked: false, firstAutoWinShown: true,
      }));
    });
    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');

    await openPreparation(page, 'Дорога разбойников');
    await expect(page.locator('[data-automation-locked="true"]')).toContainText('Первые два боя проходят вручную');
    await startBattleFromPreparation(page);
    await forceVictory(page);
    await expect(page.locator('#result-title')).toContainText('ПОБЕДА');
    await closeResultOverlay(page, 'ГЛАВА 1');

    await openPreparation(page, 'Лагерь с лекарем');
    await expect(page.locator('[data-automation-locked="true"]')).toContainText('Tab или кликни по Лекарю');
    await expect(page.locator('[data-enemy-ai-card="Лекарь"]')).toContainText('Лечит');
    await expect(page.locator('[data-enemy-ai-card="Лекарь"]')).toContainText('Сначала выбери его целью');
    await startBattleFromPreparation(page);
    await forceVictory(page);
    await expect(page.locator('#result-detail')).toContainText('P1: Лекарь');
    await page.getByRole('button', { name: 'Рост' }).click();
    await expect(page.locator('#result-detail')).toContainText('Автоматизация открыта');
    await closeResultOverlay(page, 'ГЛАВА 1');

    await openPreparation(page, 'Логово громил');
    await expect(page.locator('[data-automation-locked="true"]')).toHaveCount(0);
    await expect(page.locator('[data-editor-onboarding="true"]')).toContainText('Приоритет атаки отвечает на вопрос: кого бьём первым');
    await expect(page.locator('[data-priority-row="1"]')).toContainText('P1');
    await expect(page.locator('[data-priority-row="1"]')).toContainText('Лекарь');
    await expect(page.locator('[data-priority-row="2"]')).toContainText('любой враг');
    await expect(page.locator('[data-enemy-ai-card="Страж"]')).toContainText('Мешает');
    await startBattleFromPreparation(page, { autoMode: true });
    const autoModeRunning = await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { scriptEngine } = await import('/src/core/scriptEngine.ts');
      return scriptEngine.isRunning();
    });
    expect(autoModeRunning).toBe(true);
    await forceVictory(page);
    await closeResultOverlay(page, 'ГЛАВА 1');

    await openPreparation(page, 'Крепость');
    await startBattleFromPreparation(page, { autoMode: true });
    await forceVictory(page);
    await closeResultOverlay(page, 'ГЛАВА 1');

    await openPreparation(page, 'Командир крепости');
    await startBattleFromPreparation(page, { autoMode: true });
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

    await expect(page.locator('[data-editor-onboarding="true"]')).toHaveCount(0);
  });
});
