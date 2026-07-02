import { expect, test } from 'playwright/test';
import {
  addStorageInitScript,
  e2eStorageKeys,
  loadBattleDirect,
  openPreparation,
  startBattleFromPreparation,
  unlockedProfileSave,
  waitForAppReady,
  waitForWorldMap,
} from './helpers';

const firstOrderScript = {
  version: 3 as const,
  targetPriorities: [{
    id: 'p-any',
    enabled: true,
    label: 'P1: любой враг',
    selector: { type: 'target_priority' as const, value: 'any' as const },
  }],
  rules: [{
    id: 'first-order',
    enabled: true,
    label: 'Если враг жив -> атаковать',
    condition: { subject: 'any_enemy' as const, predicate: 'exists' as const, param: null },
    action: { type: 'attack' as const, param: null },
  }],
};

function automationSave(overrides: Record<string, unknown> = {}) {
  return {
    ...unlockedProfileSave,
    firstOrderConfirmed: true,
    skillAutomationLessonSeen: true,
    firstEditorTutorialSeen: true,
    ...overrides,
  };
}

test.describe('Sprint 78 — automation-first onboarding', () => {
  test('L1: после ручной атаки игрок подтверждает первый persisted приказ', async ({ page }) => {
    await loadBattleDirect(page, {
      autoMode: false,
      levelId: 1,
      nodeName: 'Дорога разбойников',
      nodeId: 's1',
      saveData: {
        ...unlockedProfileSave,
        automationUnlocked: false,
        firstAutoWinShown: false,
      },
      rulesByCharId: { archer: firstOrderScript },
    });

    await expect(page.locator('#battle-hotkey-hint')).not.toContainText('1-5');
    await page.keyboard.press('Space');

    const lesson = page.locator('[data-first-order-lesson="true"]');
    await expect(lesson).toBeVisible();
    await expect(lesson.locator('[data-first-order-dim="true"]')).toHaveCount(4);
    await expect(page.locator('#battle-script-panel')).toHaveClass(/tutorial-spotlight-target/);

    await lesson.locator('[data-confirm-first-order]').click();
    await expect(lesson).toHaveCount(0);

    const state = await page.evaluate(async (keys) => {
      // @ts-expect-error browser-side Vite source import
      const { roster } = await import('/src/core/roster.ts');
      // @ts-expect-error browser-side Vite source import
      const { scriptEngine } = await import('/src/core/scriptEngine.ts');
      // @ts-expect-error browser-side Vite source import
      const { battleSystem } = await import('/src/core/battleSystem.ts');
      return {
        automationUnlocked: roster.isAutomationUnlocked(),
        firstOrderConfirmed: roster.hasConfirmedFirstOrder(),
        scriptRunning: scriptEngine.isRunning(),
        manualInputUsed: battleSystem.getBattleResultFlags().manualInputUsed,
        storedScript: localStorage.getItem(keys.scriptLibrary),
      };
    }, e2eStorageKeys);

    expect(state).toMatchObject({
      automationUnlocked: true,
      firstOrderConfirmed: true,
      scriptRunning: true,
      manualInputUsed: true,
    });
    expect(state.storedScript).toContain('Если враг жив -> атаковать');
  });

  test('L2: priority tutorial требует поставить Лекаря первым', async ({ page }) => {
    await addStorageInitScript(page, {
      roster: automationSave({
        targetPriorityLessonSeen: false,
      }),
      worldMap: {
        nodes: {
          s1: 'completed',
          s2: 'available',
        },
      },
      scriptLibrary: {
        archer: { active: 'default', presets: [{ id: 'default', name: 'Основной', script: firstOrderScript }] },
      },
    });

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Лагерь с лекарем');

    const lesson = page.locator('[data-skill-automation-lesson="true"]');
    await expect(lesson).toBeVisible();
    await expect(lesson.locator('[data-skill-automation-kind="priority"]')).toBeVisible();
    await lesson.locator('[data-open-script-tab]').click();

    const priority = page.locator('#priority-summary .script-priority-row').first();
    await expect(priority).toHaveClass(/tutorial-spotlight-target/);
    await priority.locator('[data-control="priority-type"]').selectOption('enemy_class');
    await priority.locator('[data-control="priority-value"]').selectOption('support');

    await expect(page.locator('[data-skill-automation-complete-hint="true"]')).toBeVisible();
    const seen = await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { roster } = await import('/src/core/roster.ts');
      return roster.hasSeenTargetPriorityLesson();
    });
    expect(seen).toBe(true);

    await startBattleFromPreparation(page, { autoMode: true });
    await page.waitForFunction(() => {
      const line = document.querySelector<HTMLElement>('[data-flow-priority-explanation]');
      return line?.textContent?.includes('Лекарь') ?? false;
    }, { timeout: 12000 });
  });

  test('L3: heal tutorial закрывается только после reactive heal rule', async ({ page }) => {
    const save = automationSave({
      targetPriorityLessonSeen: true,
      reactiveHealLessonSeen: false,
    });
    save.states = save.states.map((state) =>
      state.id === 'healer' ? { ...state, unlocked: true } : state,
    );

    await addStorageInitScript(page, {
      roster: save,
      worldMap: {
        nodes: {
          s1: 'completed',
          s2: 'completed',
          side1: 'available',
          s3: 'available',
        },
      },
      scriptLibrary: {
        archer: { active: 'default', presets: [{ id: 'default', name: 'Основной', script: firstOrderScript }] },
      },
    });

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Логово громил');

    const lesson = page.locator('[data-skill-automation-lesson="true"]');
    await expect(lesson).toBeVisible();
    await expect(lesson.locator('[data-skill-automation-kind="heal"]')).toBeVisible();
    await lesson.locator('[data-open-script-tab]').click();
    await page.locator('#char-tabs button', { hasText: 'Фрея' }).click();
    await lesson.locator('[data-add-skill-rule]').click();

    const rule = page.locator('#tab-script .rule-row').first();
    await rule.locator('[data-control="condition-subject"]').selectOption('ally');
    await rule.locator('[data-control="condition-param"]').selectOption('50');
    await rule.locator('[data-control="action-type"]').selectOption('use_skill');
    await rule.locator('[data-control="action-param"]').selectOption('ally_heal');

    await expect(page.locator('[data-skill-automation-complete-hint="true"]')).toBeVisible();
    const seen = await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { roster } = await import('/src/core/roster.ts');
      return roster.hasSeenReactiveHealLesson();
    });
    expect(seen).toBe(true);
  });
});
