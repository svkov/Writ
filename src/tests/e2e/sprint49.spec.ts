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

const v3ParallelScript = {
  version: 3 as const,
  targetPriorities: [
    { id: 'p-any', enabled: true, label: 'P1: любой враг', selector: { type: 'target_priority' as const, value: 'any' as const } },
  ],
  rules: [
    {
      id: 'basic-attack',
      enabled: true,
      label: 'Бить выбранную цель',
      condition: { subject: 'current_enemy' as const, predicate: 'exists' as const, param: null },
      action: { type: 'attack' as const, param: null },
    },
    {
      id: 'wait-fallback',
      enabled: true,
      label: 'Подождать если атака занята',
      condition: { subject: 'current_enemy' as const, predicate: 'exists' as const, param: null },
      action: { type: 'wait' as const, param: null },
    },
  ],
};

const legacyV1Script = {
  version: 1 as const,
  rules: [
    {
      id: 'legacy-focus',
      enabled: true,
      condition: { subject: 'any_enemy' as const, predicate: 'has_class' as const, param: { type: 'enemy_class', value: 'support' } },
      action: { type: 'switch_target' as const, param: { type: 'enemy_class', value: 'support' } },
    },
    {
      id: 'legacy-attack',
      enabled: true,
      condition: { subject: 'current_enemy' as const, predicate: 'exists' as const, param: null },
      action: { type: 'attack' as const, param: null },
    },
  ],
};

test.describe('Sprint 49 — parallel default rule semantics', () => {
  test('v3 flow shows matched rules, one fired action and rejected candidate reason', async ({ page }) => {
    await loadBattleDirect(page, {
      levelId: 3,
      nodeName: 'Sprint 49 arbitration',
      rulesByCharId: { archer: v3ParallelScript },
    });

    const explanation = page.locator('#battle-script-flow [data-flow-explanation="true"]');
    await expect(explanation).toBeVisible();
    await expect(page.locator('#battle-script-flow [data-compat-flow="true"]')).toHaveCount(0);

    await expect.poll(async () => page.evaluate(async () => {
      const [{ ecs }, { scriptEngine }] = await Promise.all([
        // @ts-expect-error browser-side Vite source import
        import('/src/core/ecs.ts'),
        // @ts-expect-error browser-side Vite source import
        import('/src/core/scriptEngine.ts'),
      ]);
      const archer = ecs.getEntities().find((entity: { components: Map<string, { charId?: string }> }) =>
        entity.components.get('charId')?.charId === 'archer',
      );
      const state = archer ? scriptEngine.getLastEvaluationDebug(archer.id) : null;
      return {
        matched: state?.matchedRuleIds.length ?? 0,
        fired: state?.selectedAction?.ruleId ?? null,
        rejected: state?.rejectedCandidates.length ?? 0,
      };
    }), { timeout: 10000 }).toEqual({
      matched: 2,
      fired: expect.any(String),
      rejected: 1,
    });

    await expect.poll(async () => explanation.textContent(), { timeout: 10000 }).toContain('Подошли: 2');
    await expect(explanation).toContainText('Отклонено: 1');
    await expect(page.locator('#battle-script-flow .flow-reject-note').filter({
      hasText: /есть действие выше рангом|базовая атака восстанавливается|несколько действий подходят/,
    }).first()).toBeVisible();

    const flowSizing = await page.locator('#battle-script-flow').evaluate((flow) => {
      const explanationEl = flow.querySelector<HTMLElement>('[data-flow-explanation="true"]');
      const rejectedList = flow.querySelector<HTMLElement>('[data-flow-rejected-list]');
      const rejectNotes = [...flow.querySelectorAll<HTMLElement>('.flow-reject-note')];
      return {
        explanationMinHeight: explanationEl ? window.getComputedStyle(explanationEl).minHeight : '',
        rejectedListMinHeight: rejectedList ? window.getComputedStyle(rejectedList).minHeight : '',
        rejectNoteMinHeights: rejectNotes.map(note => window.getComputedStyle(note).minHeight),
      };
    });
    expect(flowSizing.explanationMinHeight).toBe('116px');
    expect(flowSizing.rejectedListMinHeight).toBe('40px');
    expect(flowSizing.rejectNoteMinHeights.every(height => height === '28px')).toBe(true);
  });

  test('new default script persists as v3 in existing script-library key across reload', async ({ page }) => {
    await addStorageInitScript(page, {
      noTrack: true,
      roster: { ...unlockedProfileSave, skillAutomationLessonSeen: true },
    }, { sessionOnceKey: '__sprint49_seeded' });

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');
    await page.locator('.tab-btn[data-tab="script"]').click();
    await startBattleFromPreparation(page, { autoMode: true });

    await expect.poll(async () => page.evaluate((keys) => {
      const raw = localStorage.getItem(keys.scriptLibrary);
      return raw ? JSON.parse(raw).archer?.presets?.[0]?.script?.version ?? null : null;
    }, e2eStorageKeys)).toBe(3);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');
    await page.locator('.tab-btn[data-tab="script"]').click();

    await expect.poll(async () => page.evaluate((keys) => {
      const raw = localStorage.getItem(keys.scriptLibrary);
      return raw ? JSON.parse(raw).archer?.presets?.[0]?.script?.version ?? null : null;
    }, e2eStorageKeys)).toBe(3);
  });

  test('v1 script remains compat and shows migration preview without silent migration', async ({ page }) => {
    await addStorageInitScript(page, {
      noTrack: true,
      roster: { ...unlockedProfileSave, skillAutomationLessonSeen: true },
      scriptLibrary: {
        archer: {
          active: 'default',
          presets: [{ id: 'default', name: 'Основной', script: legacyV1Script }],
        },
      },
    });

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');
    await page.locator('.tab-btn[data-tab="script"]').click();

    await expect(page.locator('[data-legacy-compat="true"]')).toContainText('СТАРЫЙ ФОРМАТ v1');
    await expect(page.locator('[data-migration-preview="true"]')).toContainText('Новый формат');
    await expect.poll(async () => page.evaluate((keys) => {
      const raw = localStorage.getItem(keys.scriptLibrary);
      return raw ? JSON.parse(raw).archer.presets[0].script.version : null;
    }, e2eStorageKeys)).toBe(1);
  });
});
