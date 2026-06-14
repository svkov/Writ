import { expect, Page, test } from 'playwright/test';
import { dismissTitleScreen } from './helpers';

const unlockedProfileSave = {
  states: [
    { id: 'archer', level: 1, xp: 50, maxHp: 200, atk: 12, def: 8, cd: 1.2, unlocked: true, skillPoints: 0, unlockedNodes: [], equipment: { weapon: null, armor: null, relic: null } },
    { id: 'healer', level: 1, xp: 0, maxHp: 80, atk: 5, def: 3, cd: 2, unlocked: false, skillPoints: 0, unlockedNodes: [], equipment: { weapon: null, armor: null, relic: null } },
    { id: 'paladin', level: 1, xp: 0, maxHp: 300, atk: 8, def: 20, cd: 1.8, unlocked: false, skillPoints: 0, unlockedNodes: [], equipment: { weapon: null, armor: null, relic: null } },
    { id: 'zara', level: 1, xp: 0, maxHp: 110, atk: 18, def: 4, cd: 1.9, unlocked: false, skillPoints: 0, unlockedNodes: [], equipment: { weapon: null, armor: null, relic: null } },
    { id: 'kaios', level: 1, xp: 0, maxHp: 240, atk: 20, def: 6, cd: 1.4, unlocked: false, skillPoints: 0, unlockedNodes: [], equipment: { weapon: null, armor: null, relic: null } },
    { id: 'grim', level: 1, xp: 0, maxHp: 140, atk: 11, def: 8, cd: 1.8, unlocked: false, skillPoints: 0, unlockedNodes: [], equipment: { weapon: null, armor: null, relic: null } },
  ],
  inventory: [],
  essence: 0,
};

async function waitForApp(page: Page) {
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => (window as Window & { __AUTO_RPG_READY__?: boolean }).__AUTO_RPG_READY__ === true);
}

async function openPreparation(page: Page) {
  await dismissTitleScreen(page);
  await page.evaluate(() => {
    document.getElementById('unlock-btn')?.click();
    (document.querySelector('#dialogue-overlay button') as HTMLElement | null)?.click();
  });
  await page.waitForTimeout(250);

  await page.evaluate(() => {
    const nodes = [...document.querySelectorAll<HTMLElement>('[style*="cursor: pointer"]')];
    const node = nodes.find((candidate) => candidate.textContent?.includes('Дорога')) ?? nodes[0];
    node?.click();
  });
  await page.waitForTimeout(500);

  await page.evaluate(() => {
    const startBtn = [...document.querySelectorAll<HTMLButtonElement>('button')]
      .find((button) => button.textContent?.trim() === 'НАЧАТЬ');
    startBtn?.click();
  });
  await page.waitForSelector('[data-prep-threats="true"]');
}

async function openWorkshop(page: Page, setup: {
  unlockHealer?: boolean;
  items?: string[];
  equipment?: Array<{ charId: 'archer' | 'healer' | 'paladin'; slot: 'weapon' | 'armor' | 'relic'; itemId: string }>;
  initialSection?: 'characters' | 'skills' | 'equipment' | 'recruits';
} = {}) {
  await waitForApp(page);
  await page.evaluate(async ({ unlockHealer, items, equipment, initialSection }) => {
    const [{ roster }, { showWorkshopScreen }] = await Promise.all([
      // @ts-expect-error browser-side Vite source import
      import('/src/core/roster.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/ui/workshopScreen.ts'),
    ]);

    localStorage.clear();
    roster.reset();
    if (unlockHealer) roster.unlock('healer');
    items?.forEach(itemId => roster.addItem(itemId));
    equipment?.forEach(entry => roster.setEquipment(entry.charId, entry.slot, entry.itemId));

    const worldOverlay = Array.from(document.body.children).find((element) =>
      element.textContent?.includes('ГЛАВА') &&
      window.getComputedStyle(element).position === 'fixed',
    );
    worldOverlay?.remove();

    void showWorkshopScreen({ initialSection: initialSection ?? 'equipment' });
  }, setup);

  if ((setup.initialSection ?? 'equipment') === 'equipment') {
    await page.waitForSelector('[data-workshop-equipment="true"]');
    return;
  }

  await page.waitForSelector('[data-workshop-tab]');
}

test.describe('Спринт 25 — preparation pre-flight', () => {
  test('подготовка показывает только короткий pre-flight и явный мост в Мастерскую', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
    }, unlockedProfileSave);

    await waitForApp(page);
    await openPreparation(page);

    await expect(page.locator('[data-prep-threats="true"]')).toBeVisible();
    await expect(page.locator('[data-prep-hero-preview="true"]')).toBeVisible();
    await expect(page.locator('button').filter({ hasText: '⚡ Скрипты' })).toBeVisible();
    await expect(page.locator('button').filter({ hasText: '🎮 Вручную' })).toBeVisible();
    await expect(page.locator('button').filter({ hasText: 'НАЧАТЬ БОЙ' })).toBeVisible();
    await expect(page.locator('[data-prep-equipment-section="true"]')).toHaveCount(0);
    await expect(page.locator('[data-recruit-card]')).toHaveCount(0);
    await expect(page.locator('[data-open-workshop="true"]')).toBeVisible();
  });

  test('переход в Мастерскую возвращает обратно в ту же подготовку', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
    }, unlockedProfileSave);

    await waitForApp(page);
    await openPreparation(page);

    await page.locator('[data-open-workshop="true"]').click();
    await expect(page.locator('text=МАСТЕРСКАЯ')).toBeVisible();
    await page.getByRole('button', { name: '← К подготовке' }).click();

    await expect(page.locator('[data-prep-threats="true"]')).toBeVisible();
    await expect(page.locator('[data-prep-char="archer"]')).toContainText('Лира');
    await expect(page.locator('button').filter({ hasText: 'НАЧАТЬ БОЙ' })).toBeVisible();
  });

  test('карточки инвентаря показывают владельца и фильтр "Можно надеть" учитывает героя', async ({ page }) => {
    await openWorkshop(page, {
      unlockHealer: true,
      items: ['hunter_bow', 'restoration_wand', 'bloodstone'],
      equipment: [{ charId: 'archer', slot: 'relic', itemId: 'bloodstone' }],
    });

    await page.locator('[data-equipment-char="healer"]').click();
    await expect(page.locator('[data-item-card="bloodstone"]')).toContainText('Камень крови');
    await expect(page.locator('[data-owner-badge="bloodstone"]')).toContainText('На Лире');
    await expect(page.locator('[data-item-card="bloodstone"]')).toContainText('Реликвия');
    await expect(page.locator('[data-item-card="bloodstone"]')).toContainText('Необычный');
    await expect(page.locator('[data-item-card="bloodstone"]')).toContainText('Убийство лечит носителя на 10 HP');

    await page.locator('[data-inventory-filter="equippable"]').click();
    await expect(page.locator('[data-item-card="restoration_wand"]')).toBeVisible();
    await expect(page.locator('[data-item-card="hunter_bow"]')).toHaveCount(0);
    await expect(page.locator('[data-item-card="bloodstone"]')).toHaveCount(0);
  });

  test('Мастерская показывает крупного героя и разделы переключаются без потери выбранного персонажа', async ({ page }) => {
    await openWorkshop(page, {
      unlockHealer: true,
      items: ['hunter_bow', 'bloodstone'],
      equipment: [{ charId: 'archer', slot: 'relic', itemId: 'bloodstone' }],
      initialSection: 'characters',
    });

    await expect(page.locator('[data-workshop-hero="true"]')).toContainText('Лира');
    await expect(page.locator('[data-workshop-hero="true"]')).toContainText('Накопленный импульс');

    await page.locator('[data-workshop-roster="healer"]').click();
    await expect(page.locator('[data-workshop-hero="true"]')).toContainText('Фрея');

    await page.locator('[data-workshop-tab="skills"]').click();
    await expect(page.locator('[data-skilltree-root="1"]')).toBeVisible();

    await page.locator('[data-workshop-tab="equipment"]').click();
    await expect(page.locator('[data-workshop-equipment="true"]')).toBeVisible();
    await expect(page.locator('[data-workshop-equipment="true"]')).toContainText('Фрея: надень предмет кликом по карточке.');

    await page.locator('[data-workshop-tab="recruits"]').click();
    await expect(page.locator('[data-recruit-card="zara"]')).toBeVisible();
    await page.locator('[data-workshop-tab="characters"]').click();
    await expect(page.locator('[data-workshop-hero="true"]')).toContainText('Фрея');
  });
});
