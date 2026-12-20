/// <reference types="node" />
import { join } from 'node:path';
import { test, expect, type Page } from 'playwright/test';
import { e2eStorageKeys, unlockedProfileSave } from './helpers';
import { commissions } from '../../content/kingdomStory';
import { places } from '../../core/kingdom';
import { voiceLines } from '../../edition/voiceCatalog';

async function shot(page: Page, name: string) {
  if (process.env.WRIT_SHOTS) {
    await page.waitForTimeout(500);
    await page.screenshot({ path: join(process.env.WRIT_SHOTS, 'life-' + name + '.png') });
  }
}

async function begin(page: Page, site: 'side1' | 'npc_side1' | 's14') {
  await page.addInitScript(
    ({ keys, save, site, point }) => {
      localStorage.setItem(keys.analyticsNoTrack, '1');
      const map = 'writ3d:' + keys.worldMap;
      if (localStorage.getItem(map)) return;
      localStorage.setItem(
        'writ3d:' + keys.roster,
        JSON.stringify({
          ...save,
          essence: 100,
          inventory: [],
          firstOrderConfirmed: true,
        }),
      );
      const nodes =
        site === 's14' ? {} : { s1: 'completed', s2: 'completed', s3: 'completed', side1: 'completed' };
      const journey = {
        position: point,
        scenes: ['intro'],
        quests: site === 'side1' ? ['side1'] : [],
        contact: site === 'side1' ? 'side1' : undefined,
      };
      localStorage.setItem(map, JSON.stringify({ nodes, journey }));
    },
    { keys: e2eStorageKeys, save: unlockedProfileSave, site, point: places[site] },
  );
  await page.goto('/3d/');
  await page.locator('[data-title-action=continue]').click();
  await expect(page.locator('.atlas')).toBeVisible({ timeout: 30000 });
}

const money = (page: Page) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem('writ3d:' + k)!).essence, e2eStorageKeys.roster);

test('Арден · маслёнка в руках, сдача Тихону, покупка и повторный визит', async ({ page }) => {
  test.setTimeout(155000);
  await begin(page, 'side1');
  const letter = page.locator('dialog.letter[open]');
  await expect(letter).toContainText('Синяя маслёнка');
  await expect(letter).toContainText('Лира');
  expect(await money(page)).toBe(100);
  await letter.locator('[data-dismiss]').click();
  await expect(page.locator('[data-world-map-start]')).toHaveAttribute('data-goal', 'npc_side1');
  await page.locator('[data-journal]').click();
  await expect(page.locator('.diary')).toContainText('Верни маслёнку Тихону');
  await expect(page.locator('[data-fame]')).toContainText('Слава 50');
  const clip = voiceLines().get(commissions.side1.done)!;
  const [voice] = await Promise.all([
    page.waitForResponse((r) => new URL(r.url()).pathname === '/voice/' + clip.file, { timeout: 35000 }),
    page.locator('[data-track=npc_side1]').click(),
  ]);
  expect(voice.ok()).toBe(true);
  expect(voice.headers()['content-type']).toMatch(/^audio\//);
  await expect(letter).toContainText('Держи награду, Ян.');
  await expect(letter.locator('[data-oil-reward]')).toContainText('+30 эсс.');
  expect(await money(page)).toBe(130);
  await shot(page, 'receipt');
  await page.locator('[data-page-action]').click();
  await expect(page.locator('[data-vendor=tikhon]')).toContainText('Итого 15%');
  await page.locator('[data-merchant-item=hunter_bow]').click();
  await expect(page.locator('[data-merchant-trade=buy]')).toContainText('31 эсс.');
  await shot(page, 'shop');
  await page.locator('[data-merchant-trade=buy]').click();
  expect(await money(page)).toBe(99);
  await page.reload();
  await page.locator('[data-title-action=continue]').click();
  await page.locator('[data-visit=npc_side1]').click();
  await expect(letter).toContainText('обогнал моих лошадей');
  await expect(page.locator('[data-oil-reward]')).toHaveCount(0);
  expect(await money(page)).toBe(99);
});

test('Арден · старое сохранение с победой в тайнике сохраняет право на награду', async ({ page }) => {
  test.setTimeout(90000);
  await begin(page, 'npc_side1');
  await page.locator('[data-visit=npc_side1]').click();
  await expect(page.locator('[data-oil-reward]')).toBeVisible();
  expect(await money(page)).toBe(130);
  await page.keyboard.press('Escape');
  await page.locator('[data-visit=npc_side1]').click();
  await expect(page.locator('dialog.letter')).toContainText('обогнал моих лошадей');
  expect(await money(page)).toBe(130);
});

test('Арден · Esc возвращает из лагеря, несюжетный отряд четвёртой главы нападает сразу', async ({
  page,
}) => {
  test.setTimeout(120000);
  await begin(page, 's14');
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-title-action=continue]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-world-map-chapter="4"]')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('[data-start-battle]')).toBeVisible({ timeout: 30000 });
});

test('Арден · сюжетные отряды скрыты, остальные доступны, текст золотой кнопки остаётся тёмным', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto('/3d/');
  await page.locator('[data-title-action=new]').click();
  const action = page.locator('[data-page-action]');
  await action.focus();
  await action.hover();
  await expect(action).toHaveCSS('color', 'rgb(41, 28, 20)');
  await action.click();
  await page.locator('[data-overview]').click();
  for (const id of ['s2', 'boss1', 'king', 's8', 's12', 's16']) {
    await expect(page.locator('[data-place=' + id + '],[data-visit=' + id + ']')).toHaveCount(0);
  }
  for (const id of ['s1', 's3', 's5', 's10', 's14', 'npc_side1', 'broker']) {
    await expect(page.locator('[data-place=' + id + ']')).toHaveAttribute('data-place-state', 'available');
  }
  await shot(page, 'fresh-map');
  const broker = page.locator('[data-place=broker]');
  await broker.click();
  await expect(broker).toHaveCSS('color', 'rgb(50, 34, 21)');
  await page.locator('[data-track=broker]').click();
  await expect(page.locator('dialog.letter')).toContainText('Механик Левон', { timeout: 20000 });
  await page.locator('[data-page-action]').click();
  await expect(page.locator('[data-recruit-card]')).toHaveCount(3);
  await shot(page, 'levon');
  await page.setViewportSize({ width: 360, height: 720 });
  const panel = page.locator('.fg-content');
  expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await shot(page, 'levon-phone');
  await page.locator('[data-workshop-close]').click();
  await expect(page.locator('.atlas')).toBeVisible();
  const header = await page.locator('.atlas .location').boundingBox();
  const nav = await page.locator('.atlas nav').boundingBox();
  expect(header!.x + header!.width).toBeLessThan(nav!.x);
  await expect(page.locator('.proximity[data-visit=broker]')).toBeVisible();
  await shot(page, 'road-phone');
  await page.keyboard.press('KeyE');
  await expect(page.locator('dialog.letter')).toContainText('Механик Левон');
});
