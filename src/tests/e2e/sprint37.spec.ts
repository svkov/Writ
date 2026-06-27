import { expect, Page, test } from 'playwright/test';
import {
  openPreparation,
  unlockedProfileSave,
  waitForAppReady,
  waitForWorldMap,
} from './helpers';

async function openWorkshopWithRecruits(page: Page) {
  await waitForAppReady(page);
  await page.evaluate(async () => {
    const [{ roster }, { showWorkshopScreen }] = await Promise.all([
      // @ts-expect-error browser-side Vite source import
      import('/src/core/roster.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/ui/workshopScreen.ts'),
    ]);

    localStorage.clear();
    roster.reset();
    roster.unlock('healer');
    roster.unlock('paladin');
    roster.addEssence(400);
    roster.recruit('zara');
    roster.recruit('kaios');
    roster.recruit('grim');

    document.querySelector('[data-title-screen="true"]')?.remove();
    const worldOverlay = Array.from(document.body.children).find((element) =>
      element.textContent?.includes('ГЛАВА') &&
      window.getComputedStyle(element).position === 'fixed',
    );
    worldOverlay?.remove();

    void showWorkshopScreen({ initialSection: 'characters' });
  });

  await page.waitForSelector('[data-workshop-hero="true"]');
}

async function clickSceneEntity(page: Page, entityName: string) {
  const point = await page.evaluate(async (name: string) => {
    // @ts-expect-error browser-side Vite source import
    const { ecs } = await import('/src/core/ecs.ts');
    const entity = ecs.getEntities().find((candidate: { components: Map<string, { name?: string }> }) =>
      candidate.components.get('name')?.name === name,
    );
    const transform = entity?.components.get('transform');
    const canvas = document.querySelector('canvas');
    if (!transform || !(canvas instanceof HTMLCanvasElement)) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: (transform.x + transform.width / 2) * (rect.width / window.innerWidth),
      y: (transform.y + transform.height / 2) * (rect.height / window.innerHeight),
    };
  }, entityName);

  if (!point) {
    throw new Error(`Не найдена сущность на сцене: ${entityName}`);
  }

  await page.locator('canvas').click({ position: point });
}

test.describe('Спринт 37 — образы рекрутов и монстров Главы 2', () => {
  test('мастерская показывает Зару, Кайоса и Грима через боевой renderer без fallback-preview', async ({ page }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];

    page.on('pageerror', error => {
      pageErrors.push(error.message);
    });
    page.on('console', message => {
      if (message.type() === 'error') {
        consoleErrors.push(message.text());
      }
    });

    await openWorkshopWithRecruits(page);

    for (const hero of [
      { id: 'zara', name: 'Зара' },
      { id: 'kaios', name: 'Кайос' },
      { id: 'grim', name: 'Грим' },
    ]) {
      await page.locator(`[data-workshop-roster="${hero.id}"]`).click();
      await expect(page.locator('[data-workshop-hero="true"]')).toContainText(hero.name);
      await expect(page.locator(`[data-character-preview="${hero.id}"] canvas`)).toBeVisible();
      await expect(page.locator(`[data-character-preview="${hero.id}"][data-character-preview-fallback="true"]`)).toHaveCount(0);
      await expect(page.locator(`[data-character-preview="${hero.id}"]`)).toHaveAttribute('data-character-preview-variant', hero.id);
    }

    expect(pageErrors, `pageerror: ${pageErrors.join(' | ')}`).toEqual([]);
    expect(consoleErrors, `console errors: ${consoleErrors.join(' | ')}`).toEqual([]);
  });

  test('карточки угроз Главы 2 совпадают с role archetype и все enemy charType поддержаны', async ({ page }) => {
    test.setTimeout(60000);
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];

    page.on('pageerror', error => {
      pageErrors.push(error.message);
    });
    page.on('console', message => {
      if (message.type() === 'error') {
        consoleErrors.push(message.text());
      }
    });

    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify({
        ...saveData,
        states: saveData.states.map((state) => ({ ...state, unlocked: true })),
      }));
      localStorage.setItem('automate_rpg_worldmap_v1', JSON.stringify({
        nodes: {
          s1: 'completed',
          s2: 'completed',
          side1: 'completed',
          s3: 'completed',
          farm1: 'available',
          s4: 'completed',
          boss1: 'completed',
          s5: 'available',
          side2: 'available',
          s6: 'available',
          s7: 'available',
          s8: 'available',
          endless1: 'locked',
        },
      }));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 2');

    for (const scenario of [
      {
        nodeName: 'Трясины шамана',
        cardName: 'Шаман',
        entityName: 'Шаман',
        role: 'Усиливает',
        summary: 'воодушев',
      },
      {
        nodeName: 'Пещера эха',
        cardName: 'Призыватель',
        entityName: 'Призыватель',
        role: 'Призывает',
        summary: 'миньонов',
      },
      {
        nodeName: 'Вулканический пролом',
        cardName: 'Щитовик',
        entityName: 'Щитовик',
        role: 'Крепкий',
        summary: 'щит',
      },
      {
        nodeName: 'Маршал бездны',
        cardName: 'Маршал бездны',
        entityName: 'Маршал бездны',
        role: 'Фазовый босс',
        summary: 'стойку',
      },
    ]) {
      await openPreparation(page, scenario.nodeName);

      // Sprint 42 D: compact threats-блок убран из правой панели. Карточка врага
      // проверяется через canvas-hover (scene mode).
      await clickSceneEntity(page, scenario.entityName);
      await expect(page.locator('[data-enemy-scene-card="true"]')).toContainText(scenario.role);
      await expect(page.locator('[data-enemy-scene-card="true"]')).toContainText(scenario.summary);

      const unsupportedEnemyKinds = await page.evaluate(async () => {
        const [{ ecs }, { hasProceduralRenderer }] = await Promise.all([
          // @ts-expect-error browser-side Vite source import
          import('/src/core/ecs.ts'),
          // @ts-expect-error browser-side Vite source import
          import('/src/render/characterRenderer.ts'),
        ]);

        return ecs.getEntities()
          .map((entity: { components: Map<string, { side?: string; charId?: string; name?: string }> }) => ({
            side: entity.components.get('faction')?.side ?? '',
            charId: entity.components.get('charId')?.charId ?? '',
            name: entity.components.get('name')?.name ?? '',
          }))
          .filter((entity: { side: string; charId: string }) => entity.side === 'enemy' && entity.charId)
          .filter((entity: { charId: string }) => !hasProceduralRenderer(entity.charId))
          .map((entity: { name: string; charId: string }) => `${entity.name}:${entity.charId}`);
      });

      expect(unsupportedEnemyKinds).toEqual([]);

      await page.getByRole('button', { name: 'Назад' }).click();
      await waitForWorldMap(page, 'ГЛАВА 2');
    }

    expect(pageErrors, `pageerror: ${pageErrors.join(' | ')}`).toEqual([]);
    expect(consoleErrors, `console errors: ${consoleErrors.join(' | ')}`).toEqual([]);
  });
});
