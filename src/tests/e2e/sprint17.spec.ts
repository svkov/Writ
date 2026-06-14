import { test, expect } from 'playwright/test';
import { dismissTitleScreen, navigateToBattle } from './helpers';

/** Ждёт появления карты мира (после старта или возврата с уровня) */
async function waitForWorldMap(page: import('playwright/test').Page) {
  await dismissTitleScreen(page);
  // Карта — динамически создаваемый overlay; ищем текст-заголовок
  await page.waitForFunction(
    () => document.body.innerText.includes('ГЛАВА 1'),
    { timeout: 30000 },
  );
}


test.describe('Спринт 17 — Прогрессионный хаб', () => {
  test.setTimeout(180000);

  test('итоговый экран роста показывает очко скиллов без старого bonus-overlay', async ({ page }) => {
    await navigateToBattle(page, { autoMode: true, nodeName: 'Дорога', ensureRules: false });

    // Ждём итоговый overlay после победы и открываем вкладку роста
    await page.waitForFunction(() => {
      const el = document.getElementById('result-overlay');
      return el ? window.getComputedStyle(el).display !== 'none' : false;
    }, { timeout: 120000 });
    await page.getByRole('button', { name: 'Рост' }).click();

    await expect(page.locator('#result-detail')).toContainText('очко скиллов');
    await expect(page.locator('#levelup-bonuses')).toHaveCount(0);

    await page.locator('#result-btn').click();
    await expect(page.locator('#result-overlay')).toBeHidden();
  });

  test('кнопка Мастерская открывает workshop со списком персонажей', async ({ page }) => {
    await page.goto('http://localhost:5173/');
    await waitForWorldMap(page);

    // Нажимаем кнопку Мастерская
    await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const btn = buttons.find(b => b.textContent?.includes('Мастерская'));
      btn?.click();
    });

    // Мастерская открылась
    await page.waitForFunction(
      () => document.body.innerText.includes('МАСТЕРСКАЯ'),
      { timeout: 10000 },
    );

    // Есть кнопка "На карту"
    const backBtn = await page.evaluate(() =>
      Array.from(document.querySelectorAll('button')).some(b =>
        b.textContent?.includes('На карту'),
      ),
    );
    expect(backBtn).toBe(true);

    // Есть хотя бы один персонаж (Лира)
    const hasLira = await page.evaluate(() =>
      document.body.innerText.includes('Лира'),
    );
    expect(hasLira).toBe(true);
  });

  test('в Мастерской видны ветки скиллов для первого персонажа', async ({ page }) => {
    await page.goto('http://localhost:5173/');
    await waitForWorldMap(page);

    await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const btn = buttons.find(b => b.textContent?.includes('Мастерская'));
      btn?.click();
    });

    await page.waitForFunction(
      () => document.body.innerText.includes('МАСТЕРСКАЯ'),
      { timeout: 10000 },
    );

    await page.locator('[data-workshop-tab="skills"]').click();

    // Должны быть названия веток (ТОЧНОСТЬ / ЗАЛП / ТЕНЬ для Лиры)
    const hasBranches = await page.evaluate(() =>
      document.body.innerText.includes('ТОЧНОСТЬ'),
    );
    expect(hasBranches).toBe(true);
  });

  test('возврат с Мастерской возвращает на карту мира', async ({ page }) => {
    await page.goto('http://localhost:5173/');
    await waitForWorldMap(page);

    await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const btn = buttons.find(b => b.textContent?.includes('Мастерская'));
      btn?.click();
    });

    await page.waitForFunction(
      () => document.body.innerText.includes('МАСТЕРСКАЯ'),
      { timeout: 10000 },
    );

    // Нажимаем "← На карту"
    await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const btn = buttons.find(b => b.textContent?.includes('На карту'));
      btn?.click();
    });

    await waitForWorldMap(page);
    const onMap = await page.evaluate(() =>
      document.body.innerText.includes('ГЛАВА 1'),
    );
    expect(onMap).toBe(true);
  });
});
