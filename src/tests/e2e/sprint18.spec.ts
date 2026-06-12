import { test, expect, Page } from 'playwright/test';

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

async function loadLevel3WithRules(page: Page, archerRules: RuleLike[]) {
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

  await page.evaluate(async (rules) => {
    const [{ roster }, { levelManager }, { nodeEditor }, { scriptEngine }] = await Promise.all([
      // @ts-expect-error browser-side Vite source import
      import('/src/core/roster.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/core/levelManager.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/ui/nodeEditor.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/core/scriptEngine.ts'),
    ]);

    roster.unlock('healer');
    roster.unlock('paladin');

    const dialog = document.getElementById('dialogue-overlay');
    if (dialog) dialog.remove();

    const worldOverlay = Array.from(document.body.children).find((element) =>
      element.textContent?.includes('ГЛАВА 1') &&
      window.getComputedStyle(element).position === 'fixed',
    );
    worldOverlay?.remove();

    levelManager.loadLevel(3, ['archer', 'healer', 'paladin'], 'Логово громил', 's3');
    nodeEditor.setCharScripts(new Map([
      ['archer', rules],
      ['healer', []],
      ['paladin', []],
    ]));
    scriptEngine.start();
  }, archerRules);

  await page.waitForFunction(
    () => document.getElementById('bottom-bar')?.classList.contains('battle-mode'),
    { timeout: 15000 },
  );
}

async function readArcherTargetName(page: Page) {
  return page.evaluate(async () => {
    // @ts-expect-error browser-side Vite source import
    const { ecs } = await import('/src/core/ecs.ts');

    const archer = ecs.getEntities().find((entity: any) => {
      const faction = ecs.getComponent(entity, 'faction') as { side: string } | undefined;
      const charId = ecs.getComponent(entity, 'charId') as { charId: string } | undefined;
      return faction?.side === 'player' && charId?.charId === 'archer';
    });

    if (!archer) return null;
    const targetId = (ecs.getComponent(archer, 'target') as { targetId: string | null } | undefined)?.targetId;
    if (!targetId) return null;
    const target = ecs.getEntity(targetId);
    return target ? (ecs.getComponent(target, 'name') as { name: string } | undefined)?.name ?? null : null;
  });
}

test.describe('Спринт 18 — Targeting tactics', () => {
  test.setTimeout(180000);

  test('правило "Цель → Страж" фокусит Стража и выполняет guard_first', async ({ page }) => {
    await loadLevel3WithRules(page, [
      {
        id: 'r1',
        enabled: true,
        condition: { subject: 'any_enemy', predicate: 'exists', param: null },
        action: { type: 'switch_target', param: { type: 'enemy_name', value: 'Страж' } },
      },
      {
        id: 'r2',
        enabled: true,
        condition: { subject: 'skill', predicate: 'is_ready', param: { type: 'skill_id', value: 'precise_shot' } },
        action: { type: 'use_skill', param: { type: 'skill_id', value: 'precise_shot' } },
      },
      {
        id: 'r3',
        enabled: true,
        condition: { subject: 'current_enemy', predicate: 'exists', param: null },
        action: { type: 'attack', param: null },
      },
    ]);

    await page.waitForTimeout(1000);
    await expect.poll(() => readArcherTargetName(page), { timeout: 10000 }).toBe('Страж');
    await expect.poll(async () => {
      const row = page.locator('[data-objective-id="guard_first"]');
      return await row.textContent();
    }, { timeout: 90000 }).toContain('✓ Убей Стража первым');
  });

  test('правило "Цель → кто оглушает" выбирает Стража, а не Громилу', async ({ page }) => {
    await loadLevel3WithRules(page, [
      {
        id: 'r1',
        enabled: true,
        condition: { subject: 'any_enemy', predicate: 'exists', param: null },
        action: { type: 'switch_target', param: { type: 'applies_status', value: 'stun' } },
      },
      {
        id: 'r2',
        enabled: true,
        condition: { subject: 'current_enemy', predicate: 'exists', param: null },
        action: { type: 'attack', param: null },
      },
    ]);

    await page.waitForTimeout(1000);
    await expect.poll(() => readArcherTargetName(page), { timeout: 10000 }).toBe('Страж');
  });
});
