import { Page } from 'playwright/test';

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

/**
 * Закрывает диалоговые оверлеи (#dialogue-overlay).
 */
export async function dismissDialogs(page: Page, maxAttempts = 15) {
  for (let i = 0; i < maxAttempts; i++) {
    const visible = await page.evaluate(() => {
      const o = document.getElementById('dialogue-overlay');
      return !!(o && window.getComputedStyle(o).display !== 'none');
    });
    if (!visible) break;
    await page.evaluate(() => (document.querySelector('#dialogue-overlay button') as HTMLElement)?.click());
    await page.waitForTimeout(350);
  }
}

/**
 * Полный путь от загрузки страницы до активного боя.
 *
 * Флоу: карта мира → выбор ноды → НАЧАТЬ (сайд-панель)
 *       → экран подготовки → НАЧАТЬ БОЙ → закрыть нарративы → бой запущен.
 *
 * @param autoMode     включить автоматический режим скрипта (default: true)
 * @param nodeName     подстрока имени ноды на карте (default: 'Дорога')
 * @param ensureRules  добавить правило через «+ Добавить правило» если правил нет (default: false)
 */
export async function navigateToBattle(
  page: Page,
  { autoMode = true, nodeName = 'Дорога', ensureRules = false } = {},
) {
  await page.addInitScript((saveData) => {
    localStorage.clear();
    if (saveData) {
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
    }
  }, autoMode ? unlockedProfileSave : null);

  await page.goto('/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

  // Закрыть начальные оверлеи
  await page.evaluate(() => {
    document.getElementById('unlock-btn')?.click();
    (document.querySelector('#dialogue-overlay button') as HTMLElement)?.click();
  });
  await page.waitForTimeout(300);

  // Кликнуть на ноду карты мира
  await page.evaluate((name: string) => {
    const nodes = [...document.querySelectorAll<HTMLElement>('[style*="cursor: pointer"]')];
    const node = nodes.find(n => n.textContent?.includes(name)) ?? nodes[0];
    node?.click();
  }, nodeName);
  await page.waitForTimeout(600);

  // НАЧАТЬ на сайд-панели карты мира (resolves showWorldMap)
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')]
      .find(b => b.textContent?.trim() === 'НАЧАТЬ');
    (btn as HTMLElement)?.click();
  });
  await page.waitForTimeout(1500);
  await page.waitForSelector('[data-prep-threats="true"]');

  // Экран подготовки — если нужно, добавить правило
  if (ensureRules) {
    const hasRules = await page.evaluate(
      () => document.querySelectorAll('.rule-row').length > 0,
    );
    if (!hasRules) {
      await page.evaluate(() => document.getElementById('add-rule-btn')?.click());
      await page.waitForTimeout(400);
    }
  }

  // Экран подготовки — включить авторежим, нажать «НАЧАТЬ БОЙ»
  await page.evaluate((auto: boolean) => {
    if (auto) {
      const autoBtn = [...document.querySelectorAll<HTMLButtonElement>('button')]
        .find(b => b.textContent?.includes('⚡ Скрипты'));
      autoBtn?.click();
    }
    const btn = [...document.querySelectorAll('button')]
      .find(b => b.textContent?.includes('НАЧАТЬ БОЙ'));
    (btn as HTMLElement)?.click();
  }, autoMode);
  await page.waitForTimeout(2000);

  // Закрыть нарративные диалоги
  await dismissDialogs(page);
  await page.waitForTimeout(1500);

  // Дождаться активного режима боя
  await page.waitForFunction(
    () => document.getElementById('bottom-bar')?.classList.contains('battle-mode'),
    { timeout: 12000 },
  );
}
