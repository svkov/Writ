import { expect, test } from 'playwright/test';
import {
  addStorageInitScript,
  forceVictory,
  openPreparation,
  startBattleFromPreparation,
  unlockedProfileSave,
  waitForAppReady,
  waitForWorldMap,
} from './helpers';

const chapter2ReadyWorld = {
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
    s7: 'locked',
    s8: 'locked',
    endless1: 'locked',
  },
};

const chapter2Roster = {
  ...unlockedProfileSave,
  automationUnlocked: true,
  states: unlockedProfileSave.states.map((state) => {
    if (state.id === 'archer') {
      return { ...state, level: 5, maxHp: 260, atk: 17, def: 12, skillPoints: 2, unlocked: true };
    }
    if (state.id === 'healer') {
      return { ...state, level: 4, maxHp: 104, atk: 8, def: 6, skillPoints: 2, unlocked: true };
    }
    if (state.id === 'paladin') {
      return { ...state, level: 4, maxHp: 375, atk: 11, def: 26, skillPoints: 1, unlocked: true };
    }
    return state;
  }),
};

test.describe('Chapter 2 balance progression', () => {
  test('completed chapter1 opens Chapter 2 and a tuned node reaches result flow', async ({ page }) => {
    await addStorageInitScript(page, {
      noTrack: true,
      roster: chapter2Roster,
      worldMap: chapter2ReadyWorld,
    });

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 2');
    await expect(page.locator('[data-world-map-screen="true"][data-world-map-chapter="2"]')).toBeVisible();
    await expect(page.getByText('Трясины шамана')).toBeVisible();

    await openPreparation(page, 'Пещера эха');
    await expect(page.locator('body')).toContainText('Пещера эха');
    await expect(page.locator('body')).toContainText('Убей Призывателя первым');

    await startBattleFromPreparation(page, { autoMode: true });
    await forceVictory(page);
    await expect(page.locator('#result-overlay')).toBeVisible();
    await expect(page.locator('#result-detail')).toContainText('XP: 320');
    await expect(page.locator('#result-detail')).toContainText('Эссенция: 36');
  });
});
