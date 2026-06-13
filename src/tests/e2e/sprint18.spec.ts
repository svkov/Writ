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
  await page.waitForFunction(() => (window as Window & { __AUTO_RPG_READY__?: boolean }).__AUTO_RPG_READY__ === true);

  await page.evaluate(async (rules) => {
    const [{ roster }, { levelManager }, { scriptEngine }, { uiManager }, { ecs }] = await Promise.all([
      // @ts-expect-error browser-side Vite source import
      import('/src/core/roster.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/core/levelManager.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/core/scriptEngine.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/ui/uiManager.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/core/ecs.ts'),
    ]);

    roster.reset();
    roster.unlock('healer');
    roster.unlock('paladin');
    const archerState = roster.getState('archer');
    if (archerState) {
      archerState.atk = 30;
      archerState.cd = 0.9;
    }

    const dialog = document.getElementById('dialogue-overlay');
    if (dialog) dialog.remove();

    const worldOverlay = Array.from(document.body.children).find((element) =>
      element.textContent?.includes('ГЛАВА 1') &&
      window.getComputedStyle(element).position === 'fixed',
    );
    worldOverlay?.remove();

    levelManager.loadLevel(3, ['archer', 'healer', 'paladin'], 'Логово громил', 's3');

    ecs.getEntities().forEach((entity: any) => {
      const faction = ecs.getComponent(entity, 'faction') as { side: string } | undefined;
      const name = (ecs.getComponent(entity, 'name') as { name: string } | undefined)?.name;
      const health = ecs.getComponent(entity, 'health') as { current: number; max: number } | undefined;
      if (faction?.side !== 'enemy' || !health || !name) return;
      if (name === 'Страж') {
        health.current = 40;
        health.max = 40;
      } else {
        health.current = 500;
        health.max = 500;
      }
    });

    const party = ecs.getEntities()
      .map((entity: any) => {
        const faction = (ecs.getComponent(entity, 'faction') as { side: string } | undefined)?.side;
        const charId = (ecs.getComponent(entity, 'charId') as { charId: string } | undefined)?.charId;
        if (faction !== 'player' || !charId) return null;
        return {
          entityId: entity.id,
          charId,
          name: roster.getDef(charId)?.name ?? charId,
        };
      })
      .filter(Boolean);
    uiManager.initPartyTab(party);
    uiManager.enterBattleMode(() => {}, () => {});
    const archer = party.find((member: any) => member.charId === 'archer') ?? party[0];
    const healer = party.find((member: any) => member.charId === 'healer');
    const paladin = party.find((member: any) => member.charId === 'paladin');
    if (archer) scriptEngine.setEntityRules(archer.entityId, rules);
    if (healer) {
      scriptEngine.setEntityRules(healer.entityId, [{
        id: 'healer_wait',
        enabled: true,
        condition: { subject: 'self', predicate: 'hp_above', param: { type: 'percentage', value: 20 } },
        action: { type: 'wait', param: null },
      }]);
    }
    if (paladin) {
      scriptEngine.setEntityRules(paladin.entityId, [{
        id: 'paladin_wait',
        enabled: true,
        condition: { subject: 'self', predicate: 'hp_above', param: { type: 'percentage', value: 20 } },
        action: { type: 'wait', param: null },
      }]);
    }
    scriptEngine.start();
    if (archer) scriptEngine.evaluateScript(archer.entityId);
    uiManager.timeScale = 0;
    if (archer) uiManager.switchToCharacter(archer.charId, archer.entityId);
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

    await expect(await readArcherTargetName(page)).toBe('Страж');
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
