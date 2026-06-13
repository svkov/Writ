import { expect, Page, test } from 'playwright/test';

async function waitForApp(page: Page) {
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => (window as Window & { __AUTO_RPG_READY__?: boolean }).__AUTO_RPG_READY__ === true);
}

async function loadBattle(page: Page, options: { levelId: number; selectedCharIds: string[]; label: string }) {
  await waitForApp(page);

  await page.evaluate(async ({ levelId, selectedCharIds, label }) => {
    const [{ roster }, { levelManager }, { nodeEditor }, { uiManager }, { scriptEngine }, { ecs }] = await Promise.all([
      // @ts-expect-error browser-side Vite source import
      import('/src/core/roster.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/core/levelManager.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/ui/nodeEditor.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/ui/uiManager.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/core/scriptEngine.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/core/ecs.ts'),
    ]);

    roster.reset();
    roster.unlock('healer');
    roster.unlock('paladin');
    roster.addEssence(400);
    roster.recruit('zara');
    roster.recruit('kaios');
    roster.recruit('grim');

    document.getElementById('unlock-overlay')?.querySelector('button')?.click();
    document.getElementById('dialogue-overlay')?.querySelector('button')?.click();
    Array.from(document.body.children)
      .filter((element) => window.getComputedStyle(element).position === 'fixed')
      .forEach((element) => {
        if (element.textContent?.includes('ГЛАВА 1')) element.remove();
      });

    levelManager.loadLevel(levelId, selectedCharIds, label, 's23');

    const party = ecs.getEntities()
      .filter((entity: any) => (ecs.getComponent(entity, 'faction') as { side: string } | undefined)?.side === 'player')
      .map((entity: any) => {
        const charId = (ecs.getComponent(entity, 'charId') as { charId: string } | undefined)?.charId ?? entity.id;
        const name = (ecs.getComponent(entity, 'name') as { name: string } | undefined)?.name ?? charId;
        return { entityId: entity.id, charId, name };
      });

    nodeEditor.setParty(party);
    nodeEditor.setCharScripts(new Map());
    scriptEngine.stop();
    uiManager.initPartyTab(party);
    uiManager.enterBattleMode(() => {}, () => {});
    if (party[0]) uiManager.switchToCharacter(party[0].charId, party[0].entityId);
  }, options);

  await page.waitForFunction(
    () => document.getElementById('bottom-bar')?.classList.contains('battle-mode'),
    { timeout: 15000 },
  );
}

test.describe('Спринт 23 — формация и агр', () => {
  test('раскладывает шестерых героев без наложения на низком и высоком окне', async ({ page }) => {
    for (const height of [720, 980]) {
      await page.setViewportSize({ width: 1400, height });
      await loadBattle(page, {
        levelId: 5,
        selectedCharIds: ['archer', 'healer', 'paladin', 'zara', 'kaios', 'grim'],
        label: `Спринт 23 · ${height}`,
      });

      const heroes = await page.evaluate(async () => {
        const [{ ecs }] = await Promise.all([
          // @ts-expect-error browser-side Vite source import
          import('/src/core/ecs.ts'),
        ]);

        return ecs.getEntities()
          .filter((entity: any) => (ecs.getComponent(entity, 'faction') as { side: string } | undefined)?.side === 'player')
          .map((entity: any) => ({
            charId: (ecs.getComponent(entity, 'charId') as { charId: string } | undefined)?.charId ?? entity.id,
            transform: ecs.getComponent(entity, 'transform') as { x: number; y: number; width: number; height: number },
            row: (ecs.getComponent(entity, 'battlePosition') as { row: 'front' | 'back' } | undefined)?.row ?? 'front',
          }));
      });

      expect(heroes).toHaveLength(6);
      const byRow = new Map<'front' | 'back', Array<{ charId: string; transform: { x: number; y: number; width: number; height: number } }>>();
      for (const hero of heroes) {
        byRow.set(hero.row, [...(byRow.get(hero.row) ?? []), hero]);
      }

      for (const rowHeroes of byRow.values()) {
        const sorted = [...rowHeroes].sort((left, right) => left.transform.y - right.transform.y);
        for (let index = 1; index < sorted.length; index += 1) {
          expect(sorted[index].transform.y - sorted[index - 1].transform.y).toBeGreaterThanOrEqual(100);
        }
      }
    }
  });

  test('враги без taunt целятся в передний ряд', async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 820 });
    await loadBattle(page, {
      levelId: 3,
      selectedCharIds: ['archer', 'healer', 'paladin'],
      label: 'Спринт 23 · агр',
    });

    const targets = await page.evaluate(async () => {
      const [{ ecs }] = await Promise.all([
        // @ts-expect-error browser-side Vite source import
        import('/src/core/ecs.ts'),
      ]);

      return ecs.getEntities()
        .filter((entity: any) => (ecs.getComponent(entity, 'faction') as { side: string } | undefined)?.side === 'enemy')
        .map((entity: any) => {
          const skill = ecs.getComponent(entity, 'skill') as { type?: string } | undefined;
          const targetId = (ecs.getComponent(entity, 'target') as { targetId: string | null } | undefined)?.targetId;
          const target = targetId ? ecs.getEntity(targetId) : null;
          return {
            enemy: (ecs.getComponent(entity, 'name') as { name: string } | undefined)?.name ?? entity.id,
            skillType: skill?.type ?? null,
            targetCharId: target ? (ecs.getComponent(target, 'charId') as { charId: string } | undefined)?.charId ?? null : null,
          };
        });
    });

    const attackers = targets.filter((target: { skillType: string | null; targetCharId: string | null }) => target.skillType !== 'heal');
    expect(attackers.length).toBeGreaterThan(0);
    expect(attackers.every((target: { skillType: string | null; targetCharId: string | null }) => target.targetCharId === 'paladin')).toBe(true);
  });

  test('живой только саммон не удерживает бой от поражения', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 820 });
    await loadBattle(page, {
      levelId: 1,
      selectedCharIds: ['grim'],
      label: 'Спринт 23 · summon defeat',
    });

    await page.evaluate(async () => {
      const [{ ecs }, { battleSystem }] = await Promise.all([
        // @ts-expect-error browser-side Vite source import
        import('/src/core/ecs.ts'),
        // @ts-expect-error browser-side Vite source import
        import('/src/core/battleSystem.ts'),
      ]);

      const grim = ecs.getEntities()
        .find((entity: any) => (ecs.getComponent(entity, 'charId') as { charId: string } | undefined)?.charId === 'grim');
      if (!grim) return;

      battleSystem.activateEntitySkill(grim.id);
      battleSystem['onEntityDefeated'](grim);
    });

    await expect(page.locator('text=СТАТИСТИКА БОЯ')).toBeVisible();
    await page.getByRole('button', { name: 'Далее →' }).click();
    await expect(page.locator('#result-overlay')).toBeVisible();
    await expect(page.locator('#result-title')).toHaveText('ПОРАЖЕНИЕ');
  });

  test('трекер задач не перекрывает колонку отряда на обычном и широком окне', async ({ page }) => {
    for (const width of [1280, 1600]) {
      await page.setViewportSize({ width, height: 820 });
      await loadBattle(page, {
        levelId: 3,
        selectedCharIds: ['archer', 'healer', 'paladin'],
        label: `Спринт 23 · tracker ${width}`,
      });

      const { overlapsPartyColumn } = await page.evaluate(async () => {
        const [{ ecs }] = await Promise.all([
          // @ts-expect-error browser-side Vite source import
          import('/src/core/ecs.ts'),
        ]);

        const tracker = document.getElementById('objective-tracker');
        const canvas = document.querySelector('canvas');
        if (!tracker || !canvas) return { overlapsPartyColumn: true };

        const trackerRect = tracker.getBoundingClientRect();
        const canvasRect = canvas.getBoundingClientRect();
        const scaleX = canvasRect.width / window.innerWidth;
        const scaleY = canvasRect.height / window.innerHeight;

        const heroRects = ecs.getEntities()
          .filter((entity: any) => (ecs.getComponent(entity, 'faction') as { side: string } | undefined)?.side === 'player')
          .map((entity: any) => ecs.getComponent(entity, 'transform') as { x: number; y: number; width: number; height: number } | undefined)
          .filter((transform: { x: number; y: number; width: number; height: number } | undefined): transform is { x: number; y: number; width: number; height: number } => !!transform)
          .map((transform: { x: number; y: number; width: number; height: number }) => ({
            left: canvasRect.left + transform.x * scaleX,
            right: canvasRect.left + (transform.x + transform.width) * scaleX,
            top: canvasRect.top + transform.y * scaleY,
            bottom: canvasRect.top + (transform.y + transform.height) * scaleY,
          }));

        const overlapsPartyColumn = heroRects.some((heroRect: { left: number; right: number; top: number; bottom: number }) => !(
          trackerRect.right <= heroRect.left ||
          trackerRect.left >= heroRect.right ||
          trackerRect.bottom <= heroRect.top ||
          trackerRect.top >= heroRect.bottom
        ));

        return { overlapsPartyColumn };
      });

      expect(overlapsPartyColumn).toBe(false);
    }
  });

  test('лог показывает имена скиллов вместо slug-ов', async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 820 });
    await loadBattle(page, {
      levelId: 4,
      selectedCharIds: ['archer', 'healer', 'paladin'],
      label: 'Спринт 23 · skill names',
    });

    const texts = await page.evaluate(async () => {
      const [{ ecs }, { battleSystem }, { combatLog }] = await Promise.all([
        // @ts-expect-error browser-side Vite source import
        import('/src/core/ecs.ts'),
        // @ts-expect-error browser-side Vite source import
        import('/src/core/battleSystem.ts'),
        // @ts-expect-error browser-side Vite source import
        import('/src/core/combatLog.ts'),
      ]);

      const archer = ecs.getEntities()
        .find((entity: any) => (ecs.getComponent(entity, 'charId') as { charId: string } | undefined)?.charId === 'archer');
      const mage = ecs.getEntities()
        .find((entity: any) => (ecs.getComponent(entity, 'name') as { name: string } | undefined)?.name === 'Колдун');
      if (!archer || !mage) return [];

      combatLog.clear();
      const enemySkill = ecs.getComponent(mage, 'skill') as { currentCd?: number } | undefined;
      if (enemySkill) enemySkill.currentCd = 0;
      battleSystem.activateSkill(archer.id, 0);
      battleSystem.activateEntitySkill(mage.id);
      return combatLog.getAll().map((entry: { text: string }) => entry.text);
    });

    const joined = texts.join('\n');
    expect(joined).toContain('Точный выстрел');
    expect(joined).toContain('Огненный удар');
    expect(joined).not.toContain('precise_shot');
    expect(joined).not.toContain('status_burn');
  });

  test('marked создаёт и снимает badge + aura одновременно', async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 820 });
    await loadBattle(page, {
      levelId: 3,
      selectedCharIds: ['archer', 'healer', 'paladin'],
      label: 'Спринт 23 · marked visuals',
    });

    await page.evaluate(async () => {
      const [{ ecs }] = await Promise.all([
        // @ts-expect-error browser-side Vite source import
        import('/src/core/ecs.ts'),
      ]);

      const enemy = ecs.getEntities()
        .find((entity: any) => (ecs.getComponent(entity, 'name') as { name: string } | undefined)?.name === 'Страж');
      if (!enemy) return;
      ecs.addComponent(enemy, 'statusEffects', { effects: [{ type: 'marked', duration: 3 }] });
    });

    await page.waitForFunction(async () => {
      const [{ ecs }] = await Promise.all([
        // @ts-expect-error browser-side Vite source import
        import('/src/core/ecs.ts'),
      ]);
      const debug = (window as Window & { __AUTO_RPG_DEBUG__?: { getRenderSystem: () => any } }).__AUTO_RPG_DEBUG__;
      const renderSystem = debug?.getRenderSystem();
      const enemy = ecs.getEntities()
        .find((entity: any) => (ecs.getComponent(entity, 'name') as { name: string } | undefined)?.name === 'Страж');
      const layer = enemy ? renderSystem?.statusLayers?.get?.(enemy.id) : null;
      return !!layer?.badgeEntries?.has?.('marked') && !!layer?.auraEntries?.has?.('marked');
    });

    const visibleState = await page.evaluate(async () => {
      const [{ ecs }] = await Promise.all([
        // @ts-expect-error browser-side Vite source import
        import('/src/core/ecs.ts'),
      ]);
      const debug = (window as Window & { __AUTO_RPG_DEBUG__?: { getRenderSystem: () => any } }).__AUTO_RPG_DEBUG__;
      const renderSystem = debug?.getRenderSystem();
      const enemy = ecs.getEntities()
        .find((entity: any) => (ecs.getComponent(entity, 'name') as { name: string } | undefined)?.name === 'Страж');
      const layer = enemy ? renderSystem?.statusLayers?.get?.(enemy.id) : null;
      return {
        badge: layer?.badgeEntries?.has?.('marked') ?? false,
        aura: layer?.auraEntries?.has?.('marked') ?? false,
      };
    });

    expect(visibleState).toEqual({ badge: true, aura: true });

    await page.evaluate(async () => {
      const [{ ecs }] = await Promise.all([
        // @ts-expect-error browser-side Vite source import
        import('/src/core/ecs.ts'),
      ]);

      const enemy = ecs.getEntities()
        .find((entity: any) => (ecs.getComponent(entity, 'name') as { name: string } | undefined)?.name === 'Страж');
      const statusEffects = enemy ? ecs.getComponent(enemy, 'statusEffects') as { effects: Array<unknown> } | undefined : undefined;
      if (statusEffects) statusEffects.effects = [];
    });

    await page.waitForFunction(async () => {
      const [{ ecs }] = await Promise.all([
        // @ts-expect-error browser-side Vite source import
        import('/src/core/ecs.ts'),
      ]);
      const debug = (window as Window & { __AUTO_RPG_DEBUG__?: { getRenderSystem: () => any } }).__AUTO_RPG_DEBUG__;
      const renderSystem = debug?.getRenderSystem();
      const enemy = ecs.getEntities()
        .find((entity: any) => (ecs.getComponent(entity, 'name') as { name: string } | undefined)?.name === 'Страж');
      const layer = enemy ? renderSystem?.statusLayers?.get?.(enemy.id) : null;
      return !layer?.badgeEntries?.has?.('marked') && !layer?.auraEntries?.has?.('marked');
    });
  });

  test('shield flash, все ключевые статусы и stun-freeze работают в статусном слое', async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 820 });
    await loadBattle(page, {
      levelId: 4,
      selectedCharIds: ['archer', 'healer', 'paladin'],
      label: 'Спринт 23 · status visuals',
    });

    const snapshot = await page.evaluate(async () => {
      const [{ ecs }, { battleSystem }] = await Promise.all([
        // @ts-expect-error browser-side Vite source import
        import('/src/core/ecs.ts'),
        // @ts-expect-error browser-side Vite source import
        import('/src/core/battleSystem.ts'),
      ]);
      const debug = (window as Window & { __AUTO_RPG_DEBUG__?: { getRenderSystem: () => any } }).__AUTO_RPG_DEBUG__;
      const renderSystem = debug?.getRenderSystem();
      const paladin = ecs.getEntities()
        .find((entity: any) => (ecs.getComponent(entity, 'charId') as { charId: string } | undefined)?.charId === 'paladin');
      const guard = ecs.getEntities()
        .find((entity: any) => (ecs.getComponent(entity, 'name') as { name: string } | undefined)?.name === 'Громила');
      if (!paladin || !guard) return null;

      ecs.addComponent(paladin, 'statusEffects', {
        effects: [
          { type: 'shield', duration: 6, power: 20 },
          { type: 'burn', duration: 4, power: 8 },
          { type: 'regeneration', duration: 5, power: 6 },
        ],
      });
      ecs.addComponent(guard, 'statusEffects', {
        effects: [
          { type: 'rallied', duration: 5 },
          { type: 'stun', duration: 2 },
        ],
      });

      battleSystem.pendingShieldImpacts.push(paladin.id);
      const before = renderSystem.entityRenderers.get(guard.id)?.globalTime ?? 0;
      await new Promise(resolve => setTimeout(resolve, 250));
      const paladinLayerBefore = renderSystem.statusLayers.get(paladin.id);
      const shieldBadge = paladinLayerBefore?.badgeEntries?.get?.('shield');
      const shieldDurationBefore = Number(shieldBadge?.durationText?.text ?? '0');
      const shieldFlash = (paladinLayerBefore?.auraEntries?.get?.('shield')?.flashTime ?? 0) > 0;
      await new Promise(resolve => setTimeout(resolve, 1100));
      const after = renderSystem.entityRenderers.get(guard.id)?.globalTime ?? 0;
      const paladinLayer = renderSystem.statusLayers.get(paladin.id);
      const badgeXs = Array.from(paladinLayer?.badgeEntries?.values?.() ?? [])
        .map((entry: any) => entry.container.x)
        .sort((left: number, right: number) => left - right);
      return {
        badgeCount: paladinLayer?.badgeEntries?.size ?? 0,
        paladinHasBurn: paladinLayer?.badgeEntries?.has?.('burn') ?? false,
        paladinHasRegeneration: paladinLayer?.badgeEntries?.has?.('regeneration') ?? false,
        shieldFlash,
        shieldDurationBefore,
        shieldDurationAfter: Number(paladinLayer?.badgeEntries?.get?.('shield')?.durationText?.text ?? '0'),
        badgeXs,
        stunFrozen: before === after,
        guardHasStun: renderSystem.statusLayers.get(guard.id)?.badgeEntries?.has?.('stun') ?? false,
        guardHasRallied: renderSystem.statusLayers.get(guard.id)?.badgeEntries?.has?.('rallied') ?? false,
      };
    });

    expect(snapshot).not.toBeNull();
    expect(snapshot?.badgeCount).toBe(3);
    expect(snapshot?.paladinHasBurn).toBe(true);
    expect(snapshot?.paladinHasRegeneration).toBe(true);
    expect(snapshot?.shieldFlash).toBe(true);
    expect(snapshot?.shieldDurationAfter).toBeLessThan(snapshot!.shieldDurationBefore);
    expect(snapshot?.guardHasStun).toBe(true);
    expect(snapshot?.guardHasRallied).toBe(true);
    expect(snapshot?.stunFrozen).toBe(true);
    expect(snapshot?.badgeXs[1] - snapshot!.badgeXs[0]).toBeGreaterThanOrEqual(18);
    expect(snapshot?.badgeXs[2] - snapshot!.badgeXs[1]).toBeGreaterThanOrEqual(18);
  });
});
