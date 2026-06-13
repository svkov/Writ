import { expect, Page, test } from 'playwright/test';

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
});
