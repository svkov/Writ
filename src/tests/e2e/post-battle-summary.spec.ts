import { expect, test, type Page } from 'playwright/test';
import {
  dismissTitleScreen,
  fastGoto,
  forceVictory,
  navigateToBattle,
  unlockedProfileSave,
} from './helpers';

async function pressPostBattleConfirm(page: Page, key: 'Space' | 'Enter' = 'Space') {
  await page.waitForTimeout(950);
  await page.keyboard.press(key);
}

async function pressPostBattleConfirmEarly(page: Page, key: 'Space' | 'Enter' = 'Space') {
  await page.keyboard.press(key);
}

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
          summaryLines: ['P1: Лекарь', 'Подсказка: после победы у Фреи есть очко умения.'],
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
            levelUpLines: ['Фрея: Ур. 2 · +8 Здоровье · +0.5 Урон · +0.5 Защита · +1 очко умений'],
            unlockedCharLines: [],
            partyRows: [{
              characterId: 'healer',
              characterName: 'Фрея',
              xpAwarded: 65,
              levelBefore: 1,
              levelAfter: 2,
              xpBefore: 40,
              xpAfter: 5,
              xpToNextBefore: 100,
              xpToNextAfter: 282,
              levelUpText: 'Ур. 2 · +8 Здоровье · +0.5 Урон · +0.5 Защита · +1 очко умений',
            }],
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
            label: 'В Мастерской есть действия',
            description: 'В Мастерской доступно действий: 2. Выбери усиление сам.',
            ctaText: 'Дальше: В мастерскую',
          },
          slides: [
            { id: 'growth', title: 'Рост отряда', critical: true },
            { id: 'loot', title: 'Выбор трофея', critical: true },
            { id: 'summary', title: 'Итоги и следующий шаг', critical: false },
          ],
        },
      });
    });

    await expect(page.locator('#result-overlay')).toBeVisible();
    await expect(page.locator('#result-detail[data-postbattle-slide="growth"]')).toContainText('Фрея');
    await expect(page.locator('[data-character-preview="healer"]')).toBeVisible();
    await expect(page.locator('[data-postbattle-card="loot"]')).toHaveCount(0);
    await expect(page.locator('.bstats-name')).toHaveCount(0);

    await pressPostBattleConfirmEarly(page, 'Space');
    await expect(page.locator('#result-detail[data-postbattle-slide="growth"]')).toBeVisible();
    await expect(page.locator('#result-box')).toHaveAttribute('data-postbattle-animation-accelerated', 'true');

    await pressPostBattleConfirm(page, 'Space');
    await expect(page.locator('#result-overlay')).toBeVisible();
    await expect(page.locator('#result-detail[data-postbattle-slide="loot"]')).toContainText('Жезл восстановления');
    await expect(page.locator('#result-detail[data-postbattle-slide="summary"]')).toHaveCount(0);

    await pressPostBattleConfirm(page, 'Enter');
    await expect(page.locator('#result-overlay')).toBeVisible();
    await expect(page.locator('#result-detail[data-postbattle-slide="summary"]')).toBeVisible();
    await expect(page.locator('[data-postbattle-card="objectives"]')).toContainText('Сначала убрать Лекаря');
    await expect(page.locator('[data-postbattle-card="next-step"]')).toContainText('В Мастерской есть действия');

    await page.evaluate(() => {
      const button = [...document.querySelectorAll<HTMLButtonElement>('button')]
        .find((candidate) => candidate.textContent?.trim() === 'Статистика');
      button?.click();
    });
    await expect(page.locator('[data-postbattle-stats="true"]')).toContainText('Лира');
  });

  test('если после победы есть действия, primary CTA ведёт в Мастерскую без deep-link рекомендации', async ({ page }) => {
    await navigateToBattle(page, {
      autoMode: true,
      nodeName: 'Дорога разбойников',
      saveData: unlockedProfileSave,
    });

    await forceVictory(page);

    await expect(page.locator('#result-detail[data-postbattle-slide="growth"]')).toBeVisible();
    await pressPostBattleConfirm(page, 'Space');
    await expect(page.locator('#result-detail[data-postbattle-slide="summary"]')).toBeVisible();
    await expect(page.locator('#result-btn')).toHaveText('В мастерскую');
    await expect(page.locator('[data-postbattle-card="next-step"]')).toContainText('В Мастерской есть действия');
    await expect(page.locator('[data-postbattle-card="next-step"]')).not.toContainText('Лира -> Умения');
    await page.evaluate(() => {
      (document.getElementById('result-btn') as HTMLButtonElement | null)?.click();
    });

    await expect(page.locator('[data-workshop-hero="true"]')).toBeVisible();
    await expect(page.locator('[data-workshop-hero="true"]')).toContainText('Лира');
    await expect(page.locator('[data-workshop-quick-path="true"]')).toHaveCount(0);
    await expect(page.locator('[data-workshop-actionable-section="true"]')).toHaveCount(0);
    await expect(page.locator('[data-workshop-attention-section="skills"]')).toContainText('Умения');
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
        getCharacterProgress: () => ({ level: 1, xp: 0, xpToNext: 100 }),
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

    await expect(page.locator('#result-detail[data-postbattle-slide="growth"]')).toBeVisible();
    await pressPostBattleConfirm(page, 'Space');
    await expect(page.locator('#result-detail[data-postbattle-slide="loot"]')).toContainText('Охотничий лук');
    await expect(page.locator('#result-detail[data-postbattle-slide="loot"]')).toContainText('Подходит: Стрелок');
    await expect(page.locator('[data-loot-card="hunter_bow"]')).toHaveCount(0);
    await expect(page.locator('[data-loot-granted-card="hunter_bow"]')).toHaveCount(1);
    await expect.poll(async () => page.evaluate(() =>
      (window as Window & { __AUTO_GRANTED_LOOT__?: string[] }).__AUTO_GRANTED_LOOT__,
    )).toEqual(['hunter_bow']);
  });
});
