import { expect, test } from 'playwright/test';
import {
  addStorageInitScript,
  advancePostBattleToSlide,
  closeResultOverlay,
  e2eStorageKeys,
  forceVictory,
  openPreparation,
  startBattleFromPreparation,
  unlockedProfileSave,
  waitForAppReady,
  waitForResultOverlay,
  waitForWorldMap,
} from './helpers';

const chapter2BranchWorld = {
  nodes: {
    s1: 'completed',
    s2: 'completed',
    side1: 'available',
    s3: 'completed',
    farm1: 'available',
    s4: 'completed',
    s4b: 'completed',
    boss1: 'completed',
    s5: 'completed',
    side2: 'available',
    s6: 'available',
    side3: 'locked',
    s7: 'locked',
    s8: 'locked',
    endless1: 'locked',
  },
};

const chapter2ComebackWorld = {
  nodes: {
    ...chapter2BranchWorld.nodes,
    s6: 'failed',
  },
};

const chapter2SecondRouteWorld = {
  nodes: {
    ...chapter2BranchWorld.nodes,
    s6: 'completed',
    side3: 'available',
    s7: 'available',
  },
};

const chapter2SecondComebackWorld = {
  nodes: {
    ...chapter2SecondRouteWorld.nodes,
    s7: 'failed',
  },
};

const chapter2NoGrindWorld = {
  nodes: {
    ...chapter2SecondRouteWorld.nodes,
    s7: 'completed',
    s8: 'available',
  },
};

const branchRoster = {
  ...unlockedProfileSave,
  automationUnlocked: true,
  states: unlockedProfileSave.states.map((state) => state.id === 'archer'
    ? { ...state, level: 5, xp: 0, maxHp: 260, atk: 17, def: 12, skillPoints: 0, unlocked: true }
    : state),
};

test.describe('Sprint 73 map branching comeback', () => {
  test.setTimeout(90000);

  test('Chapter 1 map remains linear before Chapter 2 branch content', async ({ page }) => {
    await addStorageInitScript(page, {
      noTrack: true,
      roster: unlockedProfileSave,
    });

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');

    await expect(page.locator('[data-world-map-screen="true"][data-world-map-chapter="1"]')).toBeVisible();
    await expect(page.locator('[data-world-map-node="s1"]')).toHaveAttribute('data-world-map-node-state', 'available');
    await expect(page.locator('[data-world-map-node="side2"]')).toHaveAttribute('data-world-map-node-state', 'locked');
    await expect(page.locator('[data-world-map-node="side3"]')).toHaveAttribute('data-world-map-node-state', 'locked');
    await expect(page.locator('[data-world-map-node="side2"][data-world-map-comeback="true"]')).toHaveCount(0);
    await expect(page.locator('[data-world-map-node="side3"][data-world-map-comeback="true"]')).toHaveCount(0);
  });

  test('Chapter 2 side route exposes loss hint, comeback marker and return next-step', async ({ page }) => {
    await addStorageInitScript(page, {
      noTrack: true,
      roster: branchRoster,
      worldMap: chapter2BranchWorld,
    }, {
      sessionOnceKey: 'map-branching-comeback-side2',
    });

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 2');

    await expect(page.locator('[data-world-map-node="side2"]')).toHaveAttribute('data-world-map-node-state', 'available');
    await expect(page.locator('[data-world-map-node="side2"]')).toHaveAttribute('data-world-map-lesson-tag', 'focus-support-before-sustain');
    await expect(page.locator('[data-world-map-node="side2"]')).toHaveAttribute('data-world-map-comeback-target', 's6');

    await openPreparation(page, 'Пещера эха');
    await startBattleFromPreparation(page);
    await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { battleSystem } = await import('/src/core/battleSystem.ts');
      battleSystem.forceDefeat();
    });
    await waitForResultOverlay(page);
    await advancePostBattleToSlide(page, 'summary');
    await expect(page.locator('#result-btn')).toHaveText('Попробовать снова');
    await expect(page.locator('[data-postbattle-card="next-step"]')).toContainText('Затонувший алтарь');

    await page.evaluate(({ key, worldMapSave }) => {
      localStorage.setItem(key, JSON.stringify(worldMapSave));
      location.reload();
    }, { key: e2eStorageKeys.worldMap, worldMapSave: chapter2ComebackWorld });
    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 2');

    await expect(page.locator('[data-world-map-node="side2"][data-world-map-comeback="true"]')).toBeVisible();
    await openPreparation(page, 'Затонувший алтарь');
    await startBattleFromPreparation(page);
    await forceVictory(page);
    await advancePostBattleToSlide(page, 'summary');
    await expect(page.locator('[data-postbattle-card="next-step"]')).toContainText('Вернуться: Пещера эха');

    await closeResultOverlay(page, 'ГЛАВА 2');
    await expect(page.locator('[data-world-map-node="side2"]')).toHaveAttribute('data-world-map-node-state', 'completed');
  });

  test('Sprint 74 side route hints shield comeback without mandatory side completion', async ({ page }) => {
    await addStorageInitScript(page, {
      noTrack: true,
      roster: branchRoster,
      worldMap: chapter2SecondRouteWorld,
    }, {
      sessionOnceKey: 'map-branching-comeback-side3',
    });

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 2');

    await expect(page.locator('[data-world-map-node="side3"]')).toHaveAttribute('data-world-map-node-state', 'available');
    await expect(page.locator('[data-world-map-node="side3"]')).toHaveAttribute('data-world-map-lesson-tag', 'burst-through-shield-window');
    await expect(page.locator('[data-world-map-node="side3"]')).toHaveAttribute('data-world-map-reward-link', 'pathfinder_bow');
    await expect(page.locator('[data-world-map-node="side3"]')).toHaveAttribute('data-world-map-comeback-target', 's7');

    await openPreparation(page, 'Вулканический пролом');
    await startBattleFromPreparation(page);
    await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { battleSystem } = await import('/src/core/battleSystem.ts');
      battleSystem.forceDefeat();
    });
    await waitForResultOverlay(page);
    await advancePostBattleToSlide(page, 'summary');
    await expect(page.locator('#result-btn')).toHaveText('Попробовать снова');
    await expect(page.locator('[data-postbattle-card="next-step"]')).toContainText('Кузня разлома');

    await page.evaluate(({ key, worldMapSave }) => {
      localStorage.setItem(key, JSON.stringify(worldMapSave));
      location.reload();
    }, { key: e2eStorageKeys.worldMap, worldMapSave: chapter2SecondComebackWorld });
    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 2');

    await expect(page.locator('[data-world-map-node="side3"][data-world-map-comeback="true"]')).toBeVisible();
    await openPreparation(page, 'Кузня разлома');
    await startBattleFromPreparation(page);
    await forceVictory(page);
    await advancePostBattleToSlide(page, 'summary');
    await expect(page.locator('[data-postbattle-card="next-step"]')).toContainText('Вернуться: Вулканический пролом');

    await closeResultOverlay(page, 'ГЛАВА 2');
    await expect(page.locator('[data-world-map-node="side3"]')).toHaveAttribute('data-world-map-node-state', 'completed');

    await page.evaluate(({ key, worldMapSave }) => {
      localStorage.setItem(key, JSON.stringify(worldMapSave));
      location.reload();
    }, { key: e2eStorageKeys.worldMap, worldMapSave: chapter2NoGrindWorld });
    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 2');

    await expect(page.locator('[data-world-map-node="side2"]')).toHaveAttribute('data-world-map-node-state', 'available');
    await expect(page.locator('[data-world-map-node="side3"]')).toHaveAttribute('data-world-map-node-state', 'available');
    await expect(page.locator('[data-world-map-node="s8"]')).toHaveAttribute('data-world-map-node-state', 'available');
  });
});
