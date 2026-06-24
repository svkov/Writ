import { expect, test } from 'playwright/test';
import {
  openPreparation,
  startBattleFromPreparation,
  unlockedProfileSave,
  waitForAppReady,
  waitForWorldMap,
} from './helpers';

test.describe('Sprint 45 — first skill automation without presets', () => {
  test('игрок собирает skill-ready -> use-skill rule и видит срабатывание в flow', async ({ page }) => {
    await page.addInitScript((saveData) => {
      const save = {
        ...saveData,
        firstEditorTutorialSeen: false,
        skillAutomationLessonSeen: false,
      };
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(save));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');

    const lesson = page.locator('[data-skill-automation-lesson="true"]');
    await expect(lesson).toBeVisible();
    await expect(lesson.locator('[data-skill-automation-step="tab"]')).toBeVisible();
    await lesson.locator('[data-open-script-tab]').click();

    const ruleRow = page.locator('#tab-script .rule-row').first();
    await ruleRow.locator('[data-control="condition-subject"]').selectOption('skill');
    await ruleRow.locator('[data-control="condition-param"]').selectOption('precise_shot');

    await expect(ruleRow.locator('[data-control="action-type"]')).toHaveValue('use_skill');
    await expect(ruleRow.locator('[data-control="action-param"]')).toHaveValue('precise_shot');
    await expect(page.locator('[data-skill-automation-complete-hint="true"]')).toBeVisible();

    await startBattleFromPreparation(page, { autoMode: true });

    await page.waitForFunction(
      () => {
        const rules = document.querySelectorAll<HTMLElement>('#battle-script-flow .flow-rule');
        return [...rules].some(rule => {
          const act = rule.querySelector<HTMLElement>('.flow-act');
          return act?.style.borderColor === 'rgb(39, 174, 96)';
        });
      },
      { timeout: 10000 },
    );

    const lessonSeen = await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { roster } = await import('/src/core/roster.ts');
      return roster.hasSeenSkillAutomationLesson();
    });
    expect(lessonSeen).toBe(true);
  });
});
