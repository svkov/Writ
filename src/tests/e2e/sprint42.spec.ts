import { expect, test } from 'playwright/test';
import {
  unlockedProfileSave,
  waitForAppReady,
  waitForWorldMap,
} from './helpers';
import { openPreparation } from './helpers';

test.describe('Sprint 42 — arena-prep fixes v4', () => {
  test('B: клик по .speed-btn в planning persist-ит скорость, но НЕ снимает паузу (timeScale остаётся 0)', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');

    await expect(page.locator('#battle-script-panel')).toHaveClass(/planning-mode/);

    const before = await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { uiManager } = await import('/src/ui/uiManager.ts');
      // @ts-expect-error browser-side Vite source import
      const { playerSettings } = await import('/src/core/playerSettings.ts');
      return {
        timeScale: uiManager.timeScale,
        persisted: playerSettings.getBattleSpeed(),
      };
    });
    expect(before.timeScale).toBe(0);

    // Кликаем 2x в planning-режиме.
    await page.locator('.speed-btn[data-speed="2"]').click();

    const after = await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { uiManager } = await import('/src/ui/uiManager.ts');
      // @ts-expect-error browser-side Vite source import
      const { playerSettings } = await import('/src/core/playerSettings.ts');
      return {
        timeScale: uiManager.timeScale,
        persisted: playerSettings.getBattleSpeed(),
        activeBtn: document.querySelector('.speed-btn.active')?.getAttribute('data-speed'),
      };
    });

    // timeScale остаётся 0 → game loop не тикает. Persist-нуто 2 (для следующего боя).
    expect(after.timeScale).toBe(0);
    expect(after.persisted).toBe(2);
    expect(after.activeBtn).toBe('2');

    // Бой не стартует: #bottom-bar без battle-mode, planning-mode класс всё еще на правой панели.
    await expect(page.locator('#bottom-bar')).not.toHaveClass(/battle-mode/);
    await expect(page.locator('#battle-script-panel')).toHaveClass(/planning-mode/);
  });
});
