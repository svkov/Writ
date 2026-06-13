import { expect, Page, test } from 'playwright/test';

type RuleLike = {
  id: string;
  enabled: boolean;
  condition: {
    subject: 'skill' | 'current_enemy' | 'any_enemy' | 'ally' | 'self';
    predicate: string;
    param: Record<string, unknown> | null;
  };
  action: {
    type: 'attack' | 'use_skill' | 'switch_target' | 'wait';
    param: Record<string, unknown> | null;
  };
};

async function showPrepOverlay(
  page: Page,
  options: {
    archerRules: RuleLike[];
    unlockNodes?: string[];
  },
) {
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => (window as Window & { __AUTO_RPG_READY__?: boolean }).__AUTO_RPG_READY__ === true);

  await page.evaluate(async ({ archerRules, unlockNodes }) => {
    const [{ roster }, { showPreparationScreen }] = await Promise.all([
      // @ts-expect-error browser-side Vite source import
      import('/src/core/roster.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/ui/preparationScreen.ts'),
    ]);

    roster.reset();
    if (unlockNodes?.length) {
      const archer = roster.getState('archer');
      if (archer) archer.skillPoints = unlockNodes.length;
      for (const nodeId of unlockNodes) roster.unlockSkillNode('archer', nodeId);
    }

    void showPreparationScreen({
      levelId: 1,
      scripts: new Map([
        ['archer', archerRules],
      ]),
      missionName: 'Тест разблокировок',
      missionEnemies: '1 Громила',
    });
  }, options);

  await page.waitForSelector('.rule-row');
}

async function loadBattleWithArcher(page: Page, options: { unlockNodes?: string[]; rules: RuleLike[] }) {
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => (window as Window & { __AUTO_RPG_READY__?: boolean }).__AUTO_RPG_READY__ === true);

  await page.evaluate(async ({ unlockNodes, rules }) => {
    const [{ roster }, { levelManager }, { nodeEditor }, { scriptEngine }, { uiManager }, { ecs }] = await Promise.all([
      // @ts-expect-error browser-side Vite source import
      import('/src/core/roster.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/core/levelManager.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/ui/nodeEditor.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/core/scriptEngine.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/ui/uiManager.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/core/ecs.ts'),
    ]);

    roster.reset();
    if (unlockNodes?.length) {
      const archer = roster.getState('archer');
      if (archer) archer.skillPoints = unlockNodes.length;
      for (const nodeId of unlockNodes) roster.unlockSkillNode('archer', nodeId);
    }

    const dialog = document.getElementById('dialogue-overlay');
    if (dialog) dialog.remove();

    const worldOverlay = Array.from(document.body.children).find((element) =>
      element.textContent?.includes('ГЛАВА 1') &&
      window.getComputedStyle(element).position === 'fixed',
    );
    worldOverlay?.remove();

    levelManager.loadLevel(1, ['archer'], 'Тренировка', 's19');

    const archer = ecs.getEntities()
      .find((entity: any) => (ecs.getComponent(entity, 'charId') as { charId: string } | undefined)?.charId === 'archer');
    if (archer) {
      nodeEditor.setParty([{ entityId: archer.id, charId: 'archer', name: 'Лира' }]);
      nodeEditor.setCharScripts(new Map([['archer', rules]]));
      scriptEngine.start();
      uiManager.initPartyTab([{ entityId: archer.id, charId: 'archer', name: 'Лира' }]);
      uiManager.enterBattleMode(() => {}, () => {});
      uiManager.switchToCharacter('archer', archer.id);
    }
  }, options);

  await page.waitForFunction(
    () => document.getElementById('bottom-bar')?.classList.contains('battle-mode'),
    { timeout: 15000 },
  );
}

test.describe('Спринт 19 — Skill unlocks', () => {
  test.setTimeout(180000);

  test('закрытый узел держит mark и "отмечен" заблокированными в подготовке', async ({ page }) => {
    await showPrepOverlay(page, {
      archerRules: [
        {
          id: 'locked_status',
          enabled: true,
          condition: { subject: 'current_enemy', predicate: 'has_status', param: { type: 'status_effect', value: 'marked' } },
          action: { type: 'attack', param: null },
        },
        {
          id: 'locked_skill',
          enabled: true,
          condition: { subject: 'skill', predicate: 'is_ready', param: { type: 'skill_id', value: 'mark' } },
          action: { type: 'use_skill', param: { type: 'skill_id', value: 'mark' } },
        },
      ],
    });

    const lockedState = await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll<HTMLElement>('.rule-row'));
      const statusOption = rows
        .flatMap(row => Array.from(row.querySelectorAll('select')))
        .flatMap(select => Array.from(select.options))
        .find(option => option.value === 'marked');
      const skillOption = rows
        .flatMap(row => Array.from(row.querySelectorAll('select')))
        .flatMap(select => Array.from(select.options))
        .find(option => option.value === 'mark');

      return {
        statusText: statusOption?.textContent?.trim(),
        statusDisabled: statusOption?.disabled ?? false,
        statusTitle: statusOption?.title ?? null,
        skillText: skillOption?.textContent?.trim(),
        skillDisabled: skillOption?.disabled ?? false,
      };
    });

    expect(lockedState).toMatchObject({
      statusText: 'Отметка 🔒',
      statusDisabled: true,
      statusTitle: 'Разблокируется: Тень ур.2',
      skillText: '🔒 mark',
      skillDisabled: true,
    });
  });

  test('после открытия узла mark появляется в подготовке и в нижней панели боя', async ({ page }) => {
    await showPrepOverlay(page, {
      unlockNodes: ['archer_shadow_1', 'archer_shadow_2'],
      archerRules: [
        {
          id: 'open_status',
          enabled: true,
          condition: { subject: 'current_enemy', predicate: 'has_status', param: { type: 'status_effect', value: 'marked' } },
          action: { type: 'attack', param: null },
        },
        {
          id: 'open_skill',
          enabled: true,
          condition: { subject: 'skill', predicate: 'is_ready', param: { type: 'skill_id', value: 'mark' } },
          action: { type: 'use_skill', param: { type: 'skill_id', value: 'mark' } },
        },
      ],
    });

    const unlockedState = await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll<HTMLElement>('.rule-row'));
      const statusOption = rows
        .flatMap(row => Array.from(row.querySelectorAll('select')))
        .flatMap(select => Array.from(select.options))
        .find(option => option.value === 'marked');
      const skillOption = rows
        .flatMap(row => Array.from(row.querySelectorAll('select')))
        .flatMap(select => Array.from(select.options))
        .find(option => option.value === 'mark');

      return {
        statusText: statusOption?.textContent?.trim(),
        statusDisabled: statusOption?.disabled ?? false,
        skillText: skillOption?.textContent?.trim(),
        skillDisabled: skillOption?.disabled ?? false,
      };
    });

    expect(unlockedState).toMatchObject({
      statusText: 'Отметка',
      statusDisabled: false,
      skillText: '🏹 Отметить цель',
      skillDisabled: false,
    });

    await loadBattleWithArcher(page, {
      unlockNodes: ['archer_shadow_1', 'archer_shadow_2'],
      rules: [
        {
          id: 'r1',
          enabled: true,
          condition: { subject: 'current_enemy', predicate: 'exists', param: null },
          action: { type: 'attack', param: null },
        },
      ],
    });

    await expect(page.locator('#slot-mark')).toBeVisible();
  });

  test('script use_skill действительно применяет mark в бою', async ({ page }) => {
    await loadBattleWithArcher(page, {
      unlockNodes: ['archer_shadow_1', 'archer_shadow_2'],
      rules: [
        {
          id: 'mark_first',
          enabled: true,
          condition: { subject: 'skill', predicate: 'is_ready', param: { type: 'skill_id', value: 'mark' } },
          action: { type: 'use_skill', param: { type: 'skill_id', value: 'mark' } },
        },
        {
          id: 'attack',
          enabled: true,
          condition: { subject: 'current_enemy', predicate: 'exists', param: null },
          action: { type: 'attack', param: null },
        },
      ],
    });

    await expect.poll(async () => {
      return page.evaluate(async () => {
        // @ts-expect-error browser-side Vite source import
        const { ecs } = await import('/src/core/ecs.ts');

        const enemy = ecs.getEntities().find((entity: any) =>
          (ecs.getComponent(entity, 'faction') as { side: string } | undefined)?.side === 'enemy',
        );
        if (!enemy) return false;
        const effects = (ecs.getComponent(enemy, 'statusEffects') as { effects: Array<{ type: string }> } | undefined)?.effects ?? [];
        return effects.some(effect => effect.type === 'marked');
      });
    }, { timeout: 10000 }).toBe(true);
  });
});
