/// <reference types="node" />
import { join } from 'node:path';
import { expect, test, type Page } from 'playwright/test';
import { e2eStorageKeys, unlockedProfileSave } from './helpers';

async function shot(page: Page, id: string) {
  if (process.env.WRIT_SHOTS) {
    await page.waitForTimeout(500);
    await page.screenshot({ path: join(process.env.WRIT_SHOTS, id + '.png') });
  }
}

async function camp(page: Page, veteran: boolean) {
  const errors: string[] = [];
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(
    ({ keys, save, veteran }) => {
      localStorage.setItem(keys.analyticsNoTrack, '1');
      if (!veteran) return;
      localStorage.setItem(
        'writ3d:' + keys.roster,
        JSON.stringify({
          ...save,
          essence: 265,
          inventory: ['pathfinder_bow'],
          firstOrderConfirmed: true,
          states: save.states.map((hero) => ({
            ...hero,
            unlocked: true,
            equipment: { weapon: hero.id === 'archer' ? 'pathfinder_bow' : null, armor: null, relic: null },
          })),
        }),
      );
    },
    { keys: e2eStorageKeys, save: unlockedProfileSave, veteran },
  );
  await page.goto('/3d/');
  await expect(page.locator('[data-camp-person=archer]')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('[data-title-action=sandbox]')).toHaveCount(0);
  return errors;
}

test('Лагерь · разговоры доступны только открытому отряду, новая игра и возврат с карты', async ({
  page,
}) => {
  test.setTimeout(155000);
  const errors = await camp(page, false);
  await expect(page.locator('[data-camp-person]')).toHaveCount(2);
  await shot(page, 'start');
  await page.locator('[data-camp-person=archer]').click();
  await page.locator('.camp-topics button').first().click();
  await expect(page.locator('.camp-conversation p')).toContainText('древки');
  await page.keyboard.press('Escape');
  await page.locator('[data-title-action=new]').click();
  await page.locator('[data-page-action]').click();
  await expect(page.locator('[data-world-map-start]')).toBeVisible({ timeout: 15000 });
  await expect(page.locator('[data-world-map-action=sandbox]')).toHaveCount(0);
  await page.locator('[data-world-map-action=title]').click();
  await expect(page.locator('[data-title-action=continue]')).toBeVisible();
  expect(errors).toEqual([]);
});

test('Лагерь · у каждого героя есть беседа, прямые переходы к торговцу и луку Лиры', async ({ page }) => {
  test.setTimeout(260000);
  const errors = await camp(page, true);
  await shot(page, 'camp');
  await expect(page.locator('[data-camp-person]')).toHaveCount(7);
  for (const [w, h] of [
    [430, 860],
    [800, 390],
    [1280, 800],
  ]) {
    await page.setViewportSize({ width: w, height: h });
    await shot(page, 'camp-' + w);
    const blocked = await page
      .locator('[data-camp-person], .camp-tools button:not([hidden]), .writ-title nav button')
      .evaluateAll((labels) =>
        labels
          .filter((label) => {
            const { x, y, width, height } = label.getBoundingClientRect();
            return !label.contains(document.elementFromPoint(x + width / 2, y + height / 2));
          })
          .map((label) => label.textContent),
      );
    expect(blocked).toEqual([]);
    const archer = page.locator('[data-camp-person=archer]');
    await archer.click();
    await page.locator('.camp-topics button').first().click();
    await shot(page, 'talk-' + w);
    await page.locator('[data-camp-leave]').click();
  }
  for (const actor of ['paladin', 'healer', 'zara', 'kaios', 'grim', 'merchant']) {
    await page.locator('[data-camp-person=' + actor + ']').click();
    await expect(page.locator('.camp-topics button')).toHaveCount(3);
    const first = await page.locator('.camp-conversation p').innerText();
    await page.locator('.camp-topics button').last().click();
    await expect(page.locator('.camp-conversation p')).not.toHaveText(first);
    if (actor === 'merchant') await page.locator('[data-camp-open]').click();
    else await page.keyboard.press('Escape');
  }
  await expect(page.locator('[data-workshop-close]')).toBeVisible();
  await shot(page, 'merchant');
  await page.keyboard.press('Escape');
  await page.locator('[data-camp-person=archer]').click();
  await page.locator('[data-camp-open]').click();
  await expect(page.locator('[data-workshop-tab=equipment]')).toBeVisible();
  await expect(page.locator('[data-character-preview-ready]').first()).toBeVisible();
  await shot(page, 'pathfinder');
  await page.locator('[data-workshop-close]').click();
  await expect(page.locator('[data-camp-person]')).toHaveCount(7);
  expect(errors).toEqual([]);
});
