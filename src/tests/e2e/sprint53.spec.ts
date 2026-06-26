import { expect, Page, test } from 'playwright/test';
import {
  openPreparation,
  startBattleFromPreparation,
  unlockedProfileSave,
  waitForAppReady,
  waitForWorldMap,
} from './helpers';

function saveWithSpeedLessonSeen(seen: boolean) {
  return {
    ...unlockedProfileSave,
    speedHotkeysLessonSeen: seen,
  };
}

async function pressPhysical(page: Page, code: string) {
  await page.evaluate((physicalCode) => {
    window.dispatchEvent(new KeyboardEvent('keydown', {
      code: physicalCode,
      key: physicalCode.replace('Key', '').toLowerCase(),
      bubbles: true,
    }));
  }, code);
}

test.describe('Sprint 53 — battle speed hotkeys onboarding', () => {
  test('L3 battle shows speed hotkeys lesson and completes on speed hotkey', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('__noTrack', '1');
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
      localStorage.setItem('automate_rpg_worldmap_v1', JSON.stringify({
        nodes: {
          s1: 'completed',
          s2: 'completed',
          side1: 'available',
          s3: 'available',
        },
      }));
    }, saveWithSpeedLessonSeen(false));

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Логово громил');
    await startBattleFromPreparation(page, { autoMode: true, ensureRules: true });

    const overlay = page.locator('[data-speed-hotkeys-lesson="true"]');
    await expect(overlay).toBeVisible();
    await expect(overlay.locator('[data-speed-lesson-pointer]')).toBeVisible();
    await expect(overlay.locator('[data-speed-lesson-card]')).toContainText('Z — пауза');
    await expect(overlay.locator('[data-speed-lesson-card]')).toContainText('X — медленнее, C — быстрее');

    await expect.poll(async () => page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { uiManager } = await import('/src/ui/uiManager.ts');
      return uiManager.timeScale;
    })).toBe(1);

    await pressPhysical(page, 'KeyC');
    await expect(overlay).toHaveCount(0);
    await expect.poll(async () => page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { roster } = await import('/src/core/roster.ts');
      return roster.hasSeenSpeedHotkeysLesson();
    })).toBe(true);

    await expect.poll(async () => page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { uiManager } = await import('/src/ui/uiManager.ts');
      return uiManager.timeScale;
    })).toBe(2);

    await pressPhysical(page, 'KeyZ');
    await expect.poll(async () => page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { uiManager } = await import('/src/ui/uiManager.ts');
      return uiManager.timeScale;
    })).toBe(0);

    await pressPhysical(page, 'KeyZ');
    await expect.poll(async () => page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { uiManager } = await import('/src/ui/uiManager.ts');
      return uiManager.timeScale;
    })).toBe(2);

    await pressPhysical(page, 'KeyX');
    await expect.poll(async () => page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { uiManager } = await import('/src/ui/uiManager.ts');
      return uiManager.timeScale;
    })).toBe(1);
  });

  test('seen speed hotkeys lesson does not show again on L3', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('__noTrack', '1');
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
      localStorage.setItem('automate_rpg_worldmap_v1', JSON.stringify({
        nodes: {
          s1: 'completed',
          s2: 'completed',
          side1: 'available',
          s3: 'available',
        },
      }));
    }, saveWithSpeedLessonSeen(true));

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Логово громил');
    await startBattleFromPreparation(page, { autoMode: true, ensureRules: true });

    await expect(page.locator('[data-speed-hotkeys-lesson="true"]')).toHaveCount(0);
  });
});
