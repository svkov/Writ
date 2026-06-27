import { expect, test } from 'playwright/test';
import {
  openPreparation,
  startBattleFromPreparation,
  unlockedProfileSave,
  waitForAppReady,
  waitForWorldMap,
} from './helpers';

test.describe('Sprint 56 text copy registry surfaces', () => {
  test('editor diagnostics and battle flow expose stable text hooks', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('__noTrack', '1');
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify({
        ...saveData,
        skillAutomationLessonSeen: true,
      }));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');
    await page.locator('.tab-btn[data-tab="script"]').click();

    await expect(page.locator('#tab-script [data-text-id="editor.node.title"]')).toBeVisible();
    await expect(page.locator('#tab-script [data-text-id="editor.node.viewList"]')).toBeVisible();
    await expect(page.locator('#tab-script [data-text-id="editor.node.viewFlow"]')).toBeVisible();
    await expect(page.locator('#add-rule-btn[data-text-id="editor.node.addRule"]')).toBeVisible();

    const ruleRow = page.locator('#tab-script .rule-row').first();
    await ruleRow.locator('[data-control="action-type"]').selectOption('use_skill');
    await ruleRow.locator('[data-control="action-param"]').selectOption('precise_shot');

    await expect(ruleRow.locator('[data-rule-warning="v3-use-skill-without-ready-precise_shot"]')).toBeVisible();
    await expect(ruleRow.locator('[data-rule-suggestion-row="ready-condition-precise_shot"]')).toBeVisible();
    await expect(ruleRow.locator('[data-rule-suggestion="ready-condition-precise_shot"]')).toBeVisible();

    await startBattleFromPreparation(page, { autoMode: true });

    const flow = page.locator('#battle-script-flow [data-flow-explanation="true"]');
    await expect(flow).toBeVisible();
    await expect(flow.locator('[data-flow-priority-explanation]')).toBeVisible();
    await expect(flow.locator('[data-flow-rule-explanation]')).toBeVisible();
    await expect(page.locator('#battle-hotkey-hint')).toContainText('Q-T — приёмы');

    const visibleText = await page.evaluate(() => document.body.innerText);
    expect(visibleText).not.toMatch(/arbitration/i);
    expect(visibleText).not.toMatch(/resolver/i);
    expect(visibleText).not.toMatch(/\bv3\b/i);
  });
});
