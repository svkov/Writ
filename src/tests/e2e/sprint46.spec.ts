import { expect, test } from 'playwright/test';
import {
  loadBattleDirect,
  openPreparation,
  unlockedProfileSave,
  waitForAppReady,
  waitForWorldMap,
} from './helpers';

const v2PriorityScript = {
  version: 2 as const,
  targetPriorities: [
    { id: 'p-healer', enabled: true, label: 'P1: Лекарь', selector: { type: 'enemy_class' as const, value: 'support' as const } },
    { id: 'p-any', enabled: true, label: 'P2: любой враг', selector: { type: 'target_priority' as const, value: 'any' as const } },
  ],
  rules: [
    {
      id: 'skill-ready',
      enabled: true,
      label: 'Точный выстрел готов',
      condition: { subject: 'skill' as const, predicate: 'is_ready' as const, param: { type: 'skill_id', value: 'precise_shot' } },
      action: { type: 'use_skill' as const, param: { type: 'skill_id', value: 'precise_shot' } },
    },
    {
      id: 'basic-attack',
      enabled: true,
      label: 'Бить выбранную цель',
      condition: { subject: 'current_enemy' as const, predicate: 'exists' as const, param: null },
      action: { type: 'attack' as const, param: null },
    },
  ],
};

const legacyV1Script = {
  version: 1 as const,
  rules: [
    {
      id: 'legacy-focus-healer',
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

test.describe('Sprint 46 — target priorities and parallel-looking rules', () => {
  test('priority lesson teaches via main editor without magic right-panel action', async ({ page }) => {
    await page.addInitScript((saveData) => {
      const save = {
        ...saveData,
        firstEditorTutorialSeen: true,
        skillAutomationLessonSeen: true,
      };
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(save));
      localStorage.setItem('automate_rpg_worldmap_v1', JSON.stringify({
        nodes: {
          s1: 'completed',
          s2: 'available',
          side1: 'available',
          s3: 'locked',
          s4: 'locked',
          boss1: 'locked',
        },
      }));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Лагерь с лекарем');

    const inspector = page.locator('[data-prep-inspector-mode="auto"]');
    const lesson = inspector.locator('[data-target-priority-lesson="active"]');
    await expect(lesson).toBeVisible();
    await expect(lesson).toContainText('Лекарь');
    await expect(lesson).toContainText('Ожидаемая цель');
    await expect(lesson).toContainText('выше Громила');
    await expect(inspector.locator('[data-guided-add-healer-priority]')).toHaveCount(0);
    await expect(inspector.locator('[data-right-panel-editor-preview-only="true"]')).toBeVisible();

    await page.locator('.tab-btn[data-tab="script"]').click();
    const editor = page.locator('#tab-script');
    await expect(editor.locator('[data-priority-row="1"]')).toBeVisible();
    await editor.locator('[data-priority-row="1"] [data-control="priority-type"]').selectOption('enemy_class');
    await editor.locator('[data-priority-row="1"] [data-control="priority-value"]').selectOption('support');
    await editor.locator('[data-prep-add-priority="true"]').click();
    await editor.locator('[data-priority-row="2"] [data-control="priority-type"]').selectOption('enemy_class');
    await editor.locator('[data-priority-row="2"] [data-control="priority-value"]').selectOption('warrior');
    await expect(editor.locator('[data-priority-row="1"] [data-control="priority-value"]')).toHaveValue('support');
    await expect(editor.locator('[data-priority-row="2"] [data-control="priority-value"]')).toHaveValue('warrior');

    await expect(inspector.locator('[data-action-card]')).toHaveCount(0);

    const advanced = inspector.locator('[data-advanced-sequence="true"]');
    await expect(advanced).toBeVisible();
    await expect(advanced).not.toHaveAttribute('open', '');
    await advanced.locator('summary').click();
    await expect(advanced.locator('[data-open-advanced-sequence="archer"]')).toBeVisible();
    await expect(page.locator('#script-run-btn')).toHaveCount(0);
    await expect(page.locator('#tab-script')).not.toContainText('Запустить');
  });

  test('battle flow shows selected priority, target name and fired rule', async ({ page }) => {
    await loadBattleDirect(page, {
      levelId: 3,
      nodeName: 'Sprint 46 flow explanation',
      rulesByCharId: { archer: v2PriorityScript },
    });

    const explanation = page.locator('#battle-script-flow [data-flow-explanation="true"]');
    await expect(explanation).toBeVisible();
    await expect.poll(async () => explanation.textContent(), { timeout: 10000 }).toContain('P1: Лекарь');
    await expect(explanation).toContainText('Лекарь');
    await expect(explanation).toContainText('сработала карточка');
    await expect(explanation).toContainText('За тик выполняется только она');
  });

  test('legacy v1 and v2 scripts load without changing targeting behaviour', async ({ page }) => {
    await loadBattleDirect(page, {
      levelId: 3,
      nodeName: 'Sprint 46 legacy v1',
      rulesByCharId: { archer: legacyV1Script },
    });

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
      const targetId = archer?.components.get('target')?.targetId ?? null;
      return {
        version: archer ? scriptEngine.getEntityRules(archer.id).version : null,
        activeRuleId: archer ? scriptEngine.getActiveRuleId(archer.id) : null,
        targetName: targetId ? ecs.getEntity(targetId)?.components.get('name')?.name ?? null : null,
      };
    }), { timeout: 10000 }).toEqual({
      version: 1,
      activeRuleId: 'legacy-attack',
      targetName: 'Лекарь',
    });

    await loadBattleDirect(page, {
      levelId: 3,
      nodeName: 'Sprint 46 v2',
      rulesByCharId: { archer: v2PriorityScript },
    });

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
      const targetId = archer?.components.get('target')?.targetId ?? null;
      return {
        version: archer ? scriptEngine.getEntityRules(archer.id).version : null,
        selectedPriorityId: archer ? scriptEngine.getSelectedPriorityId(archer.id) : null,
        targetName: targetId ? ecs.getEntity(targetId)?.components.get('name')?.name ?? null : null,
      };
    }), { timeout: 10000 }).toEqual({
      version: 2,
      selectedPriorityId: 'p-healer',
      targetName: 'Лекарь',
    });
  });
});
