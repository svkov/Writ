import { expect, test } from 'playwright/test';
import {
  addStorageInitScript,
  advancePostBattleToSlide,
  dismissTitleScreen,
  e2eStorageKeys,
  fastGoto,
  unlockedProfileSave,
} from './helpers';

test.describe('Спринт 32 — профиль, трофеи и визуальная консистентность', () => {
  test('reload восстанавливает script library и выбранную скорость боя', async ({ page }) => {
    await addStorageInitScript(page, {
      noTrack: true,
      roster: unlockedProfileSave,
      scriptLibrary: {
        archer: {
          active: 'focus',
          presets: [{
            id: 'focus',
            name: 'Фокус лекаря',
            rules: [{
              id: 'focus-healer',
              enabled: true,
              condition: { subject: 'any_enemy', predicate: 'has_class', param: { type: 'enemy_class', value: 'support' } },
              action: { type: 'switch_target', param: { type: 'enemy_class', value: 'support' } },
            }],
          }],
        },
      },
      playerSettings: { battleSpeed: 4 },
    });

    await fastGoto(page);
    await dismissTitleScreen(page);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => (window as Window & { __AUTO_RPG_READY__?: boolean }).__AUTO_RPG_READY__ === true);
    await dismissTitleScreen(page);

    await expect.poll(async () => page.evaluate(async () => {
      const [{ scriptLibrary }, { uiManager }] = await Promise.all([
        // @ts-expect-error browser-side Vite source import
        import('/src/core/scriptLibrary.ts'),
        // @ts-expect-error browser-side Vite source import
        import('/src/ui/uiManager.ts'),
      ]);
      return {
        speed: uiManager.timeScale,
        rules: scriptLibrary.getActiveRules('archer').rules.map((rule: { id: string }) => rule.id),
      };
    })).toEqual({ speed: 4, rules: ['focus-healer'] });
  });

  test('Новая игра очищает profile-scoped данные, включая рекорды Натиска', async ({ page }) => {
    const trackBuffer = [{
      id: 'event-s32',
      kind: 'event',
      url: '/e',
      payload: { type: 'session_start' },
      keepalive: false,
    }];
    await addStorageInitScript(page, {
      noTrack: true,
      analyticsAnonId: 'anon-s32',
      analyticsTrackBuffer: trackBuffer,
      roster: unlockedProfileSave,
      worldMap: { nodes: { s1: 'completed', endless1: 'available' } },
      scriptLibrary: { archer: { active: 'default', presets: [] } },
      playerSettings: { battleSpeed: 8 },
      endlessRecords: {
        personalBestWave: 21,
        byParty: [{ key: 'archer+healer', label: 'Лира + Фрея', bestWave: 21 }],
      },
    });

    await fastGoto(page);
    await dismissTitleScreen(page, 'new');

    await expect.poll(async () => page.evaluate((keys) => {
      const worldMapRaw = localStorage.getItem(keys.worldMap);
      const worldMap = worldMapRaw ? JSON.parse(worldMapRaw) : null;
      return {
        scripts: localStorage.getItem(keys.scriptLibrary),
        settings: localStorage.getItem(keys.playerSettings),
        endless: localStorage.getItem(keys.endlessRecords),
        noTrack: localStorage.getItem(keys.analyticsNoTrack),
        anonId: localStorage.getItem(keys.analyticsAnonId),
        buffer: localStorage.getItem(keys.analyticsTrackBuffer),
        worldS1: worldMap?.nodes?.s1 ?? null,
        worldEndless: worldMap?.nodes?.endless1 ?? null,
      };
    }, e2eStorageKeys)).toEqual({
      scripts: null,
      settings: null,
      endless: null,
      noTrack: '1',
      anonId: 'anon-s32',
      buffer: JSON.stringify(trackBuffer),
      worldS1: 'available',
      worldEndless: 'locked',
    });
  });

  test('битая world map запись откатывается к дефолтной карте без смены key', async ({ page }) => {
    await addStorageInitScript(page, {
      noTrack: true,
      roster: unlockedProfileSave,
      worldMap: 'not valid json {{{',
    });

    await fastGoto(page);
    await dismissTitleScreen(page);

    await expect.poll(async () => page.evaluate(async (keys) => {
      const legacyWorldKey = ['automate', 'rpg', 'world', 'v1'].join('_');
      // @ts-expect-error browser-side Vite source import
      const { worldMap } = await import('/src/core/worldMap.ts');
      return {
        hasLegacyWorldKey: localStorage.getItem(legacyWorldKey) !== null,
        currentKeyRaw: localStorage.getItem(keys.worldMap),
        s1: worldMap.getState('s1'),
        s2: worldMap.getState('s2'),
      };
    }, e2eStorageKeys)).toEqual({
      hasLegacyWorldKey: false,
      currentKeyRaw: null,
      s1: 'available',
      s2: 'locked',
    });
  });

  test('выбор трофея находится на result overlay и default подтверждается кнопкой Дальше', async ({ page }) => {
    await fastGoto(page);
    await dismissTitleScreen(page);

    await page.evaluate(async () => {
      const [{ showPostBattleOverlay }, { getEquipmentItem }] = await Promise.all([
        // @ts-expect-error browser-side Vite source import
        import('/src/ui/postBattleOverlay.ts'),
        // @ts-expect-error browser-side Vite source import
        import('/src/core/equipment.ts'),
      ]);
      void showPostBattleOverlay({
        viewModel: {
          outcome: 'victory',
          battleLabel: 'Трофейный бой',
          elapsedSec: 42,
          partyHp: { current: 100, max: 100 },
          primaryLabel: 'Дальше →',
          summaryLines: ['Проверка выбора трофея'],
          replayAvailable: false,
          rewards: {
            xpLine: 'XP: 10',
            essenceLine: 'Эссенция: 0',
          },
          stats: [],
          growth: {
            hasEntries: false,
            emptyText: 'Новых уровней или открытий после боя не было.',
            automationUnlockedText: null,
            levelUpLines: [],
            unlockedCharLines: [],
          },
          loot: {
            mode: 'choice',
            grantedItems: [],
            choiceItems: [getEquipmentItem('hunter_bow'), getEquipmentItem('leather_jerkin')].filter(Boolean),
            selectedItemId: 'hunter_bow',
            emptyText: 'В этом бою трофея не было.',
            choiceHint: 'Выбери трофей здесь. По умолчанию отмечен первый вариант.',
          },
          objectives: {
            rows: [],
            emptyText: 'Дополнительных задач на этом уровне не было.',
          },
          nextStep: {
            label: 'Дальше →',
            description: 'Награда уже на руках: возвращайся в цикл и выбирай следующий шаг.',
            ctaText: 'Дальше: Дальше →',
          },
          slides: [
            { id: 'loot', title: 'Трофей / награда', critical: true },
            { id: 'summary', title: 'Итоги боя', critical: false },
          ],
        },
      }).then((result: { lootChoice: string | null }) => {
        (window as Window & { __S32_LOOT_CHOICE__?: unknown }).__S32_LOOT_CHOICE__ = result;
      });
    });

    await expect(page.locator('#result-overlay')).toBeVisible();
    await advancePostBattleToSlide(page, 'loot');
    await expect(page.locator('#result-detail')).toContainText('ТРОФЕЙ / НАГРАДА');
    await expect(page.locator('[data-loot-card="hunter_bow"]')).toHaveCSS('border-top-color', 'rgb(47, 140, 255)');
    await expect(page.locator('#result-btn')).toBeEnabled();
    await page.waitForTimeout(950);
    await page.keyboard.press('Enter');
    await expect(page.locator('#result-detail[data-postbattle-slide="summary"]')).toBeVisible();
    await page.waitForTimeout(300);
    await page.keyboard.press('Enter');

    await expect.poll(async () => page.evaluate(() =>
      (window as Window & { __S32_LOOT_CHOICE__?: unknown }).__S32_LOOT_CHOICE__,
    )).toEqual({ lootChoice: 'hunter_bow' });
  });

  test('титул не показывает старые SVG-портреты и HUD-подложку', async ({ page }) => {
    await addStorageInitScript(page, { noTrack: true });

    await fastGoto(page);

    await expect(page.locator('[data-title-screen="true"]')).toBeVisible();
    await expect(page.locator('[data-title-screen="true"] .hero-portrait')).toHaveCount(0);
    await expect(page.locator('[data-title-hero="archer"]')).toContainText('Лира');
    await expect(page.locator('#bottom-bar')).not.toHaveClass(/battle-mode/);
  });
});
