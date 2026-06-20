import { expect, Page, test } from 'playwright/test';
import {
  dismissDialogs,
  navigateToBattle,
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

  if (!point) {
    throw new Error(`Не найдена сущность на сцене: ${entityName}`);
  }

  await page.locator('canvas').click({ position: point });
}

test.describe('arena battle prep', () => {
  test('новый профиль попадает на арену в planning state и бой не стартует до кнопки', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify({
        states: [],
        inventory: [],
        essence: 0,
        automationUnlocked: false,
        firstAutoWinShown: false,
      }));
    });

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');

    await expect(page.locator('[data-arena-planning="true"]')).toBeVisible();
    await expect(page.locator('[data-prep-threats="true"]')).toContainText('Громила');

    const previewState = await page.evaluate(async () => {
      const [{ ecs }, { uiManager }, { scriptEngine }] = await Promise.all([
        // @ts-expect-error browser-side Vite source import
        import('/src/core/ecs.ts'),
        // @ts-expect-error browser-side Vite source import
        import('/src/ui/uiManager.ts'),
        // @ts-expect-error browser-side Vite source import
        import('/src/core/scriptEngine.ts'),
      ]);
      const enemyNames = ecs.getEntities()
        .map((entity: { components: Map<string, { side?: string; name?: string }> }) => ({
          side: entity.components.get('faction')?.side ?? '',
          name: entity.components.get('name')?.name ?? '',
        }))
        .filter((entity: { side: string }) => entity.side === 'enemy')
        .map((entity: { name: string }) => entity.name);

      return {
        timeScale: uiManager.timeScale,
        battleMode: document.getElementById('bottom-bar')?.classList.contains('battle-mode') ?? false,
        scriptRunning: scriptEngine.isRunning(),
        enemyNames,
      };
    });

    expect(previewState.timeScale).toBe(0);
    expect(previewState.battleMode).toBe(false);
    expect(previewState.scriptRunning).toBe(false);
    expect(previewState.enemyNames).toContain('Громила');

    await expect.poll(async () => page.evaluate(() => {
      const debug = (window as Window & {
        __AUTO_RPG_DEBUG__?: { getRenderSystem: () => unknown };
      }).__AUTO_RPG_DEBUG__;
      const renderSystem = debug?.getRenderSystem() as { entityRenderers?: Map<string, unknown> } | undefined;
      return renderSystem?.entityRenderers?.size ?? 0;
    })).toBeGreaterThanOrEqual(2);

    await clickSceneEntity(page, 'Лира');
    await expect(page.locator('#battle-script-panel')).toContainText('Первые два боя проходят вручную');

    await startBattleFromPreparation(page);
    await expect(page.locator('#bottom-bar')).toHaveClass(/battle-mode/);
  });

  test('L2 показывает Лекаря до старта и карточка сцены объясняет его угрозу', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify({
        ...saveData,
        automationUnlocked: false,
      }));
      localStorage.setItem('automate_rpg_worldmap_v1', JSON.stringify({
        nodes: {
          s1: 'completed',
          s2: 'available',
          side1: 'available',
          s3: 'locked',
          s4: 'locked',
          boss1: 'locked',
        },
      }));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Лагерь с лекарем');

    await expect(page.locator('[data-enemy-ai-card="Лекарь"]')).toContainText('Лечит');
    await clickSceneEntity(page, 'Лекарь');
    await expect(page.locator('[data-enemy-scene-card="true"]')).toContainText('Лечит');
    await expect(page.locator('[data-enemy-scene-card="true"]')).toContainText('Возвращает здоровье союзникам');
    await expect(page.locator('[data-enemy-scene-card="true"]')).toContainText('Способности');
  });

  test('navigateToBattle проходит через новый flow без старого экрана подготовки', async ({ page }) => {
    await navigateToBattle(page, {
      autoMode: true,
      nodeName: 'Дорога разбойников',
      saveData: unlockedProfileSave,
    });

    await expect(page.locator('[data-arena-planning="true"]')).toHaveCount(0);
    await expect(page.locator('#bottom-bar')).toHaveClass(/battle-mode/);

    const state = await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { scriptEngine } = await import('/src/core/scriptEngine.ts');
      return {
        running: scriptEngine.isRunning(),
        screenTitle: document.getElementById('level-display')?.textContent ?? '',
      };
    });

    expect(state.running).toBe(true);
    expect(state.screenTitle).toContain('Дорога разбойников');
  });

  test('клик В бой держит preview на паузе до закрытия диалога и не перезагружает бой дважды', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');

    await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { levelManager } = await import('/src/core/levelManager.ts');
      const originalLoadLevel = levelManager.loadLevel.bind(levelManager);
      (window as Window & { __loadLevelCalls?: number }).__loadLevelCalls = 0;
      levelManager.loadLevel = (...args: Parameters<typeof levelManager.loadLevel>) => {
        (window as Window & { __loadLevelCalls?: number }).__loadLevelCalls =
          ((window as Window & { __loadLevelCalls?: number }).__loadLevelCalls ?? 0) + 1;
        return originalLoadLevel(...args);
      };
    });

    await openPreparation(page, 'Дорога разбойников');
    await expect.poll(async () => page.evaluate(() => (window as Window & { __loadLevelCalls?: number }).__loadLevelCalls ?? 0)).toBe(1);

    await page.locator('[data-start-battle="true"]').click();
    await page.waitForFunction(() => {
      const overlay = document.getElementById('dialogue-overlay');
      return !!overlay && window.getComputedStyle(overlay).display !== 'none';
    });
    await page.waitForTimeout(1000);

    const duringDialogue = await page.evaluate(async () => {
      const [{ uiManager }, { scriptEngine }] = await Promise.all([
        // @ts-expect-error browser-side Vite source import
        import('/src/ui/uiManager.ts'),
        // @ts-expect-error browser-side Vite source import
        import('/src/core/scriptEngine.ts'),
      ]);
      return {
        loadCalls: (window as Window & { __loadLevelCalls?: number }).__loadLevelCalls ?? 0,
        timeScale: uiManager.timeScale,
        battleMode: document.getElementById('bottom-bar')?.classList.contains('battle-mode') ?? false,
        scriptRunning: scriptEngine.isRunning(),
        resultVisible: window.getComputedStyle(document.getElementById('result-overlay')!).display !== 'none',
      };
    });

    expect(duringDialogue).toEqual({
      loadCalls: 1,
      timeScale: 0,
      battleMode: false,
      scriptRunning: false,
      resultVisible: false,
    });

    await dismissDialogs(page);
    await page.waitForFunction(
      () => document.getElementById('bottom-bar')?.classList.contains('battle-mode'),
      { timeout: 12000 },
    );

    const afterDialogue = await page.evaluate(() => ({
      loadCalls: (window as Window & { __loadLevelCalls?: number }).__loadLevelCalls ?? 0,
      resultVisible: window.getComputedStyle(document.getElementById('result-overlay')!).display !== 'none',
    }));
    expect(afterDialogue.loadCalls).toBe(2);
    expect(afterDialogue.resultVisible).toBe(false);
  });

  test('выбор союзника на arena prep переводит фокус в редактирование скрипта', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');

    await page.locator('[data-arena-prep-char="archer"]').click();

    await expect(page.locator('.tab-btn.active')).toContainText('Скрипт');
    await expect(page.locator('#battle-script-panel')).toBeVisible();
    await expect(page.locator('#battle-script-panel-title')).toContainText('СКРИПТ');
  });
});
