import { expect, test } from 'playwright/test';
import { loadBattleDirect, unlockedProfileSave, waitForAppReady } from './helpers';

const priorityScript = {
  version: 2 as const,
  targetPriorities: [
    { id: 'p1', enabled: true, selector: { type: 'enemy_class' as const, value: 'support' } },
    { id: 'p2', enabled: true, selector: { type: 'target_priority' as const, value: 'any' } },
  ],
  rules: [
    {
      id: 'r1',
      enabled: true,
      label: 'Если приём готов -> использовать приём',
      condition: { subject: 'skill' as const, predicate: 'is_ready', param: { type: 'skill_id', value: 'precise_shot' } },
      action: { type: 'use_skill' as const, param: { type: 'skill_id', value: 'precise_shot' } },
    },
    {
      id: 'r2',
      enabled: true,
      label: 'Атаковать приоритетную цель',
      condition: { subject: 'current_enemy' as const, predicate: 'exists', param: null },
      action: { type: 'attack' as const, param: null },
    },
  ],
};

test.describe('target priority and actions', () => {
  test('P1 healer -> P2 any реально меняет цель в бою', async ({ page }) => {
    await loadBattleDirect(page, {
      levelId: 3,
      nodeName: 'Проверка приоритета',
      rulesByCharId: { archer: priorityScript },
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
      const targetName = targetId
        ? ecs.getEntity(targetId)?.components.get('name')?.name ?? null
        : null;
      return {
        running: scriptEngine.isRunning(),
        targetName,
      };
    })).toEqual({ running: true, targetName: 'Лекарь' });

    await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { ecs } = await import('/src/core/ecs.ts');
      const healer = ecs.getEntities().find((entity: { components: Map<string, { name?: string }> }) =>
        entity.components.get('name')?.name === 'Лекарь',
      );
      const health = healer?.components.get('health');
      if (health) health.current = 0;
    });

    await expect.poll(async () => page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { ecs } = await import('/src/core/ecs.ts');
      const archer = ecs.getEntities().find((entity: { components: Map<string, { charId?: string }> }) =>
        entity.components.get('charId')?.charId === 'archer',
      );
      const targetId = archer?.components.get('target')?.targetId ?? null;
      return targetId
        ? ecs.getEntity(targetId)?.components.get('name')?.name ?? null
        : null;
    })).not.toBe('Лекарь');
  });

  test('старый пресет открывается в compat-режиме и предлагает миграцию в P1/P2', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('__noTrack', '1');
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await page.evaluate(async () => {
      const [{ roster }, { showPreparationScreen }] = await Promise.all([
        // @ts-expect-error browser-side Vite source import
        import('/src/core/roster.ts'),
        // @ts-expect-error browser-side Vite source import
        import('/src/ui/preparationScreen.ts'),
      ]);

      roster.reset();
      roster.unlockAutomation();
      const worldOverlay = Array.from(document.body.children).find((element) =>
        element.textContent?.includes('ГЛАВА') &&
        window.getComputedStyle(element).position === 'fixed',
      );
      worldOverlay?.remove();

      void showPreparationScreen({
        levelId: 3,
        scripts: new Map([['archer', {
          version: 1,
          rules: [
            {
              id: 'legacy-focus',
              enabled: true,
              condition: { subject: 'any_enemy', predicate: 'has_class', param: { type: 'enemy_class', value: 'support' } },
              action: { type: 'switch_target', param: { type: 'enemy_class', value: 'support' } },
            },
            {
              id: 'legacy-attack',
              enabled: true,
              condition: { subject: 'current_enemy', predicate: 'exists', param: null },
              action: { type: 'attack', param: null },
            },
          ],
        }]]),
        missionName: 'Legacy compat',
        missionEnemies: 'Громила + Страж + Лекарь',
        automationUnlocked: true,
        defaultAutoMode: true,
      });
    });
    await page.waitForSelector('[data-prep-threats="true"]');

    await expect(page.locator('[data-legacy-compat="true"]')).toContainText('Старые правила со «Сменить цель» продолжают работать');
    await expect(page.locator('[data-migrate-legacy="true"]')).toBeVisible();
  });
});
