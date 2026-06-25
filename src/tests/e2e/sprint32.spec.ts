import { expect, test } from 'playwright/test';
import { dismissTitleScreen, fastGoto, unlockedProfileSave } from './helpers';

test.describe('Спринт 32 — профиль, трофеи и визуальная консистентность', () => {
  test('reload восстанавливает script library и выбранную скорость боя', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('__noTrack', '1');
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
      localStorage.setItem('automate_rpg_script_library_v1', JSON.stringify({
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
      localStorage.setItem('automate_rpg_player_settings_v1', JSON.stringify({ battleSpeed: 4 }));
    }, unlockedProfileSave);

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
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('__noTrack', '1');
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
      localStorage.setItem('automate_rpg_world_v1', JSON.stringify({ nodes: { s1: 'completed', endless1: 'available' } }));
      localStorage.setItem('automate_rpg_script_library_v1', JSON.stringify({ archer: { active: 'default', presets: [] } }));
      localStorage.setItem('automate_rpg_player_settings_v1', JSON.stringify({ battleSpeed: 8 }));
      localStorage.setItem('automate_rpg_endless_records_v1', JSON.stringify({
        personalBestWave: 21,
        byParty: [{ key: 'archer+healer', label: 'Лира + Фрея', bestWave: 21 }],
      }));
    }, unlockedProfileSave);

    await fastGoto(page);
    await dismissTitleScreen(page, 'new');

    await expect.poll(async () => page.evaluate(() => ({
      scripts: localStorage.getItem('automate_rpg_script_library_v1'),
      settings: localStorage.getItem('automate_rpg_player_settings_v1'),
      endless: localStorage.getItem('automate_rpg_endless_records_v1'),
    }))).toEqual({ scripts: null, settings: null, endless: null });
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
    await page.addInitScript(() => {
      localStorage.clear();
      localStorage.setItem('__noTrack', '1');
    });

    await fastGoto(page);

    await expect(page.locator('[data-title-screen="true"]')).toBeVisible();
    await expect(page.locator('[data-title-screen="true"] .hero-portrait')).toHaveCount(0);
    await expect(page.locator('[data-title-hero="archer"]')).toContainText('Лира');
    await expect(page.locator('#bottom-bar')).not.toHaveClass(/battle-mode/);
  });
});
