import { expect, test } from 'playwright/test';
import type { Page } from 'playwright/test';
import { navigateToBattle } from './helpers';

async function getCanvasDataLengths(page: Page) {
  return page.locator('canvas').evaluateAll(canvases =>
    canvases.map(canvas => {
      if (!(canvas instanceof HTMLCanvasElement)) return 0;
      return canvas.toDataURL('image/png').length;
    }),
  );
}

test.describe('visual catalog gallery', () => {
  test('renders every catalog asset and variant through production preview path', async ({ page }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });

    await page.goto('/?gallery=visuals', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () => (window as Window & { __AUTO_RPG_READY__?: boolean }).__AUTO_RPG_READY__ === true,
      { timeout: 15000 },
    );
    await page.waitForSelector('[data-visual-gallery-ready="true"]', { timeout: 15000 });

    const expected = await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { getGalleryVisualAssets } = await import('/src/render/visualCatalog.ts');
      const assets = getGalleryVisualAssets() as Array<{ previewVariants?: unknown[] }>;
      const variantCount = assets.reduce((sum: number, asset) => sum + (asset.previewVariants?.length ?? 0), 0);
      return { assets: assets.length, variants: variantCount, totalCards: assets.length + variantCount };
    });

    await expect(page.locator('[data-visual-card]')).toHaveCount(expected.totalCards);
    await expect(page.locator('[data-visual-card="archer"][data-visual-variant="bow"]')).toHaveCount(1);
    await expect(page.locator('[data-visual-card="paladin"][data-visual-variant="shield"]')).toHaveCount(1);
    await expect(page.locator('[data-visual-gallery-canvas="true"]')).toHaveCount(1);

    const galleryCanvas = page.locator('[data-visual-gallery-canvas="true"]');
    await expect(galleryCanvas).toBeVisible();
    const screenshot = await galleryCanvas.screenshot();
    expect(screenshot.length).toBeGreaterThan(10000);
    expect(pageErrors, `pageerror: ${pageErrors.join(' | ')}`).toEqual([]);
    expect(consoleErrors, `console errors: ${consoleErrors.join(' | ')}`).toEqual([]);
  });

  test('battle prep still renders production battle canvas after gallery route was added', async ({ page }) => {
    await navigateToBattle(page, { autoMode: false });
    await expect(page.locator('#bottom-bar')).toHaveClass(/battle-mode/);

    const dataLengths = await getCanvasDataLengths(page);
    expect(dataLengths.length).toBeGreaterThan(0);
    expect(dataLengths.some(length => length > 4000)).toBe(true);
  });
});
