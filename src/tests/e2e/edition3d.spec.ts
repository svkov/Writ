/// <reference types="node" />
import { join } from 'node:path';
import { test, expect, type Page } from 'playwright/test';
import { dismissDialogs, e2eStorageKeys, unlockedProfileSave } from './helpers';

async function open(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.log(msg.text());
  });
  await page.addInitScript((keys) => {
    localStorage.setItem(keys.analyticsNoTrack, '1');
    localStorage.setItem(keys.roster, '{"original":true}');
  }, e2eStorageKeys);
  await page.goto('/3d/');
  await expect(page.locator('[data-title-screen]')).toBeVisible({ timeout: 20000 });
  return errors;
}

async function capture(page: Page, name: string) {
  if (process.env.WRIT_SHOTS) {
    await page.waitForTimeout(600);
    await page.screenshot({ path: join(process.env.WRIT_SHOTS, 'writ-' + name + '.png') });
  }
}

test('3D · separate profile, campaign and first order', async ({ page }) => {
  test.setTimeout(120000);
  const errors = await open(page);
  await capture(page, 'title');
  await page.getByText('Как играть').click();
  await expect(page.locator('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('[data-title-action=new]').click();
  await expect(page.locator('[data-world-map-node]')).toHaveCount(8);
  await capture(page, 'map');
  await page.locator('[data-chapter="2"]').click();
  await expect(page.locator('[data-world-map-start]')).toHaveCount(0);
  await page.locator('[data-chapter="1"]').click();
  await page.locator('[data-world-map-start]').click();
  await expect(page.locator('[data-plan-locked]')).toBeVisible();
  await capture(page, 'prep');
  await page.locator('[data-start-battle]').click();
  await page.waitForTimeout(500);
  await dismissDialogs(page);
  await expect(page.locator('#bottom-bar.battle-mode')).toBeVisible();
  await capture(page, 'combat');
  await page.keyboard.press('Space');
  await expect(page.locator('[data-confirm-first-order]')).toBeVisible();
  await page.locator('[data-confirm-first-order]').click();
  await page.locator('[data-speed="8"]').first().click();
  await expect(page.locator('#result-overlay')).toBeVisible({ timeout: 35000 });
  await capture(page, 'result');
  await page.locator('#result-replay-btn').click();
  await expect(page.locator('[data-replay-stage]')).toBeVisible();
  await page.locator('.writ-replay input[type=range]').press('End');
  await capture(page, 'replay');
  await page.keyboard.press('Escape');
  await expect(page.locator('#result-overlay')).toBeVisible();
  for (let slide = 0; slide < 5 && (await page.locator('#result-btn').isVisible()); slide++) {
    await page.locator('#result-btn').click();
  }
  await expect(page.locator('.writ-workshop,[data-world-map-screen]')).toBeVisible();
  if (await page.locator('.writ-workshop').isVisible()) await page.keyboard.press('Escape');
  await page.locator('[data-world-map-action=sandbox]').click();
  await page.locator('#sandbox-restart').uncheck();
  await page.locator('#sandbox-speed').selectOption('8');
  await page.locator('[data-text-id="sandbox.action.start"]').click();
  await expect(page.locator('#result-hint')).toBeVisible({ timeout: 35000 });
  expect(await page.evaluate((k) => localStorage.getItem(k), e2eStorageKeys.roster)).toEqual(
    '{"original":true}',
  );
  await page.reload();
  await expect(page.locator('[data-title-action=continue]')).toBeVisible({ timeout: 10000 });
  expect(errors).toEqual([]);
});

test('3D · workshop, sandbox and preparation shortcuts', async ({ page }) => {
  test.setTimeout(100000);
  await page.addInitScript(
    ({ keys, save }) => {
      localStorage.setItem('writ3d:' + keys.roster, JSON.stringify(save));
      localStorage.setItem(
        'writ3d:' + keys.worldMap,
        JSON.stringify({ nodes: { s1: 'completed', s2: 'available' } }),
      );
    },
    { keys: e2eStorageKeys, save: unlockedProfileSave },
  );
  const errors = await open(page);
  await page.locator('[data-title-action=new]').click();
  await page.getByText('Отмена').click();
  await page.locator('[data-title-action=continue]').click();
  await page.locator('[data-world-map-action=workshop]').click();
  await expect(page.locator('[data-character-preview-ready]').first()).toBeVisible();
  await capture(page, 'workshop');
  await page.locator('.writ-workshop > :first-child > button').click();
  await page.locator('[data-world-map-action=sandbox]').click();
  await capture(page, 'sandbox');
  await page.locator('[data-text-id="sandbox.action.back"]').click();
  await page.locator('[data-world-map-start]').click();
  await expect(page.locator('[data-plan-target]')).toBeVisible();
  await page.locator('[data-plan-mode=manual]').click();
  await expect(page.locator('[data-plan-mode=manual]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-plan-mode=auto]').click();
  const choice = await page.locator('[data-plan-target]').inputValue();
  await page.locator('[data-plan-apply]').click();
  await expect(page.locator('[data-plan-status]')).toContainText(choice);
  await page.locator('.skill-suggestion summary').click();
  await page.locator('[data-plan-order]').click();
  await expect(page.locator('.skill-suggestion')).toBeHidden();
  await capture(page, 'orders');
  await page.setViewportSize({ width: 1024, height: 690 });
  await page.locator('[data-plan-edit]').click();
  await expect(page.locator('#tab-script.active')).toBeVisible();
  await capture(page, 'editor');
  const healer = await page.locator('#game-container canvas').evaluate((canvas) => {
    const rect = canvas.getBoundingClientRect();
    const plane = canvas as HTMLCanvasElement;
    return {
      x: rect.left + (610 * rect.width) / plane.width,
      y: rect.top + (350 * rect.height) / plane.height,
    };
  });
  await page.mouse.click(healer.x, healer.y);
  await expect(page.locator('[data-enemy-scene-card]')).toContainText('Лекарь');
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-world-map-screen]')).toBeVisible();
  const stage = await page.locator('.writ-view').elementHandle();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-title-action=continue]')).toBeVisible();
  expect(await stage!.evaluate((node) => node.isConnected)).toBe(true);
  await page.setViewportSize({ width: 430, height: 860 });
  await capture(page, 'compact-title');
  await page.locator('[data-title-action=new]').click();
  await page.locator('dialog .gold').click();
  await expect(page.locator('[data-world-map-node="s2"]')).toHaveAttribute(
    'data-world-map-node-state',
    'locked',
  );
  await capture(page, 'compact-map');
  await page.locator('[data-world-map-start]').click();
  await expect(page.locator('[data-plan-locked]')).toBeVisible();
  await capture(page, 'compact-prep');
  expect(await page.evaluate((k) => localStorage.getItem(k), e2eStorageKeys.roster)).toEqual(
    '{"original":true}',
  );
  expect(errors).toEqual([]);
});

async function chapterTwoProfile(page: Page, party?: string[]) {
  await page.addInitScript(
    ({ keys, save, party }) => {
      localStorage.setItem(
        'writ3d:' + keys.roster,
        JSON.stringify({
          ...save,
          states: save.states.map((hero) => ({ ...hero, unlocked: !party || party.includes(hero.id) })),
          firstOrderConfirmed: true,
          skillAutomationLessonSeen: true,
          targetPriorityLessonSeen: true,
          reactiveHealLessonSeen: true,
        }),
      );
      localStorage.setItem(
        'writ3d:' + keys.worldMap,
        JSON.stringify({
          nodes: {
            s1: 'completed',
            s2: 'completed',
            s3: 'completed',
            s4: 'completed',
            s4b: 'completed',
            boss1: 'completed',
            s5: 'completed',
            s6: 'completed',
            s7: 'completed',
            s8: 'completed',
            endless1: 'available',
          },
        }),
      );
    },
    { keys: e2eStorageKeys, save: unlockedProfileSave, party },
  );
}

test('3D · Вулканический пролом с четырьмя героями в подготовке и бою', async ({ page }) => {
  test.setTimeout(80000);
  await page.setViewportSize({ width: 1470, height: 843 });
  await chapterTwoProfile(page, ['archer', 'healer', 'paladin', 'zara']);
  const errors = await open(page);
  await page.locator('[data-title-action=continue]').click();
  await page.locator('[data-world-map-node=s7]').click();
  await page.locator('[data-world-map-start]').click();
  await expect(page.locator('[data-prep-char][data-selected=true]')).toHaveCount(4);
  await expect(page.locator('.writ-plan')).toContainText('Вулканический пролом');
  await expect(page.locator('canvas.writ-view')).toHaveCSS('opacity', '1');
  // Sample the empty foreground below the enemies in arena coordinates.
  const clip = await page.locator('#game-container canvas').evaluate((plane: HTMLCanvasElement) => {
    const rect = plane.getBoundingClientRect();
    const scale = rect.width / plane.width;
    return { x: rect.x + 270 * scale, y: rect.y + 440 * scale, width: 390 * scale, height: 70 * scale };
  });
  const floor = await page.screenshot({ clip, scale: 'css' });
  const orangeFraction = await page.evaluate(async (png) => {
    const image = new Image();
    image.src = 'data:image/png;base64,' + png;
    await image.decode();
    const ctx = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
    ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, image.width, image.height).data;
    let orange = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] > 170 && pixels[i + 1] < 140 && pixels[i + 2] < 72) orange++;
    }
    return orange / (image.width * image.height);
  }, floor.toString('base64'));
  // Allow isolated sparks, but no bright strokes across the floor.
  expect(orangeFraction).toBeLessThan(0.005);
  await capture(page, 'volcano-prep');
  await page.locator('[data-start-battle]').click();
  await dismissDialogs(page);
  await expect(page.locator('#bottom-bar.battle-mode')).toBeVisible();
  await capture(page, 'volcano-battle');
  expect(errors).toEqual([]);
});

test('3D · second chapter, biomes and endless arena', async ({ page }) => {
  test.setTimeout(160000);
  await chapterTwoProfile(page);
  const errors = await open(page);
  await page.locator('[data-title-action=continue]').click();
  await expect(page.locator('[data-world-map-chapter="2"]')).toBeVisible();
  await capture(page, 'chapter2');
  for (const id of ['s3', 's5', 's6', 's7', 's8', 'endless1']) {
    if (id === 's3') await page.locator('[data-chapter="1"]').click();
    await page.locator('[data-world-map-node="' + id + '"]').click();
    await page.locator('[data-world-map-start]').click();
    await expect(page.locator('[data-start-battle]')).toBeVisible();
    await expect(page.locator('canvas.writ-view')).toBeVisible();
    await capture(page, id);
    if (id !== 'endless1') await page.locator('[data-prep-back]').click();
  }
  await page.locator('[data-start-battle]').click();
  await expect(page.locator('#endless-hud')).toBeVisible();
  await capture(page, 'endless');
  await page.keyboard.press('Escape');
  await expect(page.locator('.writ-confirm')).toBeVisible();
  await page.keyboard.press('KeyZ');
  await expect(page.locator('.speed-btn.active')).toHaveAttribute('data-speed', '0');
  await page.locator('.writ-confirm [value=ok]').click();
  await expect(page.locator('[data-world-map-screen]')).toBeVisible();
  expect(errors).toEqual([]);
});
