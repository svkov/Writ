import { expect, test } from 'playwright/test';
import {
  dismissTitleScreen,
  fastGoto,
  forceVictory,
  navigateToBattle,
  unlockedProfileSave,
} from './helpers';

test.describe('Спринт 36 — post-battle summary', () => {
  test('первый экран результата показывает рост, трофей, задачи и следующий шаг без default-статистики', async ({ page }) => {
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
          battleLabel: 'Итоговый бой',
          elapsedSec: 37,
          partyHp: { current: 170, max: 200 },
          primaryLabel: 'В мастерскую',
          summaryLines: ['P1: Лекарь', 'Подсказка: после победы у Фреи есть очко навыка.'],
          replayAvailable: false,
          rewards: {
            xpLine: 'XP: 50 (+15 за задачи)',
            essenceLine: 'Эссенция: 10 (+5 за задачи)',
          },
          stats: [{
            entityId: 'archer',
            displayName: 'Лира',
            damageDealt: 120,
            healingDone: 0,
            damageReceived: 18,
            scriptFirings: 3,
            scriptSilences: 0,
          }],
          growth: {
            hasEntries: true,
            emptyText: 'Новых уровней или открытий после боя не было.',
            automationUnlockedText: null,
            levelUpLines: ['Фрея: Ур. 2 · +8 Здоровье · +0.5 Урон · +0.5 Защита · +1 очко скиллов'],
            unlockedCharLines: [],
          },
          loot: {
            mode: 'choice',
            grantedItems: [],
            choiceItems: [getEquipmentItem('restoration_wand')].filter(Boolean),
            selectedItemId: 'restoration_wand',
            emptyText: 'В этом бою трофея не было.',
            choiceHint: 'Выбери трофей здесь. По умолчанию отмечен первый вариант.',
          },
          objectives: {
            rows: [{
              id: 'focus_healer',
              description: 'Сначала убрать Лекаря',
              status: 'completed',
              xpBonus: 15,
              essenceBonus: 5,
              rewardText: '+15 XP · +5 эсс.',
            }],
            emptyText: 'Дополнительных задач на этом уровне не было.',
          },
          nextStep: {
            label: 'Быстрый апгрейд готов',
            description: 'Фрея: изучи следующий доступный узел в разделе «Навыки».',
            ctaText: 'Primary CTA: В мастерскую',
          },
        },
      });
    });

    await expect(page.locator('#result-overlay')).toBeVisible();
    await expect(page.locator('[data-postbattle-card="growth"]')).toContainText('Фрея');
    await expect(page.locator('[data-postbattle-card="loot"]')).toContainText('Жезл восстановления');
    await expect(page.locator('[data-postbattle-card="objectives"]')).toContainText('Сначала убрать Лекаря');
    await expect(page.locator('[data-postbattle-card="next-step"]')).toContainText('Быстрый апгрейд готов');
    await expect(page.locator('.bstats-name')).toHaveCount(0);

    await page.keyboard.press('Space');
    await expect(page.locator('#result-overlay')).toBeVisible();

    await page.evaluate(() => {
      const button = [...document.querySelectorAll<HTMLButtonElement>('button')]
        .find((candidate) => candidate.textContent?.trim() === 'Статистика');
      button?.click();
    });
    await expect(page.locator('[data-postbattle-stats="true"]')).toContainText('Лира');
  });

  test('если после победы есть очко навыка, primary CTA ведёт в Мастерскую', async ({ page }) => {
    await navigateToBattle(page, {
      autoMode: true,
      nodeName: 'Дорога разбойников',
      saveData: unlockedProfileSave,
    });

    await forceVictory(page);

    await expect(page.locator('#result-btn')).toHaveText('В мастерскую');
    await page.evaluate(() => {
      (document.getElementById('result-btn') as HTMLButtonElement | null)?.click();
    });

    await expect(page.locator('[data-workshop-hero="true"]')).toBeVisible();
    await expect(page.locator('[data-workshop-hero="true"]')).toContainText('Лира');
    await expect(page.locator('[data-workshop-quick-path="true"]')).toContainText('Лира -> Навыки');
  });

  test('single loot из reward pipeline показывается как auto-granted без выбора', async ({ page }) => {
    await fastGoto(page);
    await dismissTitleScreen(page);

    await page.evaluate(async () => {
      const [
        { showPostBattleOverlay },
        { buildBattleSummary },
        { getEquipmentItem },
        {
          applyPostBattleRewardPlan,
          buildPostBattleRewardPlan,
          buildRewardSummaryViewModel,
        },
      ] = await Promise.all([
        // @ts-expect-error browser-side Vite source import
        import('/src/ui/postBattleOverlay.ts'),
        // @ts-expect-error browser-side Vite source import
        import('/src/core/battleSummary.ts'),
        // @ts-expect-error browser-side Vite source import
        import('/src/core/equipment.ts'),
        // @ts-expect-error browser-side Vite source import
        import('/src/core/postBattleRewards.ts'),
      ]);
      const item = getEquipmentItem('hunter_bow');
      const summary = buildBattleSummary({
        outcome: 'victory',
        runMode: 'story',
        levelId: 1,
        nodeId: 's1',
        battleLabel: 'Трофейный бой',
        skipped: false,
        elapsedSec: 18,
        partyHp: { current: 200, max: 200 },
        manualInputUsed: true,
        wonWithoutInput: false,
        objectives: [],
        entityStats: [],
        resultLabel: 'Победа',
        replayAvailable: false,
        calculationTraces: [],
      });
      const plan = buildPostBattleRewardPlan({
        battleSummary: summary,
        levelReward: { levelId: 1, xpReward: 50, essenceReward: 10, objectives: [] },
        profileSnapshot: { participantCharIds: ['archer'], automationUnlockedBefore: false },
        lootCandidates: [item],
      });
      const result = applyPostBattleRewardPlan(plan, {
        addEssence: () => {},
        addXp: () => false,
        levelUp: () => null,
        getCharacterDef: () => null,
        unlockAutomation: () => false,
        getToUnlock: () => [],
        unlockCharacter: () => {},
        addItem: (itemId: string) => {
          (window as Window & { __AUTO_GRANTED_LOOT__?: string[] }).__AUTO_GRANTED_LOOT__ = [
            ...((window as Window & { __AUTO_GRANTED_LOOT__?: string[] }).__AUTO_GRANTED_LOOT__ ?? []),
            itemId,
          ];
          return true;
        },
      });
      void showPostBattleOverlay({
        viewModel: buildRewardSummaryViewModel(plan, result, {
          primaryLabel: 'К следующему бою',
          summaryLines: [],
        }),
      });
    });

    await expect(page.locator('[data-postbattle-card="loot"]')).toContainText('Охотничий лук');
    await expect(page.locator('[data-loot-card="hunter_bow"]')).toHaveCount(0);
    await expect.poll(async () => page.evaluate(() =>
      (window as Window & { __AUTO_GRANTED_LOOT__?: string[] }).__AUTO_GRANTED_LOOT__,
    )).toEqual(['hunter_bow']);
  });
});
