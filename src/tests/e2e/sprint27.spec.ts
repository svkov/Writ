import { expect, test } from 'playwright/test';
import {
  advancePostBattleToSlide,
  closeResultOverlay,
  e2eStorageKeys,
  forceVictory,
  loadBattleDirect,
  waitForResultOverlay,
} from './helpers';

const autoWinEligibleSave = {
  states: [
    {
      id: 'archer',
      level: 1,
      xp: 0,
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
  automationUnlocked: true,
  firstAutoWinShown: false,
};

test.describe('Спринт 27 — conversion moment и post-battle flow', () => {
  test('первая авто-победа без ручного ввода показывает праздник и шлёт first_auto_win один раз', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.clear();
      (window as Window & { __AUTO_RPG_TEST_DISABLE_LOOT__?: boolean }).__AUTO_RPG_TEST_DISABLE_LOOT__ = true;
      (window as Window & { __S27_FUNNEL_EVENTS__?: unknown[] }).__S27_FUNNEL_EVENTS__ = [];
      window.addEventListener('auto-rpg:funnel', (event) => {
        (window as Window & { __S27_FUNNEL_EVENTS__?: unknown[] }).__S27_FUNNEL_EVENTS__?.push((event as CustomEvent).detail);
      });
    });

    // Sprint 43: automation открывается после ручной Крепости, а первый auto-узел
    // использует тот же levelId=4 (Командир крепости). Поднимаем уровни героев.
    const l4EligibleSave = {
      ...autoWinEligibleSave,
      states: autoWinEligibleSave.states.map(s =>
        s.id === 'archer'
          ? { ...s, level: 8, maxHp: 900, atk: 180, def: 60 }
          : s.id === 'healer'
            ? { ...s, unlocked: true, level: 8, maxHp: 500, atk: 80, def: 50 }
            : s.id === 'paladin'
              ? { ...s, unlocked: true, level: 8, maxHp: 1200, atk: 120, def: 100 }
              : s
      ),
    };

    await loadBattleDirect(page, {
      autoMode: true,
      levelId: 4,
      nodeName: 'Командир крепости',
      selectedCharIds: ['archer', 'healer', 'paladin'],
      rulesByCharId: {
        archer: [
          { id: 'attack', enabled: true, condition: { subject: 'current_enemy', predicate: 'exists', param: null }, action: { type: 'attack', param: null } },
        ],
        healer: [
          { id: 'attack', enabled: true, condition: { subject: 'current_enemy', predicate: 'exists', param: null }, action: { type: 'attack', param: null } },
        ],
        paladin: [
          { id: 'attack', enabled: true, condition: { subject: 'current_enemy', predicate: 'exists', param: null }, action: { type: 'attack', param: null } },
        ],
      },
      saveData: l4EligibleSave,
    });

    await waitForResultOverlay(page);

    await expect(page.locator('#result-title')).toContainText('Ты автоматизировал бой');

    await expect.poll(async () => {
      return page.evaluate(() => {
        return ((window as Window & { __S27_FUNNEL_EVENTS__?: Array<{ type: string; levelId: number }> }).__S27_FUNNEL_EVENTS__ ?? [])
          .filter((event) => event.type === 'first_auto_win')
          .map((event) => ({ type: event.type, levelId: event.levelId }));
      });
    }).toEqual([{ type: 'first_auto_win', levelId: 4 }]);

    await expect.poll(async () => {
      return page.evaluate(async () => {
        // @ts-expect-error browser-side Vite source import
        const { roster } = await import('/src/core/roster.ts');
        return roster.hasSeenFirstAutoWin();
      });
    }).toBe(true);

    await page.keyboard.press('Space');
    await expect(page.locator('#result-title')).toContainText('ПОБЕДА');
    await closeResultOverlay(page);
    await expect(page.locator('#result-overlay')).toBeHidden();
  });

  test('skip-симуляция не считается первой авто-победой', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.clear();
      (window as Window & { __AUTO_RPG_TEST_DISABLE_LOOT__?: boolean }).__AUTO_RPG_TEST_DISABLE_LOOT__ = true;
      (window as Window & { __S27_FUNNEL_EVENTS__?: unknown[] }).__S27_FUNNEL_EVENTS__ = [];
      window.addEventListener('auto-rpg:funnel', (event) => {
        (window as Window & { __S27_FUNNEL_EVENTS__?: unknown[] }).__S27_FUNNEL_EVENTS__?.push((event as CustomEvent).detail);
      });
    });

    await loadBattleDirect(page, {
      autoMode: true,
      levelId: 3,
      nodeName: 'Дорога',
      saveData: autoWinEligibleSave,
    });

    await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { levelManager } = await import('/src/core/levelManager.ts');
      (levelManager as unknown as { currentBattleSkipped: boolean }).currentBattleSkipped = true;
    });
    await forceVictory(page);

    await expect(page.locator('#result-title')).toContainText('ПОБЕДА');
    await expect(page.locator('#result-box')).not.toContainText('Ты автоматизировал бой');
    await expect.poll(async () => {
      return page.evaluate(() => {
        return ((window as Window & { __S27_FUNNEL_EVENTS__?: Array<{ type: string }> }).__S27_FUNNEL_EVENTS__ ?? [])
          .filter((event) => event.type === 'first_auto_win')
          .length;
      });
    }).toBe(0);
  });

  test('ручное действие в бою отключает праздник первой авто-победы и не шлёт событие', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.clear();
      (window as Window & { __AUTO_RPG_TEST_DISABLE_LOOT__?: boolean }).__AUTO_RPG_TEST_DISABLE_LOOT__ = true;
      (window as Window & { __S27_FUNNEL_EVENTS__?: unknown[] }).__S27_FUNNEL_EVENTS__ = [];
      window.addEventListener('auto-rpg:funnel', (event) => {
        (window as Window & { __S27_FUNNEL_EVENTS__?: unknown[] }).__S27_FUNNEL_EVENTS__?.push((event as CustomEvent).detail);
      });
    });

    await loadBattleDirect(page, {
      autoMode: true,
      levelId: 3,
      nodeName: 'Дорога',
      saveData: autoWinEligibleSave,
    });

    await page.keyboard.press('Space');
    await page.waitForFunction(async () => {
      // @ts-expect-error browser-side Vite source import
      const { battleSystem } = await import('/src/core/battleSystem.ts');
      return battleSystem.getBattleResultFlags().manualInputUsed === true;
    }, { timeout: 2000 });
    await forceVictory(page);

    await expect(page.locator('#result-title')).toContainText('ПОБЕДА');
    await expect(page.locator('#result-box')).not.toContainText('Ты автоматизировал бой');

    await expect.poll(async () => {
      return page.evaluate(() => {
        return ((window as Window & { __S27_FUNNEL_EVENTS__?: Array<{ type: string }> }).__S27_FUNNEL_EVENTS__ ?? [])
          .filter((event) => event.type === 'first_auto_win')
          .length;
      });
    }).toBe(0);
  });

  test('безвыборный дроп начисляется до экрана результата и не требует отдельного клика за трофей', async ({ page }) => {
    await page.addInitScript(({ saveData, keys }) => {
      localStorage.clear();
      localStorage.setItem(keys.roster, JSON.stringify(saveData));
      Math.random = () => 0;
      (window as Window & { __AUTO_RPG_TEST_FORCE_LOOT__?: boolean }).__AUTO_RPG_TEST_FORCE_LOOT__ = true;
    }, {
      saveData: {
        ...autoWinEligibleSave,
        inventory: [
          'pathfinder_bow',
          'demon_hunter_bow',
          'restoration_wand',
          'wasteland_shield',
          'leather_jerkin',
          'scale_mail',
          'sage_cloak',
          'bloodstone',
          'speed_rune',
          'hunter_sigil',
        ],
        firstAutoWinShown: true,
      },
      keys: e2eStorageKeys,
    });

    await loadBattleDirect(page, {
      autoMode: true,
      nodeName: 'Дорога',
      saveData: {
        ...autoWinEligibleSave,
        inventory: [
          'pathfinder_bow',
          'demon_hunter_bow',
          'restoration_wand',
          'wasteland_shield',
          'leather_jerkin',
          'scale_mail',
          'sage_cloak',
          'bloodstone',
          'speed_rune',
          'hunter_sigil',
        ],
        firstAutoWinShown: true,
      },
    });
    await forceVictory(page);

    await expect(page.getByRole('button', { name: /Трофей/ })).toHaveCount(0);
    await advancePostBattleToSlide(page, 'loot');
    await expect(page.locator('#result-detail')).toContainText('ТРОФЕЙ / НАГРАДА');

    await expect.poll(async () => {
      return page.evaluate(async () => {
        // @ts-expect-error browser-side Vite source import
        const { roster } = await import('/src/core/roster.ts');
        return roster.getOwnedItemIds().includes('hunter_bow');
      });
    }).toBe(true);

    await closeResultOverlay(page);
    await expect(page.locator('#result-overlay')).toBeHidden();
  });
});
