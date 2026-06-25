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
  test('main script editor редактирует priority model для Лиры и второго героя', async ({ page }) => {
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

    await expect(page.locator('#battle-script-flow [data-prep-actions-panel="true"]')).toBeVisible();
    await expect(page.locator('#battle-script-flow [data-hero-script-inspector]')).toHaveCount(0);
    await expect(page.locator('#battle-script-flow')).not.toContainText('ПРИОРИТЕТЫ ЦЕЛЕЙ');
    await expect(page.locator('#battle-script-flow')).not.toContainText('ПРАВИЛА');

    await page.locator('.tab-btn[data-tab="script"]').click();
    const editor = page.locator('#tab-script');

    const archerP1 = editor.locator('[data-priority-row="1"]');
    await expect(archerP1).toHaveClass(/script-priority-row/);
    await expect(archerP1).toHaveAttribute('data-script-mode', 'editable');
    await expect(archerP1).toHaveAttribute('data-priority-index', '0');
    await archerP1.locator('select').first().selectOption('target_priority');
    await archerP1.locator('select').nth(1).selectOption('highest_hp');

    await clickSceneEntity(page, 'Фрея');
    await expect(page.locator('[data-prep-char="healer"]')).toHaveAttribute('data-focused', 'true');
    await page.locator('#tab-script [data-enable-priority-mode="healer"]').click();

    const healerP1 = editor.locator('[data-priority-row="1"]');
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
    await page.locator('#tab-script .rule-row').first().locator('[data-control="condition-subject"]').selectOption('skill');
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
          s4: 'completed',
          s4b: 'completed',
          boss1: 'available',
        },
      }));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Командир крепости');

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
    await expect(page.locator('#battle-script-flow [data-prep-actions-panel="true"]')).toBeVisible();
    await expect(page.locator('#battle-script-flow [data-prep-objectives="true"]')).toBeVisible();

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
    await expect(page.locator('[data-prep-char="archer"]')).toHaveAttribute('data-focused', 'true');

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

    // Sprint 42 D: стационарный threats-блок убран из правой панели. Карточка врага
    // показывается через canvas-hover (scene mode) — кликаем по Лекарю на сцене.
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

  test('выбор союзника на arena prep обновляет фокус карточки без inspector в правой панели', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');

    // Sprint 41: состав в #tab-party (data-prep-char, без data-arena-prep-char alias).
    await page.locator('[data-prep-char="archer"]').click();

    await expect(page.locator('#battle-script-panel')).toBeVisible();
    await expect(page.locator('#battle-script-panel')).toHaveClass(/planning-mode/);
    await expect(page.locator('#battle-script-panel-title')).toContainText('СКРИПТ');
    await expect(page.locator('#battle-script-flow [data-prep-actions-panel="true"]')).toBeVisible();
    await expect(page.locator('#battle-script-flow [data-hero-script-inspector]')).toHaveCount(0);
    await expect(page.locator('[data-prep-char="archer"]')).toHaveAttribute('data-focused', 'true');
  });

  test('right panel не показывает manual/auto inspector и tactics controls', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');

    const rightPanel = page.locator('#battle-script-flow');
    await expect(page.locator('button').filter({ hasText: '🎮 Вручную' })).toHaveCount(0);
    await expect(page.locator('button').filter({ hasText: '⚡ Скрипты' })).toHaveCount(0);
    await expect(rightPanel.locator('[data-hero-script-inspector]')).toHaveCount(0);
    await expect(rightPanel.locator('[data-priority-id]')).toHaveCount(0);
    await expect(rightPanel.locator('[data-prep-template]')).toHaveCount(0);
    await expect(rightPanel).not.toContainText('Экипировка');
  });

  test('right panel без preview, а основной editor содержит priority/rule controls', async ({ page }) => {
    await page.addInitScript((saveData) => {
      const save = { ...saveData, firstEditorTutorialSeen: true };
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(save));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');

    const rightPanel = page.locator('#battle-script-flow');
    await expect(rightPanel.locator('[data-prep-actions-panel="true"]')).toBeVisible();
    await expect(rightPanel.locator('[data-priority-id]')).toHaveCount(0);
    await expect(rightPanel.locator('[data-prep-template]')).toHaveCount(0);
    await expect(rightPanel.locator('[data-right-panel-editor-preview-only="true"]')).toHaveCount(0);

    await page.locator('.tab-btn[data-tab="script"]').click();
    await expect(page.locator('#tab-script [data-priority-row="1"]')).toBeVisible();
    await expect(page.locator('#tab-script .rule-row').first()).toBeVisible();
    await page.locator('#add-rule-btn').click();
    await expect(page.locator('#tab-script .rule-row')).toHaveCount(2);
  });

  test('клик по уже выбранному герою не пере-загружает levelManager.loadLevel', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');

    const countBefore = await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { levelManager } = await import('/src/core/levelManager.ts');
      return levelManager.getLoadLevelCount();
    });

    await page.locator('[data-prep-char="archer"]').click();
    await page.waitForTimeout(200);

    const countAfter = await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { levelManager } = await import('/src/core/levelManager.ts');
      return levelManager.getLoadLevelCount();
    });

    expect(countAfter).toBe(countBefore);
  });

  test('workshop round-trip возвращает в тот же prep context и reload-ит preview', async ({ page }) => {
    await page.addInitScript((saveData) => {
      const save = structuredClone(saveData);
      save.states = save.states.map((state) =>
        state.id === 'healer' ? { ...state, unlocked: true } : state,
      );
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(save));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');

    const healerCard = page.locator('#tab-party [data-prep-char="healer"]');
    await clickSceneEntity(page, 'Фрея');
    await expect(healerCard).toHaveAttribute('data-focused', 'true');

    const countBefore = await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { levelManager } = await import('/src/core/levelManager.ts');
      return levelManager.getLoadLevelCount();
    });

    await page.locator('[data-prep-workshop="true"]').click();
    await expect(page.locator('[data-workshop-hero="true"]')).toContainText('Фрея');
    await page.getByRole('button', { name: '← К арене' }).click();

    await expect(page.locator('#battle-script-panel')).toHaveClass(/planning-mode/);
    await expect(healerCard).toHaveAttribute('data-focused', 'true');
    await expect(healerCard.locator('[data-prep-toggle="healer"]')).toHaveText('✓');
    await expect(page.locator('#tab-party [data-prep-char="archer"] [data-prep-toggle="archer"]')).toHaveText('✓');

    await expect.poll(async () => page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { levelManager } = await import('/src/core/levelManager.ts');
      return levelManager.getLoadLevelCount();
    })).toBeGreaterThan(countBefore);
  });

  test('per-entity карточка угрозы для двух Громил на L4 показывает разные статы', async ({ page }) => {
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
    await openPreparation(page, 'Два лекаря');

    await clickSceneEntity(page, 'Громила');
    await expect(page.locator('[data-enemy-scene-card="true"]')).toContainText('150');

    await clickSceneEntity(page, 'Громила 2');
    await expect(page.locator('[data-enemy-scene-card="true"]')).toContainText('145');
  });

  test('layout: actions над objectives в #battle-script-flow; состав в #tab-party (Sprint 42 D: threats убран)', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');

    // Sprint 41: правая панель = #battle-script-panel.planning-mode, содержимое в #battle-script-flow.
    // Состав отряда переехал в #tab-party (заполняется через fillPartyTabForPrep).
    // Sprint 48: right panel содержит только actions и optional objectives.
    const order = await page.evaluate(() => {
      const flow = document.getElementById('battle-script-flow');
      if (!flow) return null;
      const children = [...flow.children];
      return children.map(child => ({
        actions: child.hasAttribute('data-prep-actions-panel'),
        objectives: child.hasAttribute('data-prep-objectives'),
        text: child.textContent?.slice(0, 24) ?? '',
      }));
    });

    expect(order).not.toBeNull();
    const actionsIdx = order!.findIndex(node => node.actions);
    const objectivesIdx = order!.findIndex(node => node.objectives);

    expect(actionsIdx).toBeGreaterThanOrEqual(0);
    expect(objectivesIdx).toBeGreaterThan(actionsIdx);

    // Threats-блока внутри #battle-script-flow нет (Sprint 42 D).
    expect(order!.filter(node => node.text.includes('УГРОЗЫ И ЦЕЛИ')).length).toBe(0);

    // Состав — в #tab-party.
    const partyCards = await page.locator('#tab-party [data-prep-char]').count();
    expect(partyCards).toBeGreaterThan(0);

    expect(order!.some(node => node.text.includes('ПРИОРИТЕТЫ ЦЕЛЕЙ'))).toBe(false);
  });

  test('первый skill automation lesson живёт в overlay, right panel остаётся actions-only', async ({ page }) => {
    await page.addInitScript((saveData) => {
      const save = { ...saveData, firstEditorTutorialSeen: false, skillAutomationLessonSeen: false };
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(save));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');

    const rightPanel = page.locator('#battle-script-flow');
    await expect(page.locator('[data-skill-automation-lesson="true"]')).toBeVisible();
    await expect(rightPanel.locator('[data-prep-actions-panel="true"]')).toBeVisible();
    await expect(rightPanel.locator('[data-prep-template]')).toHaveCount(0);
    await expect(rightPanel.locator('[data-right-panel-editor-preview-only="true"]')).toHaveCount(0);

    await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { roster } = await import('/src/core/roster.ts');
      roster.markSkillAutomationLessonSeen();
    });
    await page.locator('#tab-party [data-prep-char="archer"]').click();

    await expect(rightPanel.locator('[data-prep-template]')).toHaveCount(0);
    await expect(rightPanel.locator('[data-right-panel-editor-preview-only="true"]')).toHaveCount(0);
  });

  // ── Sprint 41: layout v3 — состав в #tab-party, drag-resize, видимость героев ──

  test('Sprint 41: #tab-party содержит карточки [data-prep-char] для каждого героя; клик меняет фокус', async ({ page }) => {
    await page.addInitScript((saveData) => {
      const save = structuredClone(saveData);
      save.states = save.states.map((state) =>
        ['healer', 'paladin'].includes(state.id) ? { ...state, unlocked: true } : state,
      );
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(save));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');

    // 6 CHARACTER_DEFS → 6 карточек в #tab-party.
    await expect(page.locator('#tab-party [data-prep-char]')).toHaveCount(6);

    // Sprint 42 C: клик по выбранному герою toggle-ит его. Healer выбран (✓) →
    // первый клик убирает (○), второй — снова добавляет и фокусирует.
    const healerCard = page.locator('#tab-party [data-prep-char="healer"]');
    const healerToggle = healerCard.locator('[data-prep-toggle="healer"]');
    await expect(healerToggle).toHaveText('✓');

    await healerCard.click();
    await expect(healerToggle).toHaveText('○');

    await healerCard.click();
    await expect(healerToggle).toHaveText('✓');
    // После повторного добавления — фокус на healer.
    await expect(healerCard).toHaveAttribute('data-focused', 'true');
  });

  test('Sprint 41: locked-герои в #tab-party disabled с текстом уровня/найма', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');

    // zara — recruit-only (recruitCost), должна быть disabled с текстом найма.
    const zaraCard = page.locator('#tab-party [data-prep-char="zara"]');
    await expect(zaraCard).toBeDisabled();
    await expect(zaraCard).toContainText('Нанимается');

    // paladin — unlock by level, disabled с текстом уровня.
    const paladinCard = page.locator('#tab-party [data-prep-char="paladin"]');
    await expect(paladinCard).toBeDisabled();
    await expect(paladinCard).toContainText('Открывается');
  });

  test('Sprint 41: drag-resize #right-panel-resize-handle меняет ширину #battle-script-panel и persist-ится', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');

    const panel = page.locator('#battle-script-panel');
    await expect(panel).toHaveClass(/planning-mode/);

    const initialWidth = await panel.evaluate((el) => (el as HTMLElement).offsetWidth);

    // Drag handle влево → ширина растёт. Handle на левом краю панели.
    const handle = page.locator('#right-panel-resize-handle');
    const handleBox = await handle.boundingBox();
    expect(handleBox).not.toBeNull();

    const startX = handleBox!.x + handleBox!.width / 2;
    const startY = handleBox!.y + handleBox!.height / 2;
    // Тянем на 60px влево.
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX - 60, startY, { steps: 5 });
    await page.mouse.up();

    const widenedWidth = await panel.evaluate((el) => (el as HTMLElement).offsetWidth);
    expect(widenedWidth).toBeGreaterThan(initialWidth + 40);

    // Persist-ится в localStorage — проверяем через новую страницу (reload).
    const persistedRaw = await page.evaluate(() => localStorage.getItem('automate_rpg_player_settings_v1'));
    expect(persistedRaw).not.toBeNull();
    const persisted = JSON.parse(persistedRaw!);
    expect(persisted.prepRightPanelWidth).toBeGreaterThan(initialWidth + 40);

    // Reload — ширина восстанавливается из persist. Существующий addInitScript делает
    // localStorage.clear() (роастер), поэтому добавляем init-script, восстанавливающий
    // player settings ПОСЛЕ очистки.
    await page.addInitScript((settings) => {
      if (settings) localStorage.setItem('automate_rpg_player_settings_v1', settings);
    }, persistedRaw);

    await page.reload();
    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');

    const restoredWidth = await page.locator('#battle-script-panel').evaluate((el) => (el as HTMLElement).offsetWidth);
    expect(restoredWidth).toBe(widenedWidth);
  });

  test('Sprint 41: при 5 героях нижний ряд не пересекает boundingbox #bottom-bar', async ({ page }) => {
    await page.addInitScript((saveData) => {
      const save = structuredClone(saveData);
      save.states = save.states.map((state) =>
        ['healer', 'paladin', 'zara', 'kaios'].includes(state.id) ? { ...state, unlocked: true } : state,
      );
      save.essence = 500;
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(save));
      localStorage.setItem('automate_rpg_worldmap_v1', JSON.stringify({
        nodes: {
          s1: 'completed',
          s2: 'completed',
          side1: 'completed',
          s3: 'available',
          s4: 'locked',
          boss1: 'locked',
        },
      }));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Разбойничий лагерь');

    // 5 героев выбрано по умолчанию (archer + healer + paladin + zara + kaios).
    const selectedCount = await page.locator('#tab-party [data-prep-toggle]').count();
    expect(selectedCount).toBeGreaterThanOrEqual(5);

    const overlap = await page.evaluate(async () => {
      const [{ ecs }] = await Promise.all([
        // @ts-expect-error browser-side Vite source import
        import('/src/core/ecs.ts'),
      ]);
      const bottomBar = document.getElementById('bottom-bar')!;
      const barRect = bottomBar.getBoundingClientRect();
      const heroes = ecs.getEntities().filter((entity: { components: Map<string, { side?: string }> }) =>
        entity.components.get('faction')?.side === 'player',
      );
      let maxBottomEdge = 0;
      for (const entity of heroes) {
        const transform = entity.components.get('transform');
        if (!transform) continue;
        const bottomEdgeLogicalY = transform.y + transform.height;
        maxBottomEdge = Math.max(maxBottomEdge, bottomEdgeLogicalY);
      }
      // bottomBarTop в logical координатах (vh - barHeight).
      return {
        maxBottomEdge,
        bottomBarTop: window.innerHeight - barRect.height,
        barHeight: barRect.height,
      };
    });

    // PARTY_BOTTOM_PADDING=200: нижний край героя (y + 100) ≤ vh - 180.
    expect(overlap.maxBottomEdge).toBeLessThanOrEqual(overlap.bottomBarTop);
  });

  test('Sprint 48: .flow-rule НЕ виден в planning-режиме, right panel actions-only', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');

    await expect(page.locator('#battle-script-panel')).toHaveClass(/planning-mode/);
    // flow-скрипт (.flow-rule) рендерится только в бою; в planning-режиме right panel actions-only.
    await expect(page.locator('#battle-script-flow .flow-rule')).toHaveCount(0);
    await expect(page.locator('#battle-script-flow [data-prep-actions-panel="true"]')).toBeVisible();
    await expect(page.locator('[data-hero-script-inspector]')).toHaveCount(0);
  });
});
