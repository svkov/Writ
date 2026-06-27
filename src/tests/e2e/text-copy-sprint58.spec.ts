import { expect, test } from 'playwright/test';
import {
  openPreparation,
  unlockedProfileSave,
  waitForAppReady,
  waitForWorldMap,
} from './helpers';

test.describe('Sprint 58 text/id leakage regressions', () => {
  test('prep party map does not leak charId into active hero indicator', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('__noTrack', '1');
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');

    await page.evaluate(async () => {
      const [{ ecs }, { uiManager }] = await Promise.all([
        // @ts-expect-error browser-side Vite source import
        import('/src/core/ecs.ts'),
        // @ts-expect-error browser-side Vite source import
        import('/src/ui/uiManager.ts'),
      ]);
      const archer = ecs.getEntities().find((entity: { id: string; components: Map<string, { charId?: string; side?: string }> }) =>
        entity.components.get('charId')?.charId === 'archer' &&
        entity.components.get('faction')?.side === 'player',
      );
      if (!archer) throw new Error('archer entity not found');
      uiManager.switchToCharacter('archer', archer.id);
    });

    const indicator = page.locator('[data-active-hero-indicator="archer"]');
    await expect(indicator.locator('.active-hero-label')).toHaveText('Активный герой');
    await expect(indicator.locator('.active-hero-name')).toHaveText('Лира');
    await expect(indicator).not.toContainText('archer');
  });
});
