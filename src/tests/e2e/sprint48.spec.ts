import { expect, test } from 'playwright/test';
import {
  loadBattleDirect,
  openPreparation,
  unlockedProfileSave,
  waitForAppReady,
  waitForWorldMap,
} from './helpers';

function saveWith(overrides: Record<string, unknown> = {}) {
  return {
    ...unlockedProfileSave,
    ...overrides,
  };
}

function saveWithHealer(overrides: Record<string, unknown> = {}) {
  return {
    ...unlockedProfileSave,
    ...overrides,
    states: unlockedProfileSave.states.map(state =>
      state.id === 'healer' ? { ...state, unlocked: true } : state,
    ),
  };
}

const staleLabelScript = {
  version: 2 as const,
  targetPriorities: [
    { id: 'p1', enabled: true, label: 'P1: любой враг', selector: { type: 'target_priority' as const, value: 'any' as const } },
  ],
  rules: [
    {
      id: 'attack',
      enabled: true,
      condition: { subject: 'current_enemy' as const, predicate: 'exists' as const, param: null },
      action: { type: 'attack' as const, param: null },
    },
  ],
};

test.describe('Sprint 48 — UI/onboarding cleanup', () => {
  test('visible hotkey copy has no stale hero or bottom-tab labels', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('__noTrack', '1');
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
    }, saveWith({ skillAutomationLessonSeen: true }));

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');

    await expect(page.locator('#battle-hotkey-hint')).toContainText('1-5 — герои');
    await expect(page.locator('#battle-hotkey-hint')).toContainText('Q-T — приёмы');
    await expect(page.locator('.tab-btn[data-tab="skills"]')).toHaveAttribute('data-text-id', 'shell.tab.skills');
    await expect(page.locator('.tab-btn[data-tab="script"]')).toHaveAttribute('data-text-id', 'shell.tab.script');
    await expect(page.locator('.tab-btn[data-tab="party"]')).toHaveAttribute('data-text-id', 'shell.tab.party');

    const visibleText = await page.evaluate(() => document.body.innerText);
    expect(visibleText).not.toContain('Z/X');
    expect(visibleText).not.toContain('Q/W/E');
    expect(visibleText).not.toContain('Q —');
    expect(visibleText).not.toContain('W —');
    expect(visibleText).not.toContain('E —');
    expect(visibleText).not.toMatch(/arbitration/i);
    expect(visibleText).not.toMatch(/resolver/i);
    expect(visibleText).not.toMatch(/\bv3\b/i);
  });

  test('first automation overlay guides to script tab and completes on real skill rule', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('__noTrack', '1');
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
    }, saveWith({ skillAutomationLessonSeen: false }));

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');

    const overlay = page.locator('[data-skill-automation-lesson="true"]');
    await expect(overlay).toBeVisible();
    await expect(overlay.locator('[data-lesson-dim]')).toBeVisible();
    await expect(overlay.locator('[data-skill-automation-step="tab"]')).toBeVisible();
    await overlay.locator('[data-open-script-tab]').click();

    const ruleRow = page.locator('#tab-script .rule-row').first();
    await expect(ruleRow).toBeVisible();
    await ruleRow.locator('[data-control="condition-subject"]').selectOption('skill');
    await ruleRow.locator('[data-control="condition-param"]').selectOption('precise_shot');
    await expect(ruleRow.locator('[data-control="action-type"]')).toHaveValue('use_skill');
    await expect(ruleRow.locator('[data-control="action-param"]')).toHaveValue('precise_shot');

    await expect(page.locator('[data-skill-automation-complete-hint="true"]')).toContainText('Остальных героев');
    await expect.poll(async () => page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { roster } = await import('/src/core/roster.ts');
      return roster.hasSeenSkillAutomationLesson();
    })).toBe(true);
  });

  test('prep right panel is actions and objectives only', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('__noTrack', '1');
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
    }, saveWith({ skillAutomationLessonSeen: true }));

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');

    const rightPanel = page.locator('#battle-script-flow');
    await expect(rightPanel.locator('[data-prep-actions-panel="true"]')).toBeVisible();
    await expect(rightPanel.locator('[data-prep-back="true"]')).toHaveText('Назад');
    await expect(rightPanel.locator('[data-start-battle="true"]')).toHaveText('В бой');
    await expect(rightPanel.locator('[data-prep-objectives="true"]')).toBeVisible();
    await expect(rightPanel.locator('[data-hero-script-inspector]')).toHaveCount(0);
    await expect(rightPanel.locator('.script-priority-row')).toHaveCount(0);
    await expect(rightPanel).not.toContainText('ПРИОРИТЕТЫ ЦЕЛЕЙ');
    await expect(rightPanel).not.toContainText('ПРАВИЛА');
  });

  test('priority label refreshes after selector change and analyzer chips are content-width', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('__noTrack', '1');
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
      localStorage.setItem('automate_rpg_script_library_v1', JSON.stringify({
        archer: {
          active: 'default',
          presets: [{ id: 'default', name: 'Основной', script: staleLabelScript }],
        },
      }));
    }, saveWith({ skillAutomationLessonSeen: true }));

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');
    await page.locator('.tab-btn[data-tab="script"]').click();

    const priorityRow = page.locator('#tab-script [data-priority-row="1"]');
    await expect(priorityRow).toContainText('P1: любой враг');
    await priorityRow.locator('[data-control="priority-type"]').selectOption('enemy_class');
    await priorityRow.locator('[data-control="priority-value"]').selectOption('support');
    await expect(priorityRow).toContainText('P1: саппорт');
    await expect(priorityRow).not.toContainText('P1: любой враг');

    const ruleRow = page.locator('#tab-script .rule-row').first();
    await ruleRow.locator('[data-control="action-type"]').selectOption('use_skill');
    await ruleRow.locator('[data-control="action-param"]').selectOption('precise_shot');
    const chip = ruleRow.locator('[data-rule-suggestion-row="ready-condition-precise_shot"]');
    await expect(chip).toBeVisible();

    const widths = await chip.evaluate((element) => {
      const editor = document.getElementById('tab-script')!;
      return {
        chip: element.getBoundingClientRect().width,
        editor: editor.getBoundingClientRect().width,
      };
    });
    expect(widths.chip).toBeLessThan(widths.editor * 0.92);
  });

  test('script tab character selection syncs render highlight state in prep', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('__noTrack', '1');
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
    }, saveWithHealer({ skillAutomationLessonSeen: true }));

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');
    await page.locator('.tab-btn[data-tab="script"]').click();
    await page.locator('#char-tabs button', { hasText: 'Фрея' }).click();

    await expect.poll(async () => page.evaluate(async () => {
      const debug = (window as Window & {
        __AUTO_RPG_DEBUG__?: { getRenderSystem: () => { selectedAllyId: string | null } };
      }).__AUTO_RPG_DEBUG__;
      // @ts-expect-error browser-side Vite source import
      const { ecs } = await import('/src/core/ecs.ts');
      const healer = ecs.getEntities().find((entity: { components: Map<string, { charId?: string; side?: string }> }) =>
        entity.components.get('charId')?.charId === 'healer' &&
        entity.components.get('faction')?.side === 'player',
      );
      return debug?.getRenderSystem().selectedAllyId === healer?.id;
    })).toBe(true);
  });

  test('combat log is attached to bottom panel and collapsed by default', async ({ page }) => {
    await loadBattleDirect(page, {
      autoMode: false,
      saveData: saveWith({ skillAutomationLessonSeen: true }),
    });

    const log = page.locator('#combat-log-panel');
    await expect(log).toBeVisible();
    await expect(log.locator('#combat-log-toggle')).toContainText('развернуть');

    const state = await log.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return {
        parentId: element.parentElement?.id,
        height: Math.round(rect.height),
      };
    });
    expect(state.parentId).toBe('bottom-bar');
    expect(state.height).toBeLessThanOrEqual(50);
  });
});
