import { expect, Page, test } from 'playwright/test';

async function bootstrap(page: Page) {
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => (window as Window & { __AUTO_RPG_READY__?: boolean }).__AUTO_RPG_READY__ === true);
}

async function reopenWorldMap(page: Page, setup?: { chapter2?: boolean; essence?: number }) {
  await bootstrap(page);
  await page.evaluate(async ({ chapter2, essence }) => {
    const [{ roster }, { worldMap }, { showWorldMap }] = await Promise.all([
      // @ts-expect-error browser-side Vite source import
      import('/src/core/roster.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/core/worldMap.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/ui/worldMapScreen.ts'),
    ]);

    localStorage.clear();
    roster.reset();
    worldMap.reset();
    if (typeof essence === 'number') roster.addEssence(essence);
    if (chapter2) worldMap.markCompleted('boss1');

    const overlay = Array.from(document.body.children).find((element) =>
      element.textContent?.includes('ГЛАВА') &&
      window.getComputedStyle(element).position === 'fixed',
    );
    overlay?.remove();

    void showWorldMap();
  }, setup ?? {});
}

async function openWorkshop(page: Page, essence = 0, initialSection: 'characters' | 'skills' | 'equipment' | 'recruits' = 'recruits') {
  await bootstrap(page);
  await page.evaluate(async ({ essence, initialSection }) => {
    const [{ roster }, { showWorkshopScreen }] = await Promise.all([
      // @ts-expect-error browser-side Vite source import
      import('/src/core/roster.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/ui/workshopScreen.ts'),
    ]);

    localStorage.clear();
    roster.reset();
    if (essence > 0) roster.addEssence(essence);

    const overlay = Array.from(document.body.children).find((element) =>
      element.textContent?.includes('ГЛАВА') &&
      window.getComputedStyle(element).position === 'fixed',
    );
    overlay?.remove();

    void showWorkshopScreen({ initialSection });
  }, { essence, initialSection });
}

test.describe('Спринт 21 — Chapter 2', () => {
  test('после boss1 открываются узлы главы 2, а без эссенции рекруты недоступны', async ({ page }) => {
    await reopenWorldMap(page, { chapter2: true });

    await expect(page.locator('text=ГЛАВА 2 — Пепел и болота')).toBeVisible();
    await expect(page.locator('text=Трясины шамана')).toBeVisible();
    await expect(page.locator('text=Пещера эха')).toBeVisible();
    await expect(page.locator('text=Вулканический пролом')).toBeVisible();
    await expect(page.locator('text=Маршал бездны')).toBeVisible();

    await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { showWorkshopScreen } = await import('/src/ui/workshopScreen.ts');
      const overlay = Array.from(document.body.children).find((element) =>
        element.textContent?.includes('ГЛАВА') &&
        window.getComputedStyle(element).position === 'fixed',
      );
      overlay?.remove();
      void showWorkshopScreen({ initialSection: 'recruits' });
    });
    await expect(page.locator('[data-workshop-essence="true"]')).toBeVisible();

    await expect(page.locator('[data-recruit-card="zara"]')).toBeVisible();
    await expect(page.locator('[data-recruit-card="kaios"]')).toBeVisible();
    await expect(page.locator('[data-recruit-card="grim"]')).toBeVisible();
    await expect(page.locator('[data-recruit-hire="zara"]')).toBeDisabled();
    await expect(page.locator('[data-recruit-hire="kaios"]')).toBeDisabled();
    await expect(page.locator('[data-recruit-hire="grim"]')).toBeDisabled();
  });

  test('эссенция позволяет нанять рекрута, после чего он доступен в подготовке и с деревом', async ({ page }) => {
    await openWorkshop(page, 100);

    await expect(page.locator('[data-workshop-essence="true"]')).toContainText('100');
    await expect(page.locator('[data-recruit-hire="zara"]')).toBeEnabled();
    await page.locator('[data-recruit-hire="zara"]').click();

    await expect(page.locator('[data-workshop-essence="true"]')).toContainText('20');
    await expect(page.locator('[data-recruit-hire="zara"]')).toBeDisabled();

    await page.getByRole('button', { name: '← На карту' }).click();

    await page.evaluate(async () => {
      const [{ showPreparationScreen }, { roster }, { getTree }] = await Promise.all([
        // @ts-expect-error browser-side Vite source import
        import('/src/ui/preparationScreen.ts'),
        // @ts-expect-error browser-side Vite source import
        import('/src/core/roster.ts'),
        // @ts-expect-error browser-side Vite source import
        import('/src/core/skillTree.ts'),
      ]);

      const overlay = Array.from(document.body.children).find((element) =>
        element.textContent?.includes('ГЛАВА') &&
        window.getComputedStyle(element).position === 'fixed',
      );
      overlay?.remove();

      if (!getTree('zara')) throw new Error('tree missing');

      void showPreparationScreen({
        levelId: 5,
        missionName: 'Тест Главы 2',
        missionEnemies: '2 Болотника + Шаман',
        scripts: new Map<string, []>(roster.getUnlocked().map((state: { id: string }) => [state.id, []])),
      });
    });

    await expect(page.locator('[data-prep-char="zara"]')).toContainText('Зара');
    await expect(page.locator('[data-prep-char="zara"]')).not.toContainText('🔒');
    await expect.poll(async () => {
      return page.evaluate(async () => {
        // @ts-expect-error browser-side Vite source import
        const { roster } = await import('/src/core/roster.ts');
        return roster.getUnlocked().map((state: { id: string }) => state.id);
      });
    }).toContain('zara');
  });
});
