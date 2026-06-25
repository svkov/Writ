import { expect, test } from 'playwright/test';
import {
  ANALYTICS_ANON_ID_STORAGE_KEY,
  ANALYTICS_NO_TRACK_STORAGE_KEY,
  ANALYTICS_TRACK_BUFFER_STORAGE_KEY,
  ENDLESS_RECORDS_STORAGE_KEY,
  PLAYER_SETTINGS_STORAGE_KEY,
  ROSTER_STORAGE_KEY,
  SCRIPT_LIBRARY_STORAGE_KEY,
} from '../../core/storageRegistry';
import { dismissTitleScreen, fastGoto, unlockedProfileSave } from './helpers';

const storageKeys = {
  anonId: ANALYTICS_ANON_ID_STORAGE_KEY,
  buffer: ANALYTICS_TRACK_BUFFER_STORAGE_KEY,
  noTrack: ANALYTICS_NO_TRACK_STORAGE_KEY,
  roster: ROSTER_STORAGE_KEY,
  scripts: SCRIPT_LIBRARY_STORAGE_KEY,
  settings: PLAYER_SETTINGS_STORAGE_KEY,
  endless: ENDLESS_RECORDS_STORAGE_KEY,
};

test.describe('Спринт 32 — профиль, трофеи и визуальная консистентность', () => {
  test('reload восстанавливает script library и выбранную скорость боя', async ({ page }) => {
    await page.addInitScript(({ saveData, keys }) => {
      localStorage.clear();
      localStorage.setItem(keys.noTrack, '1');
      localStorage.setItem(keys.roster, JSON.stringify(saveData));
      localStorage.setItem(keys.scripts, JSON.stringify({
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
      }));
      localStorage.setItem(keys.settings, JSON.stringify({ battleSpeed: 4 }));
    }, { saveData: unlockedProfileSave, keys: storageKeys });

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
    await page.addInitScript(({ saveData, keys }) => {
      localStorage.clear();
      localStorage.setItem(keys.noTrack, '1');
      localStorage.setItem(keys.anonId, 'anon-s32');
      localStorage.setItem(keys.buffer, JSON.stringify([{
        id: 'event-s32',
        kind: 'event',
        url: '/e',
        payload: { type: 'session_start' },
        keepalive: false,
      }]));
      localStorage.setItem(keys.roster, JSON.stringify(saveData));
      localStorage.setItem('automate_rpg_world_v1', JSON.stringify({ nodes: { s1: 'completed', endless1: 'available' } }));
      localStorage.setItem(keys.scripts, JSON.stringify({ archer: { active: 'default', presets: [] } }));
      localStorage.setItem(keys.settings, JSON.stringify({ battleSpeed: 8 }));
      localStorage.setItem(keys.endless, JSON.stringify({
        personalBestWave: 21,
        byParty: [{ key: 'archer+healer', label: 'Лира + Фрея', bestWave: 21 }],
      }));
    }, { saveData: unlockedProfileSave, keys: storageKeys });

    await fastGoto(page);
    await dismissTitleScreen(page, 'new');

    await expect.poll(async () => page.evaluate((keys) => ({
      scripts: localStorage.getItem(keys.scripts),
      settings: localStorage.getItem(keys.settings),
      endless: localStorage.getItem(keys.endless),
      noTrack: localStorage.getItem(keys.noTrack),
      anonId: localStorage.getItem(keys.anonId),
      buffer: localStorage.getItem(keys.buffer),
    }), storageKeys)).toEqual({
      scripts: null,
      settings: null,
      endless: null,
      noTrack: '1',
      anonId: 'anon-s32',
      buffer: JSON.stringify([{
        id: 'event-s32',
        kind: 'event',
        url: '/e',
        payload: { type: 'session_start' },
        keepalive: false,
      }]),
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
            ctaText: 'Primary CTA: Дальше →',
          },
        },
      }).then((result: { lootChoice: string | null }) => {
        (window as Window & { __S32_LOOT_CHOICE__?: unknown }).__S32_LOOT_CHOICE__ = result;
      });
    });

    await expect(page.locator('#result-overlay')).toBeVisible();
    await expect(page.locator('#result-detail')).toContainText('ТРОФЕЙ / НАГРАДА');
    await expect(page.locator('[data-loot-card="hunter_bow"]')).toHaveCSS('border-top-color', 'rgb(47, 140, 255)');
    await expect(page.locator('#result-btn')).toBeEnabled();
    await page.waitForTimeout(300);
    await page.keyboard.press('Enter');

    await expect.poll(async () => page.evaluate(() =>
      (window as Window & { __S32_LOOT_CHOICE__?: unknown }).__S32_LOOT_CHOICE__,
    )).toEqual({ lootChoice: 'hunter_bow' });
  });

  test('титул не показывает старые SVG-портреты и HUD-подложку', async ({ page }) => {
    await page.addInitScript((noTrackKey) => {
      localStorage.clear();
      localStorage.setItem(noTrackKey, '1');
    }, ANALYTICS_NO_TRACK_STORAGE_KEY);

    await fastGoto(page);

    await expect(page.locator('[data-title-screen="true"]')).toBeVisible();
    await expect(page.locator('[data-title-screen="true"] .hero-portrait')).toHaveCount(0);
    await expect(page.locator('[data-title-hero="archer"]')).toContainText('Лира');
    await expect(page.locator('#bottom-bar')).not.toHaveClass(/battle-mode/);
  });
});
