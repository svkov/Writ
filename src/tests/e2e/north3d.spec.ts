/// <reference types="node" />
import { join } from 'node:path';
import { expect, test, type Page } from 'playwright/test';
import type { North } from '../../core/north';
import { e2eStorageKeys, unlockedProfileSave } from './helpers';

const chase = ['chase1', 'chase2', 'chase3'];
const gates = [...chase, 'gate1', 'gate2', 'gate3'];
const allies = [...gates, 'crypt', 'veir', 'engineer', 'mage'];
const split = {
  group: ['archer', 'paladin', 'zara'],
  rear: ['healer', 'kaios', 'grim'],
  breaches: [0, 1, 2],
};
const timeout = 42000;
const shot = async (page: Page, name: string) => {
  if (process.env.WRIT_SHOTS) {
    await page.waitForTimeout(380);
    await page.screenshot({ path: join(process.env.WRIT_SHOTS, name + '.png') });
  }
};
async function enter(page: Page, north?: Partial<North>) {
  test.setTimeout(210000);
  page.setDefaultTimeout(timeout);
  const errors: string[] = [];
  page.on('pageerror', (err) => {
    errors.push(err.message);
    console.error(err.message);
  });
  await page.addInitScript(
    ({ keys, save, north }) => {
      localStorage.setItem(keys.analyticsNoTrack, '1');
      const key = 'writ3d:' + keys.worldMap;
      if (localStorage.getItem(key)) return;
      localStorage.setItem(
        'writ3d:' + keys.roster,
        JSON.stringify({
          ...save,
          firstOrderConfirmed: true,
          skillAutomationLessonSeen: true,
          targetPriorityLessonSeen: true,
          reactiveHealLessonSeen: true,
          automationUnlocked: true,
          essence: 600,
          states: save.states.map((hero) => ({
            ...hero,
            unlocked: true,
            level: 10,
            maxHp: 2500,
            atk: 350,
            def: 45,
          })),
        }),
      );
      const attack = {
        version: 3,
        targetPriorities: [{ id: 'any', enabled: true, selector: { type: 'target_priority', value: 'any' } }],
        rules: [
          {
            id: 'hit',
            enabled: true,
            condition: { subject: 'any_enemy', predicate: 'exists', param: null },
            action: { type: 'attack', param: null },
          },
        ],
      };
      localStorage.setItem(
        'writ3d:' + keys.scriptLibrary,
        JSON.stringify(
          Object.fromEntries(
            save.states.map((hero) => [
              hero.id,
              { active: 'default', presets: [{ id: 'default', name: 'Основной', script: attack }] },
            ]),
          ),
        ),
      );
      const nodes = Object.fromEntries(
        ['s4b', 'boss1', ...Array.from({ length: 16 }, (_, i) => 's' + (i + 1))].map((id) => [
          id,
          'completed',
        ]),
      );
      localStorage.setItem(
        key,
        JSON.stringify({
          nodes,
          journey: {
            position: { x: 22, z: 24 },
            scenes: ['intro', 'boss1', 'king', 's8', 's12', 's16'],
            quests: [],
          },
          north: north ? { active: true, flags: ['sailed'], ...north } : undefined,
        }),
      );
    },
    { keys: e2eStorageKeys, save: unlockedProfileSave, north },
  );
  await page.goto('/3d/');
  await page.locator('[data-title-action=continue]').click();
  await expect(page.locator('.atlas[data-x]')).toBeVisible({ timeout });
  return errors;
}
async function go(page: Page, id: string) {
  const button = page.locator('[data-world-map-start][data-goal="' + id + '"]');
  await expect(button).toBeVisible({ timeout });
  await button.click();
}
async function win(page: Page, photo?: string) {
  await page.locator('[data-start-battle]').click({ timeout });
  if (photo) await shot(page, photo);
  await page.locator('#battle-skip-btn').click({ timeout });
  const next = page.locator('#result-btn');
  await expect(next).toBeVisible({ timeout });
  for (let n = 0; n < 6 && (await next.isVisible()); n++) await next.click();
}
test('Погоня из старого сохранения, корабль и возвращение из боя на карту', async ({ page }) => {
  const errors = await enter(page);
  await go(page, 'north');
  await expect(page.locator('[data-cinema=sail]')).toBeVisible({ timeout });
  await shot(page, 'voyage');
  await page.locator('[data-cinema=sail] button').click();
  await shot(page, 'sea');
  await page.locator('[data-sea-continue]').click();
  await expect(page.locator('[data-north=pursuit]')).toBeVisible({ timeout });
  await shot(page, 'pursuit');
  await go(page, 'chase1');
  await win(page, 'battle');
  await expect(page.locator('[data-world-map-start][data-goal=chase2]')).toBeVisible({ timeout });
  expect(errors).toEqual([]);
});
test('Разделение, три катапульты, проход через стену и караул без второй группы', async ({ page }) => {
  const errors = await enter(page, { zone: 'pursuit', wins: chase, position: { x: 100, z: 82 } });
  await go(page, 'divide');
  await expect(page.locator('[data-assign]')).toHaveCount(6);
  await shot(page, 'split');
  const group = await page
    .locator('[data-assign][aria-pressed=true]')
    .evaluateAll((els) => els.map((e) => e.getAttribute('data-assign')));
  await page.locator('[data-split]').click();
  await go(page, 'shoot0');
  await go(page, 'shoot1');
  await go(page, 'shoot2');
  await expect(page.locator('[data-world-map-start][data-goal=gate1]')).toBeVisible({ timeout });
  await shot(page, 'siege');
  await go(page, 'gate1');
  await expect(page.locator('[data-start-battle]')).toBeVisible({ timeout });
  expect(
    await page
      .locator('[data-prep-char]')
      .evaluateAll((els) => els.map((e) => e.getAttribute('data-prep-char'))),
  ).toEqual(group);
  await win(page);
  await expect(page.locator('[data-world-map-start][data-goal=gate2]')).toBeVisible({ timeout });
  expect(errors).toEqual([]);
});
test('Дух Орена, скелеты и Верден Вейр, захват Крома и вылазка', async ({ page }) => {
  const errors = await enter(page, { zone: 'crypt', wins: gates, ...split });
  await go(page, 'vision');
  await expect(page.locator('[data-cinema=vision]')).toBeVisible({ timeout });
  await shot(page, 'vision');
  await page.locator('[data-cinema=vision] button').click();
  await go(page, 'crypt');
  await expect(page.locator('[data-start-battle]')).toBeVisible({ timeout });
  await expect(page.locator('[data-prep-char=archer]')).toHaveCount(0);
  await expect(page.locator('[data-prep-char=healer]')).toHaveCount(1);
  await win(page);
  await go(page, 'veir');
  await win(page);
  await expect(page.locator('[data-north=castle]')).toBeVisible({ timeout });
  await expect(page.locator('.north-panel')).toContainText('Ключи от Крома', { timeout });
  await page.locator('[data-answer=ok]').click();
  await shot(page, 'castle');
  await page.locator('[data-hub=economy]').click();
  await page.locator('[data-improve]').click();
  await page.locator('[data-answer=engineer]').click();
  await expect(page.locator('[data-north=engineer]')).toBeVisible({ timeout });
  await go(page, 'engineer');
  await win(page);
  await expect(page.locator('[data-world-map-start][data-goal=mage]')).toBeVisible({ timeout });
  await page.locator('[data-hub=economy]').click();
  await page.locator('[data-answer=ship]').click();
  await expect(page.locator('[data-answer=ship]')).toBeDisabled();
  await page.keyboard.press('Escape');
  expect(errors).toEqual([]);
});
test('Кузня, сохранение миньона, приказ на рубеже и отказ от сражения', async ({ page }) => {
  const errors = await enter(page, {
    zone: 'castle',
    wins: allies,
    stock: { plate: 1, titanium: 1, amber: 1 },
  });
  await page.locator('[data-hub=smith]').click();
  await page.locator('[data-smith-part=titanium]').click();
  await shot(page, 'smith');
  await page.locator('[data-smith-build]').click();
  await expect(page.locator('[data-smith-next]')).toBeVisible();
  await page.locator('[data-smith-close]').click();
  await expect(page.locator('body')).toHaveClass(/workshop-news/);
  await page.locator('[data-world-map-action=workshop]').click();
  await page.locator('[data-workshop-roster=crafted1]').click();
  await expect(page.locator('body')).not.toHaveClass(/workshop-news/);
  await page.locator('[data-workshop-close]').click();
  await expect(page.locator('[data-north=castle]')).toBeVisible({ timeout });
  await page.reload();
  await page.locator('[data-title-action=continue]').click();
  await page.locator('[data-hub=council]').click({ timeout });
  await shot(page, 'chart');
  await page.locator('[data-zone=front1]').first().click();
  await expect(page.locator('[data-north=front1]')).toBeVisible({ timeout });
  await shot(page, 'forest');
  await go(page, 'front1_1');
  await expect(page.locator('[data-prep-char=crafted1]')).toHaveAttribute('data-selected', 'true', {
    timeout,
  });
  await page.locator('[data-prep-back]').click();
  await expect(page.locator('[data-north=front1]')).toBeVisible({ timeout });
  await page.waitForTimeout(1300);
  await go(page, 'front1_1');
  await page.locator('[data-prep-focus=crafted1]').click({ timeout });
  await expect(page.getByRole('heading', { name: /Рун Приказы · 1/ })).toBeVisible({ timeout });
  await shot(page, 'crafted');
  await win(page);
  await expect(page.locator('[data-world-map-start][data-goal=front1_2]')).toBeVisible({ timeout });
  expect(errors).toEqual([]);
});
test('Четыре печати открывают бой с Аркатом и эпилог', async ({ page }) => {
  const errors = await enter(page, {
    zone: 'castle',
    wins: [...allies, ...[1, 2, 3, 4].map((i) => 'front' + i + '_5')],
  });
  await page.locator('[data-hub=council]').click();
  await page.locator('[data-zone=dragon]').first().click();
  await go(page, 'dragon');
  await expect(page.locator('[data-start-battle]')).toBeVisible({ timeout });
  await shot(page, 'dragon');
  await win(page);
  await expect(page.locator('.north-panel')).toContainText('Письмо из Крома', { timeout });
  await page.locator('[data-answer=ok]').click();
  await expect(page.locator('[data-north=castle]')).toBeVisible();
  expect(errors).toEqual([]);
});

test('Жители Янтарного бора получают ульи, награда сохраняется', async ({ page }) => {
  const errors = await enter(page, { zone: 'front1', position: { x: 55, z: 108 }, wins: allies });
  const destination = async (id: string) => {
    await page.keyboard.press('Tab');
    await page.locator('[data-destination=' + id + ']').click();
  };
  await shot(page, 'apiary');
  await page.keyboard.press('KeyE');
  await page.locator('[data-answer=ok]').click();
  await expect(page.locator('[data-site=parcel]')).toHaveCount(1, { timeout });
  await destination('parcel');
  await expect(page.locator('[data-site=parcel]')).toHaveCount(0, { timeout });
  await destination('village');
  await expect(page.locator('.north-panel')).toContainText('Обе семьи живы', { timeout });
  await page.locator('[data-answer=ok]').click();
  await expect(page.locator('[data-site=village]')).toHaveCount(0, { timeout });
  await page.reload();
  await page.locator('[data-title-action=continue]').click();
  await expect(page.locator('[data-north=front1]')).toBeVisible({ timeout });
  await shot(page, 'apiary-restored');
  const reward = await page.evaluate(
    (keys) => ({
      essence: JSON.parse(localStorage.getItem('writ3d:' + keys.roster)!).essence,
      amber: JSON.parse(localStorage.getItem('writ3d:' + keys.worldMap)!).north.stock.amber,
    }),
    e2eStorageKeys,
  );
  expect(reward).toEqual({ essence: 640, amber: 2 });
  expect(errors).toEqual([]);
});

test('От Крома до Серных разломов, Белой пустыни и Островов гроз', async ({ page }) => {
  const errors = await enter(page, { zone: 'castle', wins: allies });
  for (const zone of ['front2', 'front3', 'front4']) {
    await page.locator('[data-hub=council]').click();
    await page.locator('[data-zone=' + zone + ']').click();
    await expect(page.locator('[data-north=' + zone + ']')).toBeVisible({ timeout });
    await shot(page, zone);
    await page.locator('[data-overview]').click();
    await expect(page.locator('[data-destination=village]')).toBeVisible();
    await expect(page.locator('[data-destination^=' + zone + '_]')).toHaveCount(4);
    await page.keyboard.press('Escape');
    await page.locator('[data-leave]').click();
  }
  await expect(page.locator('[data-north=castle]')).toBeVisible({ timeout });
  expect(errors).toEqual([]);
});
