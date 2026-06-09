import { Page } from 'playwright/test';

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
      .find(b => b.textContent?.toUpperCase().includes('НАЧАТЬ'));
    (btn as HTMLElement)?.click();
  });
  await page.waitForTimeout(1500);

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
      document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]').forEach(cb => {
        if (!cb.checked) { cb.checked = true; cb.dispatchEvent(new Event('change')); }
      });
    }
    const btn = [...document.querySelectorAll('button')]
      .find(b => b.textContent?.toUpperCase().includes('НАЧАТЬ'));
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
