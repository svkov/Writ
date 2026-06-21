import { expect, Page, test } from 'playwright/test';
import {
  unlockedProfileSave,
  waitForAppReady,
  waitForWorldMap,
} from './helpers';
import { openPreparation } from './helpers';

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
  if (!point) throw new Error(`Не найдена сущность на сцене: ${entityName}`);
  await page.locator('canvas').click({ position: point });
}

test.describe('Sprint 42 — arena-prep fixes v4', () => {
  test('B: клик по .speed-btn в planning persist-ит скорость, но НЕ снимает паузу (timeScale остаётся 0)', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');

    await expect(page.locator('#battle-script-panel')).toHaveClass(/planning-mode/);

    const before = await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { uiManager } = await import('/src/ui/uiManager.ts');
      // @ts-expect-error browser-side Vite source import
      const { playerSettings } = await import('/src/core/playerSettings.ts');
      return {
        timeScale: uiManager.timeScale,
        persisted: playerSettings.getBattleSpeed(),
      };
    });
    expect(before.timeScale).toBe(0);

    // Кликаем 2x в planning-режиме.
    await page.locator('.speed-btn[data-speed="2"]').click();

    const after = await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { uiManager } = await import('/src/ui/uiManager.ts');
      // @ts-expect-error browser-side Vite source import
      const { playerSettings } = await import('/src/core/playerSettings.ts');
      return {
        timeScale: uiManager.timeScale,
        persisted: playerSettings.getBattleSpeed(),
        activeBtn: document.querySelector('.speed-btn.active')?.getAttribute('data-speed'),
      };
    });

    // timeScale остаётся 0 → game loop не тикает. Persist-нуто 2 (для следующего боя).
    expect(after.timeScale).toBe(0);
    expect(after.persisted).toBe(2);
    expect(after.activeBtn).toBe('2');

    // Бой не стартует: #bottom-bar без battle-mode, planning-mode класс всё еще на правой панели.
    await expect(page.locator('#bottom-bar')).not.toHaveClass(/battle-mode/);
    await expect(page.locator('#battle-script-panel')).toHaveClass(/planning-mode/);
  });

  test('C: повторный клик по выбранному герою в #tab-party убирает его (toggle, size > 1)', async ({ page }) => {
    await page.addInitScript((saveData) => {
      const save = structuredClone(saveData);
      save.states = save.states.map(s =>
        (s.id === 'healer' || s.id === 'paladin') ? { ...s, unlocked: true } : s
      );
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(save));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');

    // В начале archer+healer+paladin выбраны (все разблокированные).
    await expect(page.locator('[data-prep-toggle="archer"]')).toHaveText('✓');
    await expect(page.locator('[data-prep-toggle="healer"]')).toHaveText('✓');
    await expect(page.locator('[data-prep-toggle="paladin"]')).toHaveText('✓');

    // Клик по archer: size=3 > 1 → toggle убирает archer.
    await page.locator('[data-prep-char="archer"]').click();
    await expect(page.locator('[data-prep-toggle="archer"]')).toHaveText('○');

    // Повторный клик по archer → снова добавляется.
    await page.locator('[data-prep-char="archer"]').click();
    await expect(page.locator('[data-prep-toggle="archer"]')).toHaveText('✓');

    // Остальные герои не изменились.
    await expect(page.locator('[data-prep-toggle="healer"]')).toHaveText('✓');
    await expect(page.locator('[data-prep-toggle="paladin"]')).toHaveText('✓');
  });

  test('C: если герой всего один (size === 1), повторный клик НЕ убирает его', async ({ page }) => {
    await page.addInitScript((saveData) => {
      const save = structuredClone(saveData);
      save.states = save.states.map(s =>
        (s.id === 'healer' || s.id === 'paladin') ? { ...s, unlocked: true } : s
      );
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(save));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');

    // Убираем healer и paladin, оставляем только archer.
    await page.locator('[data-prep-char="healer"]').click();
    await expect(page.locator('[data-prep-toggle="healer"]')).toHaveText('○');
    await page.locator('[data-prep-char="paladin"]').click();
    await expect(page.locator('[data-prep-toggle="paladin"]')).toHaveText('○');

    // Только archer выбран.
    await expect(page.locator('[data-prep-toggle="archer"]')).toHaveText('✓');

    // Клик по archer: size=1 → блок, остаётся выбранным.
    await page.locator('[data-prep-char="archer"]').click();
    await expect(page.locator('[data-prep-toggle="archer"]')).toHaveText('✓');
  });

  test('C: canvas-click по союзнику в planning (automationUnlocked) → switchTab("script")', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');

    // В planning canvas-click по Лире (archer, automationUnlocked=true).
    await clickSceneEntity(page, 'Лира');

    // → switchTab('script'): #tab-script становится active.
    await expect(page.locator('#tab-script')).toHaveClass(/\bactive\b/);
  });

  test('D: блок «Угрозы и цели» отсутствует в правой панели (data-prep-threats внутри #battle-script-flow → 0)', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');

    // Внутри #battle-script-flow threats-блока больше нет.
    await expect(page.locator('#battle-script-flow [data-prep-threats]')).toHaveCount(0);
    await expect(page.locator('#battle-script-flow')).not.toContainText('УГРОЗЫ И ЦЕЛИ');

    // Sentinel data-prep-threats="true" живёт на overlay (для runtime/E2E проверок).
    await expect(page.locator('[data-prep-threats="true"]')).toHaveCount(1);

    // Canvas-hover остаётся рабочим: клик по врагу показывает scene-карточку.
    await clickSceneEntity(page, 'Громила');
    await expect(page.locator('[data-enemy-scene-card="true"]')).toBeVisible();
  });

  test('A: drag #bottom-bar вверх → #battle-script-panel адаптирует bottom (нет наложения)', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');

    const panel = page.locator('#battle-script-panel');
    const bar = page.locator('#bottom-bar');
    await expect(panel).toHaveClass(/planning-mode/);

    const initialBarHeight = await bar.evaluate((el) => (el as HTMLElement).offsetHeight);
    const initialPanelBottom = await panel.evaluate((el) => parseInt((el as HTMLElement).style.bottom || '0', 10));
    expect(initialPanelBottom).toBe(initialBarHeight + 8);

    // Drag #bottom-bar вверх → увеличиваем высоту.
    const handle = page.locator('#bottom-resize-handle');
    const handleBox = await handle.boundingBox();
    expect(handleBox).not.toBeNull();
    await page.mouse.move(handleBox!.x + handleBox!.width / 2, handleBox!.y + handleBox!.height / 2);
    await page.mouse.down();
    // Тянем вверх на 60px → высота бар растёт на ~60.
    await page.mouse.move(handleBox!.x + handleBox!.width / 2, handleBox!.y - 60, { steps: 5 });
    await page.mouse.up();

    const newBarHeight = await bar.evaluate((el) => (el as HTMLElement).offsetHeight);
    expect(newBarHeight).toBeGreaterThan(initialBarHeight);

    // Панель адаптировала bottom под новую высоту.
    const newPanelBottom = await panel.evaluate((el) => parseInt((el as HTMLElement).style.bottom || '0', 10));
    expect(newPanelBottom).toBe(newBarHeight + 8);
    expect(newPanelBottom).toBeGreaterThan(initialPanelBottom);
  });

  test('A: #right-panel-resize-handle доступен при скролле контента панели', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');

    const flow = page.locator('#battle-script-flow');
    const handle = page.locator('#right-panel-resize-handle');

    // Sprint 42 A: handle вне scroll-контейнера (#battle-script-flow скроллится,
    // #right-panel-resize-handle — sibling, не скроллится).
    const handleRectInitial = await handle.boundingBox();
    expect(handleRectInitial).not.toBeNull();

    // Скроллим #battle-script-flow вниз.
    await flow.evaluate((el) => {
      (el as HTMLElement).scrollTop = 500;
    });
    await page.waitForTimeout(100);

    // Handle остался на месте (не ушел со скроллом).
    const handleRectAfter = await handle.boundingBox();
    expect(handleRectAfter).not.toBeNull();
    expect(Math.round(handleRectAfter!.y)).toBe(Math.round(handleRectInitial!.y));
  });

  test('G: Натиск (endless, L999) открывается через арену-prep (#battle-script-panel.planning-mode), не старый modal', async ({ page }) => {
    await page.addInitScript((saveData) => {
      localStorage.clear();
      localStorage.setItem('automate_rpg_roster_v1', JSON.stringify(saveData));
      localStorage.setItem('automate_rpg_worldmap_v1', JSON.stringify({
        nodes: {
          s1: 'completed', s2: 'completed', side1: 'completed',
          s3: 'completed', s4: 'completed', boss1: 'completed',
          s5: 'completed', side2: 'completed', s6: 'completed',
          s7: 'completed', s8: 'completed', boss2: 'completed',
          endless1: 'available',
        },
      }));
    }, unlockedProfileSave);

    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА');

    await page.evaluate(() => {
      const nodes = [...document.querySelectorAll<HTMLElement>('[style*="cursor: pointer"]')];
      const endlessNode = nodes.find(n => n.textContent?.includes('Натиск'));
      endlessNode?.click();
    });
    await page.waitForTimeout(500);

    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button')]
        .find(b => b.textContent?.trim() === 'НАЧАТЬ');
      (btn as HTMLElement | undefined)?.click();
    });
    await page.waitForTimeout(1500);

    // Открылся аренa-prep (planning-mode), а не старый modal.
    await expect(page.locator('#battle-script-panel')).toHaveClass(/planning-mode/);
    await expect(page.locator('[data-arena-planning="true"]')).toBeVisible();
  });
});
