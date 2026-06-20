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
        outcome: 'victory',
        battleLabel: 'Итоговый бой',
        elapsedSec: 37,
        primaryLabel: 'В мастерскую',
        summaryLines: ['P1: Лекарь', 'Подсказка: после победы у Фреи есть очко навыка.'],
        objectives: [{
          id: 'focus_healer',
          description: 'Сначала убрать Лекаря',
          status: 'completed',
          xpBonus: 15,
          essenceBonus: 5,
        }],
        rewards: { xp: 50, xpBonus: 15, essence: 10, essenceBonus: 5 },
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
          automationUnlocked: false,
          levelUps: [{
            characterName: 'Фрея',
            newLevel: 2,
            hpGain: 8,
            atkGain: 0.5,
            defGain: 0.5,
          }],
          unlockedChars: [],
        },
        lootItems: [getEquipmentItem('restoration_wand')].filter(Boolean),
        nextStep: {
          label: 'Быстрый апгрейд готов',
          description: 'Фрея: изучи следующий доступный узел в разделе «Навыки».',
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
});
