import { expect, Page, test } from 'playwright/test';

type PrepSetup = {
  reset?: boolean;
  unlockHealer?: boolean;
  items?: string[];
  equipment?: Array<{ charId: 'archer' | 'healer' | 'paladin'; slot: 'weapon' | 'armor' | 'relic'; itemId: string }>;
};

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

async function openPreparation(page: Page, setup: PrepSetup) {
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => (window as Window & { __AUTO_RPG_READY__?: boolean }).__AUTO_RPG_READY__ === true);

  await page.evaluate(async ({ reset, unlockHealer, items, equipment }) => {
    const [{ roster }, { showPreparationScreen }] = await Promise.all([
      // @ts-expect-error browser-side Vite source import
      import('/src/core/roster.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/ui/preparationScreen.ts'),
    ]);

    if (reset !== false) roster.reset();
    if (unlockHealer) roster.unlock('healer');
    items?.forEach(itemId => roster.addItem(itemId));
    equipment?.forEach(entry => roster.setEquipment(entry.charId, entry.slot, entry.itemId));

    const worldOverlay = Array.from(document.body.children).find((element) =>
      element.textContent?.includes('ГЛАВА 1') &&
      window.getComputedStyle(element).position === 'fixed',
    );
    worldOverlay?.remove();

    void showPreparationScreen({
      levelId: 1,
      scripts: new Map([['archer', []], ['healer', []]]),
      missionName: 'Тест экипировки',
      missionEnemies: '1 Громила',
    });
  }, setup);

  await page.waitForSelector('[data-prep-equipment-section="true"]');
}

async function readStat(page: Page, statKey: string) {
  return page.locator(`[data-equipment-stat="${statKey}"] div`).nth(1).textContent();
}

async function loadBattleForLoot(page: Page) {
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => (window as Window & { __AUTO_RPG_READY__?: boolean }).__AUTO_RPG_READY__ === true);

  await page.evaluate(async () => {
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

    roster.reset();
    const archer = roster.getState('archer');
    if (archer) archer.atk = 200;

    const worldOverlay = Array.from(document.body.children).find((element) =>
      element.textContent?.includes('ГЛАВА 1') &&
      window.getComputedStyle(element).position === 'fixed',
    );
    worldOverlay?.remove();
    document.getElementById('dialogue-overlay')?.remove();

    const attackRules: RuleLike[] = [
      {
        id: 'attack',
        enabled: true,
        condition: { subject: 'current_enemy', predicate: 'exists', param: null },
        action: { type: 'attack', param: null },
      },
    ];

    levelManager.loadLevel(1, ['archer'], 'Трофейный бой', 's1');
    nodeEditor.setCharScripts(new Map([['archer', attackRules]]));
    scriptEngine.start();
  });
}

test.describe('Спринт 20 — Equipment and loot', () => {
  test.setTimeout(180000);

  test('экипировка меняет статы, один предмет нельзя надеть на двоих, состояние переживает reload', async ({ page }) => {
    await openPreparation(page, {
      reset: true,
      unlockHealer: true,
      items: ['hunter_bow', 'leather_jerkin', 'bloodstone'],
    });

    await expect(await readStat(page, 'atk')).toContain('12');
    await page.locator('[data-slot-select="weapon"]').selectOption('hunter_bow');
    await page.locator('[data-slot-select="armor"]').selectOption('leather_jerkin');
    await page.locator('[data-slot-select="relic"]').selectOption('bloodstone');

    await expect(await readStat(page, 'atk')).toContain('12 → 16');
    await expect(await readStat(page, 'hp')).toContain('200 → 215');

    await page.locator('[data-equipment-char="healer"]').click();
    const healerRelicOptionsBefore = await page.locator('[data-slot-select="relic"] option').allTextContents();
    expect(healerRelicOptionsBefore).not.toContain('Камень крови');

    await page.locator('[data-equipment-char="archer"]').click();
    await page.locator('[data-slot-select="relic"]').selectOption('');
    await page.locator('[data-equipment-char="healer"]').click();

    const healerRelicOptionsAfter = await page.locator('[data-slot-select="relic"] option').allTextContents();
    expect(healerRelicOptionsAfter).toContain('Камень крови');
    await page.locator('[data-slot-select="relic"]').selectOption('bloodstone');

    await openPreparation(page, { reset: false, unlockHealer: true });
    await expect(page.locator('[data-slot-select="weapon"]')).toHaveValue('hunter_bow');
    await expect(page.locator('[data-slot-select="armor"]')).toHaveValue('leather_jerkin');
    await page.locator('[data-equipment-char="healer"]').click();
    await expect(page.locator('[data-slot-select="relic"]')).toHaveValue('bloodstone');
  });

  test('после победы с дропом появляется трофей, выбранный предмет добавляется в roster и доступен после reload', async ({ page }) => {
    await page.addInitScript(() => {
      Math.random = () => 0;
      (window as Window & { __AUTO_RPG_TEST_FORCE_LOOT__?: boolean }).__AUTO_RPG_TEST_FORCE_LOOT__ = true;
      if (!sessionStorage.getItem('__s20_loot_bootstrap__')) {
        localStorage.clear();
        sessionStorage.setItem('__s20_loot_bootstrap__', '1');
      }
    });

    await loadBattleForLoot(page);
    await page.waitForSelector('#result-overlay', { state: 'visible', timeout: 30000 });
    await page.getByRole('button', { name: 'Трофей *' }).click();

    const pickedItemId = await page.locator('[data-loot-card]').first().getAttribute('data-loot-card');
    expect(pickedItemId).toBeTruthy();
    await page.locator('[data-loot-card]').first().click();
    await page.locator('#result-btn').click();
    await expect(page.locator('#result-overlay')).toBeHidden();

    await expect.poll(async () => {
      return page.evaluate(async () => {
        // @ts-expect-error browser-side Vite source import
        const { roster } = await import('/src/core/roster.ts');
        return roster.getOwnedItemIds();
      });
    }, { timeout: 10000 }).toContain(pickedItemId!);

    await openPreparation(page, { reset: false });
    const optionValues = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLOptionElement>('[data-slot-select] option'))
        .map(option => option.value)
        .filter(Boolean),
    );
    expect(optionValues).toContain(pickedItemId!);
  });

  test('экран трофея можно пропустить без добавления предмета в roster', async ({ page }) => {
    await page.addInitScript(() => {
      Math.random = () => 0;
      (window as Window & { __AUTO_RPG_TEST_FORCE_LOOT__?: boolean }).__AUTO_RPG_TEST_FORCE_LOOT__ = true;
      if (!sessionStorage.getItem('__s20_loot_skip_bootstrap__')) {
        localStorage.clear();
        sessionStorage.setItem('__s20_loot_skip_bootstrap__', '1');
      }
    });

    await loadBattleForLoot(page);
    await page.waitForSelector('#result-overlay', { state: 'visible', timeout: 30000 });
    await page.getByRole('button', { name: 'Трофей *' }).click();
    await page.getByRole('button', { name: 'Пропустить трофей' }).click();
    await page.locator('#result-btn').click();
    await expect(page.locator('#result-overlay')).toBeHidden();

    await expect.poll(async () => {
      return page.evaluate(async () => {
        // @ts-expect-error browser-side Vite source import
        const { roster } = await import('/src/core/roster.ts');
        return roster.getOwnedItemIds().length;
      });
    }, { timeout: 10000 }).toBe(0);
  });
});
