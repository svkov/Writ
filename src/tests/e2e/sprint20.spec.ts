import { expect, Page, test } from 'playwright/test';
import { fastGoto } from './helpers';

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

async function openWorkshop(page: Page, setup: PrepSetup) {
  await fastGoto(page);

  await page.evaluate(async ({ reset, unlockHealer, items, equipment }) => {
    const [{ roster }, { showWorkshopScreen }] = await Promise.all([
      // @ts-expect-error browser-side Vite source import
      import('/src/core/roster.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/ui/workshopScreen.ts'),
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

    void showWorkshopScreen({ initialSection: 'equipment' });
  }, setup);

  await page.waitForSelector('[data-workshop-equipment="true"]');
}

async function readStat(page: Page, statKey: string) {
  return page.locator(`[data-equipment-stat="${statKey}"] div`).nth(1).textContent();
}

async function loadBattleForLoot(page: Page) {
  await fastGoto(page);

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
    roster.markFirstAutoWinShown(); // эти тесты про лут, а не про праздник — пропустить celebration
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
    await openWorkshop(page, {
      reset: true,
      unlockHealer: true,
      items: ['hunter_bow', 'leather_jerkin', 'bloodstone'],
    });

    await expect(await readStat(page, 'atk')).toContain('12');
    await page.locator('[data-item-card="hunter_bow"]').click();
    await page.locator('[data-item-card="leather_jerkin"]').click();
    await page.locator('[data-item-card="bloodstone"]').click();

    await expect(await readStat(page, 'atk')).toContain('12 → 16');
    await expect(await readStat(page, 'hp')).toContain('200 → 215');
    await expect(page.locator('[data-owner-badge="bloodstone"]')).toContainText('На Лире');

    await page.locator('[data-equipment-char="healer"]').click();
    await expect(page.locator('[data-item-card="bloodstone"]')).toHaveAttribute('data-item-state', 'occupied');
    await expect(page.locator('[data-item-card="bloodstone"]')).toContainText('Надето на Лире');
    await page.locator('[data-inventory-filter="equippable"]').click();
    await expect(page.locator('[data-item-card="bloodstone"]')).toHaveCount(0);

    await page.locator('[data-equipment-char="archer"]').click();
    await page.locator('[data-item-card="bloodstone"]').click();
    await page.locator('[data-equipment-char="healer"]').click();
    await page.locator('[data-inventory-filter="all"]').click();

    await expect(page.locator('[data-item-card="bloodstone"]')).toHaveAttribute('data-item-state', 'available');
    await page.locator('[data-item-card="bloodstone"]').click();

    await openWorkshop(page, { reset: false, unlockHealer: true });
    await expect(page.locator('[data-item-card="hunter_bow"]')).toHaveAttribute('data-item-state', 'equipped');
    await expect(page.locator('[data-item-card="leather_jerkin"]')).toHaveAttribute('data-item-state', 'equipped');
    await page.locator('[data-equipment-char="healer"]').click();
    await expect(page.locator('[data-item-card="bloodstone"]')).toHaveAttribute('data-item-state', 'equipped');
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

    const pickedItemId = await page.locator('[data-loot-card]').first().getAttribute('data-loot-card');
    expect(pickedItemId).toBeTruthy();
    await page.evaluate(() => {
      (document.querySelector('[data-loot-card]') as HTMLButtonElement | null)?.click();
    });
    await page.evaluate(() => {
      (document.getElementById('result-btn') as HTMLButtonElement | null)?.click();
    });
    await expect(page.locator('#result-overlay')).toBeHidden();

    await expect.poll(async () => {
      return page.evaluate(async () => {
        // @ts-expect-error browser-side Vite source import
        const { roster } = await import('/src/core/roster.ts');
        return roster.getOwnedItemIds();
      });
    }, { timeout: 10000 }).toContain(pickedItemId!);

    await openWorkshop(page, { reset: false });
    await expect(page.locator(`[data-item-card="${pickedItemId}"]`)).toBeVisible();
  });

  test('трофей подтверждается на result overlay без отдельного skip-экрана', async ({ page }) => {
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
    await expect(page.getByRole('button', { name: 'Пропустить трофей' })).toHaveCount(0);
    const pickedItemId = await page.locator('[data-loot-card]').first().getAttribute('data-loot-card');
    expect(pickedItemId).toBeTruthy();
    await page.evaluate(() => {
      (document.getElementById('result-btn') as HTMLButtonElement | null)?.click();
    });
    await expect(page.locator('#result-overlay')).toBeHidden();

    await expect.poll(async () => {
      return page.evaluate(async () => {
        // @ts-expect-error browser-side Vite source import
        const { roster } = await import('/src/core/roster.ts');
        return roster.getOwnedItemIds();
      });
    }, { timeout: 10000 }).toContain(pickedItemId!);
  });
});
