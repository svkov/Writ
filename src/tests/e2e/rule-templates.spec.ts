import { test, expect } from 'playwright/test';
import { Page } from 'playwright/test';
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

async function openPreparationScreen(page: Page) {
  await page.addInitScript((saveData) => {
    localStorage.clear();
    localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
  }, unlockedProfileSave);

  await page.goto('/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  await dismissTitleScreen(page);

  // Закрыть начальные оверлеи
  await page.evaluate(() => {
    document.getElementById('unlock-btn')?.click();
    (document.querySelector('#dialogue-overlay button') as HTMLElement)?.click();
  });
  await page.waitForTimeout(300);

  // Кликнуть ноду карты мира по имени (не sandbox-кнопку)
  await page.evaluate(() => {
    const nodes = [...document.querySelectorAll<HTMLElement>('[style*="cursor: pointer"]')];
    const node = nodes.find(n => n.textContent?.includes('Дорога') || n.textContent?.includes('Стычка') || n.textContent?.includes('Лагерь'))
      ?? nodes.find(n => !n.textContent?.includes('Тест-стенд'));
    node?.click();
  });
  await page.waitForTimeout(600);

  // Нажать НАЧАТЬ на сайд-панели карты (открывает экран подготовки)
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')]
      .find(b => b.textContent?.trim() === 'НАЧАТЬ');
    (btn as HTMLElement)?.click();
  });
  await page.waitForTimeout(1500);

  await page.evaluate(() => {
    const autoBtn = [...document.querySelectorAll<HTMLButtonElement>('button')]
      .find((button) => button.textContent?.includes('⚡ Скрипты'));
    autoBtn?.click();
  });
  await page.waitForTimeout(300);
}

test.describe('rule templates', () => {
  test('сбросить к шаблону восстанавливает правила', async ({ page }) => {
    await openPreparationScreen(page);

    // Убедимся, что мы на экране подготовки (ищем "НАЧАТЬ БОЙ")
    const hasBattleBtn = await page.evaluate(() =>
      [...document.querySelectorAll('button')].some(b => b.textContent?.includes('НАЧАТЬ БОЙ'))
    );
    expect(hasBattleBtn).toBe(true);

    // Удалить все существующие правила по одной
    for (let i = 0; i < 10; i++) {
      const deleted = await page.evaluate(() => {
        const btn = [...document.querySelectorAll<HTMLButtonElement>('button')]
          .find(b => b.textContent?.trim() === '✕');
        if (btn) { btn.click(); return true; }
        return false;
      });
      if (!deleted) break;
      await page.waitForTimeout(200);
    }

    // Панель шаблонов должна быть видна
    await expect(page.locator('[data-template-panel]')).toBeVisible();

    // Применить шаблон "Ротация скиллов"
    await page.evaluate(() => {
      const tplBtn = [...document.querySelectorAll<HTMLButtonElement>('button')]
        .find(b => b.textContent?.includes('Ротация скиллов'));
      tplBtn?.click();
    });
    await page.waitForTimeout(400);

    // Правила должны появиться
    const ruleCount = await page.locator('input[placeholder="✏ Название правила..."]').count();
    expect(ruleCount).toBeGreaterThan(0);

    // Кнопка сброса должна быть видна
    const resetVisible = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLButtonElement>('button')]
        .some(b => b.textContent?.includes('Сбросить к шаблону'))
    );
    expect(resetVisible).toBe(true);

    // Изменить название первого правила
    const labelInput = page.locator('input[placeholder="✏ Название правила..."]').first();
    await labelInput.fill('МОЁ НАЗВАНИЕ');
    await page.waitForTimeout(200);

    // Нажать "Сбросить к шаблону"
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll<HTMLButtonElement>('button')]
        .find(b => b.textContent?.includes('Сбросить к шаблону'));
      btn?.click();
    });
    await page.waitForTimeout(400);

    // Название первого правила должно сброситься
    const labelAfterReset = await page.locator('input[placeholder="✏ Название правила..."]').first().inputValue();
    expect(labelAfterReset).not.toBe('МОЁ НАЗВАНИЕ');
  });
});
