import { expect, Page, test } from 'playwright/test';
import { dismissDialogs } from './helpers';

const unlockedProfileSave = {
  states: [
    {
      id: 'archer',
      level: 1,
      xp: 50,
      maxHp: 200,
      atk: 12,
      def: 8,
      cd: 1.2,
      unlocked: true,
      skillPoints: 0,
      unlockedNodes: [],
      equipment: { weapon: null, armor: null, relic: null },
    },
    {
      id: 'healer',
      level: 1,
      xp: 0,
      maxHp: 80,
      atk: 5,
      def: 3,
      cd: 2,
      unlocked: false,
      skillPoints: 0,
      unlockedNodes: [],
      equipment: { weapon: null, armor: null, relic: null },
    },
    {
      id: 'paladin',
      level: 1,
      xp: 0,
      maxHp: 300,
      atk: 8,
      def: 20,
      cd: 1.8,
      unlocked: false,
      skillPoints: 0,
      unlockedNodes: [],
      equipment: { weapon: null, armor: null, relic: null },
    },
    {
      id: 'zara',
      level: 1,
      xp: 0,
      maxHp: 110,
      atk: 18,
      def: 4,
      cd: 1.9,
      unlocked: false,
      skillPoints: 0,
      unlockedNodes: [],
      equipment: { weapon: null, armor: null, relic: null },
    },
    {
      id: 'kaios',
      level: 1,
      xp: 0,
      maxHp: 240,
      atk: 20,
      def: 6,
      cd: 1.4,
      unlocked: false,
      skillPoints: 0,
      unlockedNodes: [],
      equipment: { weapon: null, armor: null, relic: null },
    },
    {
      id: 'grim',
      level: 1,
      xp: 0,
      maxHp: 140,
      atk: 11,
      def: 8,
      cd: 1.8,
      unlocked: false,
      skillPoints: 0,
      unlockedNodes: [],
      equipment: { weapon: null, armor: null, relic: null },
    },
  ],
  inventory: [],
  essence: 0,
};

async function waitForApp(page: Page) {
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => (window as Window & { __AUTO_RPG_READY__?: boolean }).__AUTO_RPG_READY__ === true);
}

async function openPreparation(page: Page, nodeName = 'Дорога') {
  await page.evaluate(() => {
    document.getElementById('unlock-btn')?.click();
    (document.querySelector('#dialogue-overlay button') as HTMLElement | null)?.click();
  });
  await page.waitForTimeout(250);

  await page.evaluate((name: string) => {
    const nodes = [...document.querySelectorAll<HTMLElement>('[style*="cursor: pointer"]')];
    const node = nodes.find((candidate) => candidate.textContent?.includes(name)) ?? nodes[0];
    node?.click();
  }, nodeName);
  await page.waitForTimeout(500);

  await page.evaluate(() => {
    const startBtn = [...document.querySelectorAll<HTMLButtonElement>('button')]
      .find((button) => button.textContent?.toUpperCase().includes('НАЧАТЬ'));
    startBtn?.click();
  });
  await page.waitForTimeout(1000);
}

async function startBattleFromPreparation(page: Page) {
  await page.evaluate(() => {
    const startBtn = [...document.querySelectorAll<HTMLButtonElement>('button')]
      .find((button) => button.textContent?.includes('НАЧАТЬ БОЙ'));
    startBtn?.click();
  });
  await dismissDialogs(page);
  await page.waitForFunction(
    () => document.getElementById('bottom-bar')?.classList.contains('battle-mode'),
    { timeout: 12000 },
  );
}

test.describe('Спринт 24 — онбординг и поток сессии', () => {
  test('новый профиль проходит первый бой вручную и открывает автоматизацию после победы', async ({ page }) => {
    await page.addInitScript(() => localStorage.clear());
    await waitForApp(page);
    await openPreparation(page);

    await expect(page.locator('[data-automation-locked="true"]')).toContainText('Первый бой проходит вручную');
    await expect(page.locator('button').filter({ hasText: '🔒 Скрипты' })).toBeVisible();
    await expect(page.locator('text=Начни с шаблона:')).toHaveCount(0);

    await startBattleFromPreparation(page);

    await expect(page.locator('#battle-script-panel')).toContainText('Скрипты откроются после этой победы');
    await expect(page.locator('#battle-skip-btn')).toBeHidden();
    await page.locator('.speed-btn[data-speed="4"]').click();
    await page.locator('.speed-btn[data-speed="8"]').click();
    await expect(page.locator('.speed-btn[data-speed="8"]')).toHaveClass(/active/);

    const beforeAttack = await page.evaluate(async () => {
      const [{ ecs }] = await Promise.all([
        // @ts-expect-error browser-side Vite source import
        import('/src/core/ecs.ts'),
      ]);
      const target = ecs.getEntities().find((entity: any) =>
        (ecs.getComponent(entity, 'faction') as { side: string } | undefined)?.side === 'enemy',
      );
      return target ? (ecs.getComponent(target, 'health') as { current: number }).current : null;
    });
    await page.keyboard.press('Space');
    await page.waitForTimeout(250);
    const afterAttack = await page.evaluate(async () => {
      const [{ ecs }] = await Promise.all([
        // @ts-expect-error browser-side Vite source import
        import('/src/core/ecs.ts'),
      ]);
      const target = ecs.getEntities().find((entity: any) =>
        (ecs.getComponent(entity, 'faction') as { side: string } | undefined)?.side === 'enemy',
      );
      return target ? (ecs.getComponent(target, 'health') as { current: number }).current : null;
    });
    expect(afterAttack).not.toBeNull();
    expect(beforeAttack).not.toBeNull();
    expect(afterAttack!).toBeLessThan(beforeAttack!);

    await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { battleSystem } = await import('/src/core/battleSystem.ts');
      void battleSystem.onVictory?.();
    });

    await expect(page.locator('#result-overlay')).toBeVisible();
    await page.waitForFunction(() =>
      [...document.querySelectorAll<HTMLButtonElement>('#result-box button')]
        .some((button) => button.textContent?.trim() === 'Рост'),
    );
    await page.getByRole('button', { name: 'Рост' }).click();
    await expect(page.locator('#result-detail')).toContainText('Автоматизация открыта');

    const automationUnlocked = await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { roster } = await import('/src/core/roster.ts');
      return roster.isAutomationUnlocked();
    });
    expect(automationUnlocked).toBe(true);
  });

  test('старый сейв с прогрессом не получает tutorial-lock на первом уровне', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
    }, unlockedProfileSave);

    await waitForApp(page);
    await openPreparation(page);

    await expect(page.locator('[data-automation-locked="true"]')).toHaveCount(0);
    await expect(page.locator('button').filter({ hasText: '⚡ Скрипты' })).toBeVisible();
    await page.locator('button').filter({ hasText: '⚡ Скрипты' }).click();
    await expect(page.locator('text=СКРИПТЫ:')).toBeVisible();
    await expect(page.locator('.rule-row')).toHaveCount(3);
  });

  test('skip на unlocked-профиле использует тот же result overlay и начисляет прогресс', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
    }, unlockedProfileSave);

    await waitForApp(page);
    await openPreparation(page);
    await page.locator('button').filter({ hasText: '⚡ Скрипты' }).click();
    await startBattleFromPreparation(page);

    await expect(page.locator('#battle-skip-btn')).toBeVisible();
    await page.locator('#battle-skip-btn').click();

    await expect(page.locator('#result-overlay')).toBeVisible();
    await expect(page.locator('#result-title')).toContainText('ПОБЕДА');
    await expect(page.locator('#result-detail')).toContainText('skip-симуляцию');

    const progress = await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { roster } = await import('/src/core/roster.ts');
      return {
        xp: roster.getState('archer')?.xp ?? 0,
        essence: roster.getEssence(),
      };
    });
    expect(progress).toEqual({ xp: 50, essence: 10 });
  });
});
