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

    const p1Row = page.locator('#battle-script-flow .flow-priority[data-priority-id="p1"]');
    await expect(p1Row).toHaveClass(/script-priority-row/);
    await expect(p1Row).toHaveAttribute('data-script-mode', 'readonly');
    await expect(p1Row).toHaveAttribute('data-priority-index', '0');
    await expect(p1Row).toContainText('P1');
    await expect.poll(async () => p1Row.evaluate((element) => window.getComputedStyle(element).borderColor))
      .toBe('rgb(39, 174, 96)');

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

  test('full preparation editor добавляет, удаляет и переставляет priority rows на shared contract', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('__noTrack', '1');
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await page.evaluate(async (script) => {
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

      (window as Window & { __prepResult?: unknown }).__prepResult = undefined;
      void showPreparationScreen({
        levelId: 3,
        scripts: new Map([['archer', script]]),
        missionName: 'Full prep shared priority',
        missionEnemies: 'Громила + Страж + Лекарь',
        automationUnlocked: true,
        defaultAutoMode: true,
      }).then((result: { scripts: Map<string, unknown> }) => {
        (window as Window & { __prepResult?: unknown }).__prepResult = {
          scripts: Object.fromEntries([...result.scripts.entries()]),
        };
      });
    }, priorityScript);
    await page.waitForSelector('[data-prep-threats="true"]');

    const rows = page.locator('.script-priority-row[data-script-mode="editable"]');
    await expect(rows).toHaveCount(2);
    await expect(rows.first()).toHaveAttribute('data-priority-id', 'p1');
    await expect(rows.first()).toHaveAttribute('data-priority-index', '0');

    await page.locator('[data-prep-add-priority="true"]').click();
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(2)).toContainText('P3');

    await rows.first().getByText('↓').click();
    await expect(rows.first()).toHaveAttribute('data-priority-id', 'p2');
    await expect(rows.nth(1)).toHaveAttribute('data-priority-id', 'p1');

    await rows.nth(2).getByText('✕').click();
    await expect(rows).toHaveCount(2);

    await page.getByRole('button', { name: /НАЧАТЬ БОЙ/ }).click();
    await page.waitForFunction(() => Boolean((window as Window & { __prepResult?: unknown }).__prepResult));

    const savedPriorityIds = await page.evaluate(() => {
      const result = (window as Window & { __prepResult?: any }).__prepResult;
      return result?.scripts.archer.targetPriorities.map((priority: { id: string }) => priority.id) ?? [];
    });

    expect(savedPriorityIds).toEqual(['p2', 'p1']);
  });

  test('full preparation editor поддерживает до десяти priority rows', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('__noTrack', '1');
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await page.evaluate(async (script) => {
      // @ts-expect-error browser-side Vite source import
      const { showPreparationScreen } = await import('/src/ui/preparationScreen.ts');
      const worldOverlay = Array.from(document.body.children).find((element) =>
        element.textContent?.includes('ГЛАВА') &&
        window.getComputedStyle(element).position === 'fixed',
      );
      worldOverlay?.remove();
      void showPreparationScreen({
        levelId: 3,
        scripts: new Map([['archer', script]]),
        missionName: 'Priority limit',
        missionEnemies: 'Громила + Страж + Лекарь',
        automationUnlocked: true,
        defaultAutoMode: true,
      });
    }, priorityScript);
    await page.waitForSelector('[data-prep-threats="true"]');

    const rows = page.locator('.script-priority-row[data-script-mode="editable"]');
    const addPriority = page.locator('[data-prep-add-priority="true"]');
    await expect(rows).toHaveCount(2);

    for (let expectedCount = 3; expectedCount <= 10; expectedCount += 1) {
      await addPriority.click();
      await expect(rows).toHaveCount(expectedCount);
      await expect(rows.nth(expectedCount - 1)).toContainText(`P${expectedCount}`);
    }

    await expect(addPriority).toHaveCount(0);
  });

  test('full preparation editor condition controls exposes same skill predicates', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('__noTrack', '1');
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await page.evaluate(async (script) => {
      // @ts-expect-error browser-side Vite source import
      const { showPreparationScreen } = await import('/src/ui/preparationScreen.ts');
      const worldOverlay = Array.from(document.body.children).find((element) =>
        element.textContent?.includes('ГЛАВА') &&
        window.getComputedStyle(element).position === 'fixed',
      );
      worldOverlay?.remove();
      void showPreparationScreen({
        levelId: 3,
        scripts: new Map([['archer', script]]),
        missionName: 'Condition controls',
        missionEnemies: 'Громила + Страж + Лекарь',
        automationUnlocked: true,
        defaultAutoMode: true,
      });
    }, priorityScript);
    await page.waitForSelector('[data-prep-threats="true"]');

    const predicate = page.locator('.rule-row [data-control="condition-predicate"]').first();
    await expect(predicate).toContainText('готов');
    await expect(predicate).toContainText('перезаряжается');
    await predicate.selectOption('is_recharging');
    await expect(predicate).toHaveValue('is_recharging');
  });
});
