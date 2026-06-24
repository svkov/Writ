import { expect, Page, test } from 'playwright/test';
import { loadBattleDirect, unlockedProfileSave, waitForResultOverlay } from './helpers';

const manualTeamSave = {
  ...unlockedProfileSave,
  automationUnlocked: false,
  firstAutoWinShown: true,
  states: unlockedProfileSave.states.map(state => ({
    ...state,
    unlocked: ['archer', 'healer', 'paladin'].includes(state.id),
    level: ['archer', 'healer', 'paladin'].includes(state.id) ? 5 : state.level,
    maxHp: state.id === 'archer' ? 400 : state.id === 'healer' ? 220 : state.id === 'paladin' ? 620 : state.maxHp,
    atk: state.id === 'archer' ? 30 : state.id === 'healer' ? 16 : state.id === 'paladin' ? 24 : state.atk,
    def: state.id === 'archer' ? 16 : state.id === 'healer' ? 12 : state.id === 'paladin' ? 42 : state.def,
  })),
};

const manualWinSave = {
  ...manualTeamSave,
  states: manualTeamSave.states.map(state => ({
    ...state,
    unlocked: ['archer', 'healer'].includes(state.id),
    maxHp: ['archer', 'healer'].includes(state.id) ? 800 : state.maxHp,
    atk: ['archer', 'healer'].includes(state.id) ? 1000 : state.atk,
    def: ['archer', 'healer'].includes(state.id) ? 80 : state.def,
  })),
};

const archerShrapnelSave = {
  ...manualTeamSave,
  states: manualTeamSave.states.map(state => state.id === 'archer'
    ? { ...state, skillPoints: 2, unlockedNodes: ['archer_volley_1', 'archer_volley_2'] }
    : state),
};

async function pressPhysical(page: Page, code: string) {
  await page.evaluate((physicalCode) => {
    window.dispatchEvent(new KeyboardEvent('keydown', {
      code: physicalCode,
      key: physicalCode.replace('Key', '').toLowerCase(),
      bubbles: true,
    }));
  }, code);
}

async function clickHeroOnCanvas(page: Page, charId: string) {
  const point = await page.evaluate(async (targetCharId) => {
    // @ts-expect-error browser-side Vite source import
    const { ecs } = await import('/src/core/ecs.ts');
    const hero = ecs.getEntities().find((entity: any) =>
      (ecs.getComponent(entity, 'charId') as { charId: string } | undefined)?.charId === targetCharId &&
      (ecs.getComponent(entity, 'faction') as { side: string } | undefined)?.side === 'player',
    );
    const transform = hero ? ecs.getComponent(hero, 'transform') as { x: number; y: number; width: number; height: number } | undefined : null;
    const canvas = document.querySelector('canvas');
    if (!transform || !(canvas instanceof HTMLCanvasElement)) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: (transform.x + transform.width / 2) * (rect.width / window.innerWidth),
      y: (transform.y + transform.height / 2) * (rect.height / window.innerHeight),
    };
  }, charId);
  if (!point) throw new Error(`Hero not found on canvas: ${charId}`);
  await page.locator('canvas').click({ position: point });
}

async function enemyHp(page: Page) {
  return page.evaluate(async () => {
    // @ts-expect-error browser-side Vite source import
    const { ecs } = await import('/src/core/ecs.ts');
    const enemy = ecs.getEntities().find((entity: any) =>
      (ecs.getComponent(entity, 'faction') as { side: string } | undefined)?.side === 'enemy',
    );
    return enemy ? (ecs.getComponent(enemy, 'health') as { current: number }).current : null;
  });
}

async function heroCooldown(page: Page, charId: string, component: 'cooldown' | 'skill') {
  return page.evaluate(async ({ charId: targetCharId, component: targetComponent }) => {
    // @ts-expect-error browser-side Vite source import
    const { ecs } = await import('/src/core/ecs.ts');
    const hero = ecs.getEntities().find((entity: any) =>
      (ecs.getComponent(entity, 'charId') as { charId: string } | undefined)?.charId === targetCharId &&
      (ecs.getComponent(entity, 'faction') as { side: string } | undefined)?.side === 'player',
    );
    return hero ? (ecs.getComponent(hero, targetComponent) as { current?: number; currentCd?: number } | undefined) : null;
  }, { charId, component });
}

async function activeSkillCooldown(page: Page, charId: string, skillId: string) {
  return page.evaluate(async ({ charId: targetCharId, skillId: targetSkillId }) => {
    // @ts-expect-error browser-side Vite source import
    const { ecs } = await import('/src/core/ecs.ts');
    const hero = ecs.getEntities().find((entity: any) =>
      (ecs.getComponent(entity, 'charId') as { charId: string } | undefined)?.charId === targetCharId &&
      (ecs.getComponent(entity, 'faction') as { side: string } | undefined)?.side === 'player',
    );
    const activeSkills = hero ? ecs.getComponent(hero, 'activeSkills') as { skills: Array<{ id: string; currentCd: number }> } | undefined : null;
    return activeSkills?.skills.find(skill => skill.id === targetSkillId)?.currentCd ?? null;
  }, { charId, skillId });
}

test.describe('Sprint 43 — честный ручной режим команды', () => {
  test('active hero можно выбрать мышью и Digit1/Digit2; Space атакует выбранным героем', async ({ page }) => {
    await loadBattleDirect(page, {
      autoMode: false,
      levelId: 2,
      selectedCharIds: ['archer', 'healer'],
      saveData: manualTeamSave,
    });

    await expect(page.locator('[data-active-hero-indicator="archer"]')).toBeVisible();
    await pressPhysical(page, 'Digit2');
    await expect(page.locator('[data-active-hero-indicator="healer"]')).toBeVisible();

    const beforeFreyaAttack = await enemyHp(page);
    await page.keyboard.press('Space');
    await expect.poll(() => enemyHp(page)).toBeLessThan(beforeFreyaAttack ?? 0);
    expect((await heroCooldown(page, 'healer', 'cooldown'))?.current).toBeGreaterThan(0);

    await clickHeroOnCanvas(page, 'archer');
    await expect(page.locator('[data-active-hero-indicator="archer"]')).toBeVisible();
    await pressPhysical(page, 'Digit2');
    await expect(page.locator('[data-active-hero-indicator="healer"]')).toBeVisible();
    await pressPhysical(page, 'Digit1');
    await expect(page.locator('[data-active-hero-indicator="archer"]')).toBeVisible();
  });

  test('Digit1/Digit2/Digit3 не срабатывают в input и вне battle mode', async ({ page }) => {
    await loadBattleDirect(page, {
      autoMode: false,
      levelId: 2,
      selectedCharIds: ['archer', 'healer', 'paladin'],
      saveData: manualTeamSave,
    });

    await expect(page.locator('[data-active-hero-indicator="archer"]')).toBeVisible();
    await page.evaluate(() => {
      const input = document.createElement('input');
      input.id = 'hero-hotkey-probe';
      document.body.appendChild(input);
      input.focus();
      input.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit2', key: '2', bubbles: true }));
    });
    await expect(page.locator('[data-active-hero-indicator="archer"]')).toBeVisible();

    await page.evaluate(() => document.getElementById('hero-hotkey-probe')?.remove());
    await pressPhysical(page, 'Digit2');
    await expect(page.locator('[data-active-hero-indicator="healer"]')).toBeVisible();

    await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { inputSystem } = await import('/src/core/inputSystem.ts');
      inputSystem.setBattleMode(false);
    });
    await pressPhysical(page, 'Digit3');
    await expect(page.locator('[data-active-hero-indicator="healer"]')).toBeVisible();
  });

  test('Фрея и Эйтан используют базовую атаку и свой skill через общий skill bar', async ({ page }) => {
    await loadBattleDirect(page, {
      autoMode: false,
      levelId: 4,
      selectedCharIds: ['archer', 'healer', 'paladin'],
      saveData: manualTeamSave,
    });

    await pressPhysical(page, 'Digit2');
    await expect(page.locator('[data-skill-slot="basic_attack_healer"][data-skill-hotkey="Space"]')).toBeVisible();
    await expect(page.locator('[data-skill-slot="passive_healer"][data-skill-hotkey="Q"]')).toBeVisible();
    await page.locator('[data-skill-slot="passive_healer"]').click();
    expect((await heroCooldown(page, 'healer', 'skill'))?.currentCd).toBeGreaterThan(0);

    await pressPhysical(page, 'Digit3');
    await expect(page.locator('[data-skill-slot="basic_attack_paladin"][data-skill-hotkey="Space"]')).toBeVisible();
    await expect(page.locator('[data-skill-slot="passive_paladin"][data-skill-hotkey="Q"]')).toBeVisible();
    const beforeEitanAttack = await enemyHp(page);
    await page.keyboard.press('Space');
    await expect.poll(() => enemyHp(page)).toBeLessThan(beforeEitanAttack ?? 0);
    await page.locator('[data-skill-slot="passive_paladin"]').click();
    expect((await heroCooldown(page, 'paladin', 'skill'))?.currentCd).toBeGreaterThan(0);
  });

  test('два manual-only боя с двумя героями завершаются без scriptEngine', async ({ page }) => {
    await loadBattleDirect(page, {
      autoMode: false,
      levelId: 2,
      selectedCharIds: ['archer', 'healer'],
      saveData: manualWinSave,
    });
    await page.keyboard.press('Space');
    await pressPhysical(page, 'Digit2');
    await page.keyboard.press('Space');
    await waitForResultOverlay(page);
    await expect(page.locator('#result-title')).toContainText('ПОБЕДА');
    const l2ScriptRunning = await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { scriptEngine } = await import('/src/core/scriptEngine.ts');
      return scriptEngine.isRunning();
    });
    expect(l2ScriptRunning).toBe(false);

    await loadBattleDirect(page, {
      autoMode: false,
      levelId: 3,
      selectedCharIds: ['archer', 'healer'],
      saveData: manualWinSave,
    });
    await page.keyboard.press('KeyW');
    await waitForResultOverlay(page);
    await expect(page.locator('#result-title')).toContainText('ПОБЕДА');
    const l3ScriptRunning = await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { scriptEngine } = await import('/src/core/scriptEngine.ts');
      return scriptEngine.isRunning();
    });
    expect(l3ScriptRunning).toBe(false);
  });

  test('KeyQ/KeyW/KeyE запускают skill slots и не переключают интерфейсные вкладки', async ({ page }) => {
    await loadBattleDirect(page, {
      autoMode: false,
      levelId: 2,
      selectedCharIds: ['archer', 'healer'],
      saveData: manualTeamSave,
    });

    await page.evaluate(() => {
      (document.querySelector('.tab-btn[data-tab="party"]') as HTMLButtonElement | null)?.click();
    });
    await expect(page.locator('#tab-party')).toHaveClass(/active/);

    await page.keyboard.press('KeyQ');
    await expect(page.locator('#tab-party')).toHaveClass(/active/);
    expect(await activeSkillCooldown(page, 'archer', 'precise_shot')).toBeGreaterThan(0);

    await pressPhysical(page, 'Digit2');
    await page.keyboard.press('KeyQ');
    await expect(page.locator('#tab-party')).toHaveClass(/active/);
    expect((await heroCooldown(page, 'healer', 'skill'))?.currentCd).toBeGreaterThan(0);
  });

  test('третий skill slot Лиры запускает Осколки кликом и KeyE', async ({ page }) => {
    await loadBattleDirect(page, {
      autoMode: false,
      levelId: 2,
      selectedCharIds: ['archer', 'healer'],
      saveData: archerShrapnelSave,
    });

    await pressPhysical(page, 'Digit1');
    const shrapnelSlot = page.locator('[data-skill-slot="shrapnel"][data-skill-hotkey="E"]');
    await expect(shrapnelSlot).toBeVisible();

    await shrapnelSlot.click();
    expect(await activeSkillCooldown(page, 'archer', 'shrapnel')).toBeGreaterThan(0);

    await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { ecs } = await import('/src/core/ecs.ts');
      const archer = ecs.getEntities().find((entity: any) =>
        (ecs.getComponent(entity, 'charId') as { charId: string } | undefined)?.charId === 'archer' &&
        (ecs.getComponent(entity, 'faction') as { side: string } | undefined)?.side === 'player',
      );
      const activeSkills = archer ? ecs.getComponent(archer, 'activeSkills') as { skills: Array<{ id: string; currentCd: number }> } | undefined : null;
      const shrapnel = activeSkills?.skills.find(skill => skill.id === 'shrapnel');
      if (shrapnel) shrapnel.currentCd = 0;
    });

    await page.keyboard.press('KeyE');
    expect(await activeSkillCooldown(page, 'archer', 'shrapnel')).toBeGreaterThan(0);
  });
});
