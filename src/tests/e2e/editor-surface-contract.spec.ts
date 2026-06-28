import { expect, test } from 'playwright/test';
import {
  addStorageInitScript,
  fastGoto,
  openPreparation,
  unlockedProfileSave,
  waitForAppReady,
  waitForWorldMap,
} from './helpers';

const skillOnlyScript = {
  version: 3,
  targetPriorities: [
    { id: 'p-any', enabled: true, selector: { type: 'target_priority', value: 'any' } },
  ],
  rules: [
    {
      id: 'skill-only',
      enabled: true,
      condition: { subject: 'current_enemy', predicate: 'exists', param: null },
      action: { type: 'use_skill', param: { type: 'skill_id', value: 'precise_shot' } },
    },
  ],
} as const;

const attackFallbackScript = {
  version: 3,
  targetPriorities: [
    { id: 'p-any', enabled: true, selector: { type: 'target_priority', value: 'any' } },
  ],
  rules: [
    {
      id: 'attack-fallback',
      enabled: true,
      condition: { subject: 'current_enemy', predicate: 'exists', param: null },
      action: { type: 'attack', param: null },
    },
  ],
} as const;

test.describe('Sprint 63 — editor surface contract', () => {
  test('pre-unlock Workshop shows locked Script surface without editable controls', async ({ page }) => {
    await addStorageInitScript(page, {
      roster: { ...unlockedProfileSave, automationUnlocked: false },
      noTrack: true,
    });
    await fastGoto(page);

    await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { showWorkshopScreen } = await import('/src/ui/workshopScreen.ts');
      void showWorkshopScreen({ initialSection: 'script' });
    });

    const scriptTab = page.locator('[data-workshop-tab="script"]');
    await expect(scriptTab).toHaveAttribute('data-workshop-tab-locked', 'true');
    await expect(page.locator('[data-workshop-script-locked="true"]')).toBeVisible();
    await expect(page.locator('[data-workshop-script="true"]')).toHaveCount(0);
    await expect(page.locator('.rule-row')).toHaveCount(0);
    await expect(page.locator('.script-priority-row')).toHaveCount(0);
    await expect(page.locator('[data-workshop-add-rule="true"]')).toHaveCount(0);

    const lockedCopy = await page.locator('[data-workshop-script-locked="true"]').textContent();
    expect(lockedCopy ?? '').toMatch(/скрипт/i);
    expect(lockedCopy ?? '').not.toMatch(/archer|precise_shot|rule_|skill_/);
  });

  test('prep and Workshop edit the same active script immediately', async ({ page }) => {
    await addStorageInitScript(page, { roster: unlockedProfileSave, noTrack: true });

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');

    await page.locator('.tab-btn[data-tab="script"]').click();
    const prepEditor = page.locator('#tab-script');
    await prepEditor.locator('[data-priority-row="1"] [data-control="priority-type"]').selectOption('target_priority');
    await prepEditor.locator('[data-priority-row="1"] [data-control="priority-value"]').selectOption('highest_hp');

    await expect.poll(async () => page.evaluate(() => {
      const raw = localStorage.getItem('automate_rpg_script_library_v1');
      return raw ? JSON.parse(raw).archer.presets[0].script.targetPriorities[0].selector.value : null;
    })).toBe('highest_hp');

    await page.locator('[data-prep-workshop="true"]').click();
    await page.locator('[data-workshop-tab="script"]').click();
    const workshop = page.locator('[data-workshop-script="true"] ~ div');
    await expect(workshop.locator('[data-priority-row="1"] [data-control="priority-value"]')).toHaveValue('highest_hp');

    const workshopRule = workshop.locator('.rule-row').first();
    await workshopRule.locator('[data-control="action-type"]').selectOption('use_skill');
    await workshopRule.locator('[data-control="action-param"]').selectOption('precise_shot');
    await page.getByRole('button', { name: '← К арене' }).click();

    await page.locator('.tab-btn[data-tab="script"]').click();
    await expect(prepEditor.locator('.rule-row').first().locator('[data-control="action-type"]')).toHaveValue('use_skill');
    await expect(prepEditor.locator('.rule-row').first().locator('[data-control="action-param"]')).toHaveValue('precise_shot');
  });

  test('Workshop mirrors prep autogrow for skill-ready condition immediately', async ({ page }) => {
    await addStorageInitScript(page, {
      roster: unlockedProfileSave,
      scriptLibrary: {
        archer: {
          active: 'default',
          presets: [{ id: 'default', name: 'Основной', script: attackFallbackScript }],
        },
      },
      noTrack: true,
    });

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');
    await page.locator('[data-prep-workshop="true"]').click();
    await page.locator('[data-workshop-tab="script"]').click();

    const workshop = page.locator('[data-workshop-script="true"] ~ div');
    let workshopRule = workshop.locator('.rule-row').first();
    await expect(workshopRule.locator('[data-control="action-type"]')).toHaveValue('attack');

    await workshopRule.locator('[data-control="condition-subject"]').selectOption('skill');
    workshopRule = workshop.locator('.rule-row').first();
    await workshopRule.locator('[data-control="condition-param"]').selectOption('precise_shot');

    workshopRule = workshop.locator('.rule-row').first();
    await expect(workshopRule.locator('[data-control="condition-param"]')).toHaveValue('precise_shot');
    await expect(workshopRule.locator('[data-control="action-type"]')).toHaveValue('use_skill');
    await expect(workshopRule.locator('[data-control="action-param"]')).toHaveValue('precise_shot');
  });

  test('analyzer warning and quick-fix are rendered through the same controls in prep and Workshop', async ({ page }) => {
    await addStorageInitScript(page, {
      roster: unlockedProfileSave,
      scriptLibrary: {
        archer: {
          active: 'default',
          presets: [{ id: 'default', name: 'Основной', script: skillOnlyScript }],
        },
      },
      noTrack: true,
    });

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');

    await page.locator('.tab-btn[data-tab="script"]').click();
    const prepWarning = page.locator('#tab-script [data-rule-warning="v3-missing-attack-fallback"]');
    await expect(prepWarning).toBeVisible();
    await expect(page.locator('#tab-script [data-rule-warning-apply="v3-missing-attack-fallback"]')).toBeVisible();

    await page.locator('[data-prep-workshop="true"]').click();
    await page.locator('[data-workshop-tab="script"]').click();
    const workshopWarning = page.locator('[data-workshop-script="true"] ~ div [data-rule-warning="v3-missing-attack-fallback"]');
    await expect(workshopWarning).toBeVisible();
    const workshopQuickFix = page.locator('[data-workshop-script="true"] ~ div [data-rule-warning-apply="v3-missing-attack-fallback"]');
    await expect(workshopQuickFix).toBeVisible();
    await workshopQuickFix.click();
    await expect(workshopWarning).toHaveCount(0);
  });
});
