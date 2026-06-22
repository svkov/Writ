import { expect, test } from 'playwright/test';
import {
  closeResultOverlay,
  forceVictory,
  loadBattleDirect,
  openPreparation,
  startBattleFromPreparation,
  waitForAppReady,
} from './helpers';

const unlockedProfileSave = {
  states: [
    {
      id: 'archer',
      level: 1,
      xp: 50,
      maxHp: 200,
      atk: 12,
      def: 8,
      cd: 1.2,
      unlocked: true,
      skillPoints: 0,
      unlockedNodes: [],
      equipment: { weapon: null, armor: null, relic: null },
    },
    {
      id: 'healer',
      level: 1,
      xp: 0,
      maxHp: 80,
      atk: 5,
      def: 3,
      cd: 2,
      unlocked: false,
      skillPoints: 0,
      unlockedNodes: [],
      equipment: { weapon: null, armor: null, relic: null },
    },
    {
      id: 'paladin',
      level: 1,
      xp: 0,
      maxHp: 300,
      atk: 8,
      def: 20,
      cd: 1.8,
      unlocked: false,
      skillPoints: 0,
      unlockedNodes: [],
      equipment: { weapon: null, armor: null, relic: null },
    },
    {
      id: 'zara',
      level: 1,
      xp: 0,
      maxHp: 110,
      atk: 18,
      def: 4,
      cd: 1.9,
      unlocked: false,
      skillPoints: 0,
      unlockedNodes: [],
      equipment: { weapon: null, armor: null, relic: null },
    },
    {
      id: 'kaios',
      level: 1,
      xp: 0,
      maxHp: 240,
      atk: 20,
      def: 6,
      cd: 1.4,
      unlocked: false,
      skillPoints: 0,
      unlockedNodes: [],
      equipment: { weapon: null, armor: null, relic: null },
    },
    {
      id: 'grim',
      level: 1,
      xp: 0,
      maxHp: 140,
      atk: 11,
      def: 8,
      cd: 1.8,
      unlocked: false,
      skillPoints: 0,
      unlockedNodes: [],
      equipment: { weapon: null, armor: null, relic: null },
    },
  ],
  inventory: [],
  essence: 0,
};

test.describe('Спринт 24 — онбординг и поток сессии', () => {
  test('новый профиль играет ранние бои вручную, а победа на L4 открывает автоматизацию', async ({ page }) => {
    await page.addInitScript(() => localStorage.clear());
    await waitForAppReady(page);
    await openPreparation(page, 'Дорога');

    await expect(page.locator('[data-automation-locked="true"]')).toContainText('Сначала честный ручной бой одним героем');
    await expect(page.locator('button').filter({ hasText: '🔒 Скрипты' })).toBeVisible();
    await expect(page.locator('text=Начни с шаблона:')).toHaveCount(0);

    await startBattleFromPreparation(page);

    await expect(page.locator('#battle-script-panel')).toContainText('Сначала честный ручной бой одним героем');
    await expect(page.locator('#battle-skip-btn')).toBeHidden();
    await page.locator('.speed-btn[data-speed="4"]').click();
    await page.locator('.speed-btn[data-speed="8"]').click();
    await expect(page.locator('.speed-btn[data-speed="8"]')).toHaveClass(/active/);

    const beforeAttack = await page.evaluate(async () => {
      const [{ ecs }] = await Promise.all([
        // @ts-expect-error browser-side Vite source import
        import('/src/core/ecs.ts'),
      ]);
      const target = ecs.getEntities().find((entity: any) =>
        (ecs.getComponent(entity, 'faction') as { side: string } | undefined)?.side === 'enemy',
      );
      return target ? (ecs.getComponent(target, 'health') as { current: number }).current : null;
    });
    await page.keyboard.press('Space');
    await page.waitForTimeout(250);
    const afterAttack = await page.evaluate(async () => {
      const [{ ecs }] = await Promise.all([
        // @ts-expect-error browser-side Vite source import
        import('/src/core/ecs.ts'),
      ]);
      const target = ecs.getEntities().find((entity: any) =>
        (ecs.getComponent(entity, 'faction') as { side: string } | undefined)?.side === 'enemy',
      );
      return target ? (ecs.getComponent(target, 'health') as { current: number }).current : null;
    });
    expect(afterAttack).not.toBeNull();
    expect(beforeAttack).not.toBeNull();
    expect(afterAttack!).toBeLessThan(beforeAttack!);

    await forceVictory(page);
    await expect(page.locator('#result-title')).toContainText('ПОБЕДА');
    await closeResultOverlay(page, 'ГЛАВА 1');

    await loadBattleDirect(page, {
      autoMode: false,
      levelId: 4,
      nodeName: 'Крепость',
      nodeId: 's4',
      selectedCharIds: ['archer', 'healer', 'paladin'],
      saveData: {
        ...unlockedProfileSave,
        states: unlockedProfileSave.states.map(state => ({
          ...state,
          unlocked: ['archer', 'healer', 'paladin'].includes(state.id),
          level: ['archer', 'healer', 'paladin'].includes(state.id) ? 5 : state.level,
          maxHp: state.id === 'archer' ? 400 : state.id === 'healer' ? 220 : state.id === 'paladin' ? 620 : state.maxHp,
          atk: state.id === 'archer' ? 30 : state.id === 'healer' ? 16 : state.id === 'paladin' ? 24 : state.atk,
          def: state.id === 'archer' ? 16 : state.id === 'healer' ? 12 : state.id === 'paladin' ? 42 : state.def,
        })),
        automationUnlocked: false,
        firstAutoWinShown: true,
      },
    });
    await expect(page.locator('#battle-skip-btn')).toBeHidden();
    await forceVictory(page);
    await expect(page.locator('#result-detail')).toContainText('Автоматизация открыта');

    const automationUnlocked = await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { roster } = await import('/src/core/roster.ts');
      return roster.isAutomationUnlocked();
    });
    expect(automationUnlocked).toBe(true);
  });

  test('старый сейв с прогрессом не получает tutorial-lock на первом уровне', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await openPreparation(page);

    await expect(page.locator('[data-automation-locked="true"]')).toHaveCount(0);
    await expect(page.locator('button').filter({ hasText: '⚡ Скрипты' })).toBeVisible();
    await page.locator('button').filter({ hasText: '⚡ Скрипты' }).click();
    await page.locator('.tab-btn[data-tab="script"]').click();
    await expect(page.locator('#tab-script')).toContainText('⚡ Скрипт');
    await expect(page.locator('#priority-summary')).toContainText('P1');
    await expect(page.locator('#priority-summary')).toContainText('любой враг');
    await expect(page.locator('#priority-summary')).not.toContainText('Лекарь');
    await expect(page.locator('#tab-script .rule-row')).toHaveCount(1);
    await expect(page.locator('#tab-script .rule-row').first().locator('[data-control="action-type"]')).toHaveValue('attack');
  });

  test('skip на unlocked-профиле использует тот же result overlay и начисляет прогресс', async ({ page }) => {
    await loadBattleDirect(page, {
      autoMode: true,
      nodeName: 'Дорога',
      nodeId: 's1',
      saveData: {
        ...unlockedProfileSave,
        automationUnlocked: true,
        firstAutoWinShown: true,
      },
    });

    await expect(page.locator('#battle-skip-btn')).toBeVisible();
    await page.locator('#battle-skip-btn').click();

    await expect(page.locator('#result-overlay')).toBeVisible();
    await expect(page.locator('#result-title')).toContainText('ПОБЕДА');
    await expect(page.locator('#result-detail')).toContainText('skip-симуляцию');

    const progress = await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { roster } = await import('/src/core/roster.ts');
      return {
        xp: roster.getState('archer')?.xp ?? 0,
        essence: roster.getEssence(),
      };
    });
    expect(progress).toEqual({ xp: 50, essence: 10 });
  });
});
