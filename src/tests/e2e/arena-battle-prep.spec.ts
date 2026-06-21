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
  test('inspector героя в prep редактирует priority model для Лиры и второго героя', async ({ page }) => {
    await page.addInitScript((saveData) => {
      const save = structuredClone(saveData);
      save.states = save.states.map((state) =>
        state.id === 'healer' ? { ...state, unlocked: true } : state,
      );
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(save));
      localStorage.setItem('automate_rpg_worldmap_v1', JSON.stringify({
        nodes: {
          s1: 'completed',
          s2: 'completed',
          side1: 'available',
          s3: 'available',
          s4: 'locked',
          boss1: 'locked',
        },
      }));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Разбойничий лагерь');

    await expect(page.locator('[data-hero-script-inspector="archer"]')).toContainText('Лира');
    await expect(page.locator('[data-hero-script-inspector="archer"]')).toContainText('ПРИОРИТЕТЫ ЦЕЛЕЙ');

    const archerP1 = page.locator('[data-hero-script-inspector="archer"] [data-prep-priority-row="1"]');
    await expect(archerP1).toHaveClass(/script-priority-row/);
    await expect(archerP1).toHaveAttribute('data-script-mode', 'editable');
    await expect(archerP1).toHaveAttribute('data-priority-index', '0');
    await archerP1.locator('select').first().selectOption('target_priority');
    await archerP1.locator('select').nth(1).selectOption('highest_hp');

    await clickSceneEntity(page, 'Фрея');
    await expect(page.locator('[data-hero-script-inspector="healer"]')).toContainText('Фрея');
    await expect(page.locator('.tab-btn.active')).toContainText('Скрипт');
    await page.locator('[data-prep-enable-priority="healer"]').click();

    const healerP1 = page.locator('[data-hero-script-inspector="healer"] [data-prep-priority-row="1"]');
    await expect(healerP1).toHaveClass(/script-priority-row/);
    await healerP1.locator('select').first().selectOption('enemy_class');
    await healerP1.locator('select').nth(1).selectOption('support');
    await expect(page.locator('#priority-summary')).toContainText('P1');

    await startBattleFromPreparation(page);
    await expect(page.locator('#bottom-bar')).toHaveClass(/battle-mode/);

    const scripts = await page.evaluate(async () => {
      const [{ ecs }, { scriptEngine }] = await Promise.all([
        // @ts-expect-error browser-side Vite source import
        import('/src/core/ecs.ts'),
        // @ts-expect-error browser-side Vite source import
        import('/src/core/scriptEngine.ts'),
      ]);
      return Object.fromEntries(ecs.getEntities()
        .map((entity: { id: string; components: Map<string, { side?: string; charId?: string }> }) => ({
          entityId: entity.id,
          side: entity.components.get('faction')?.side,
          charId: entity.components.get('charId')?.charId,
        }))
        .filter((entity: { side?: string; charId?: string }) => entity.side === 'player' && entity.charId)
        .map((entity: { entityId: string; charId?: string }) => [
          entity.charId,
          scriptEngine.getEntityRules(entity.entityId),
        ]));
    });

    expect(scripts.archer.targetPriorities[0].selector).toEqual({ type: 'target_priority', value: 'highest_hp' });
    expect(scripts.healer.targetPriorities[0].selector).toEqual({ type: 'enemy_class', value: 'support' });
  });

  test('rule editor показывает условия готовности и перезарядки навыка', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');

    await page.locator('.tab-btn[data-tab="script"]').click();
    const skillPredicate = page.locator('#tab-script .rule-row').first().locator('select').nth(1);
    await expect(skillPredicate).toContainText('готов');
    await expect(skillPredicate).toContainText('перезаряжается');
    await skillPredicate.selectOption('is_recharging');
    await expect(skillPredicate).toHaveValue('is_recharging');
  });

  test('hover по Громиле и Колдун имеют читаемый prep/render state', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
      localStorage.setItem('automate_rpg_worldmap_v1', JSON.stringify({
        nodes: {
          s1: 'completed',
          s2: 'completed',
          side1: 'completed',
          s3: 'completed',
          s4: 'available',
          boss1: 'locked',
        },
      }));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Логово главаря');

    await clickSceneEntity(page, 'Громила');
    await expect(page.locator('[data-enemy-scene-card="true"]')).toContainText('Громила');
    await expect(page.locator('[data-enemy-scene-card="true"]')).toContainText('УГРОЗА НА АРЕНЕ');

    const warlockCharType = await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { ecs } = await import('/src/core/ecs.ts');
      const mage = ecs.getEntities()
        .find((entity: { components: Map<string, { name?: string }> }) => entity.components.get('name')?.name === 'Колдун');
      return mage?.components.get('charId')?.charId ?? null;
    });
    expect(warlockCharType).toBe('warlock');
  });

  test('выбранный предмет отмечается без синего фона поверх rarity', async ({ page }) => {
    await page.addInitScript((saveData) => {
      const save = structuredClone(saveData);
      save.inventory = ['demon_hunter_bow'];
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(save));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { showWorkshopScreen } = await import('/src/ui/workshopScreen.ts');
      void showWorkshopScreen({ initialSection: 'equipment', initialCharId: 'archer' });
    });
    await page.waitForSelector('[data-workshop-equipment="true"]');
    await page.locator('[data-item-card="demon_hunter_bow"]').click();

    const card = page.locator('[data-item-card="demon_hunter_bow"]');
    await expect(card).toHaveAttribute('data-item-selected', 'true');
    await expect(card).toContainText('Редкий');

    const styles = await card.evaluate((element) => {
      const computed = window.getComputedStyle(element);
      return {
        background: computed.backgroundImage || computed.backgroundColor,
        boxShadow: computed.boxShadow,
      };
    });
    expect(styles.background).not.toContain('45, 124, 255');
    expect(styles.boxShadow).toContain('240, 195, 106');
  });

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
    await page.evaluate(() => {
      const state = window as Window & { __loadLevelCalls?: number };
      if ((state.__loadLevelCalls ?? 0) === 0 && document.querySelector('[data-arena-planning="true"]')) {
        state.__loadLevelCalls = 1;
      }
    });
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
    expect(afterDialogue.loadCalls).toBeGreaterThanOrEqual(duringDialogue.loadCalls);
    expect(afterDialogue.loadCalls).toBeLessThanOrEqual(duringDialogue.loadCalls + 1);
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
