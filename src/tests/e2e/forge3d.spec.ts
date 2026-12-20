/// <reference types="node" />
import { join } from 'node:path';
import { test, expect as baseExpect, type Page } from 'playwright/test';
import { e2eStorageKeys, unlockedProfileSave } from './helpers';

const expect = baseExpect.configure({ timeout: 20000 });

async function shot(page: Page, name: string) {
  if (!process.env.WRIT_SHOTS) return;
  await page.screenshot({ path: join(process.env.WRIT_SHOTS, 'shop-' + name + '.png') });
}

test('Лавка Мирона · покупка, продажа, личная реликвия и возврат в лагерь', async ({ page }) => {
  test.setTimeout(195000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(
    ({ keys, save }) => {
      localStorage.setItem(keys.analyticsNoTrack, '1');
      const key = 'writ3d:' + keys.roster;
      if (localStorage.getItem(key)) return;
      localStorage.setItem(
        key,
        JSON.stringify({
          ...save,
          firstOrderConfirmed: true,
          skillAutomationLessonSeen: true,
          targetPriorityLessonSeen: true,
          essence: 380,
          inventory: ['hunter_bow', 'pathfinder_bow', 'trial_bow', 'scale_mail', 'speed_rune'],
          states: save.states.map((hero) =>
            hero.id === 'archer'
              ? {
                  ...hero,
                  unlockedNodes: [1, 2, 3, 4, 5].map((i) => 'archer_accuracy_' + i),
                  branchAscension: { accuracy: 2 },
                  equipment: { weapon: 'pathfinder_bow', armor: 'scale_mail', relic: 'speed_rune' },
                }
              : { ...hero, unlocked: true, skillPoints: 2 },
          ),
        }),
      );
    },
    { keys: e2eStorageKeys, save: unlockedProfileSave },
  );
  const tab = (name: string) => page.locator('[data-workshop-tab="' + name + '"]');
  const item = (id: string) => page.locator('[data-merchant-item="' + id + '"]');
  const wallet = page.locator('[data-workshop-essence]');
  await page.goto('/3d/');
  await page.locator('[data-camp-action=merchant]').click();
  await expect.poll(async () => errors[0] ?? (await tab('merchant').count())).toBe(1);
  await expect(tab('merchant')).toHaveAttribute('aria-pressed', 'true');
  await item('sun_dial').click();
  await expect(page.locator('.fg-fitting [data-character-preview-ready]')).toBeVisible();
  await shot(page, 'buy');
  await page.locator('[data-merchant-trade=buy]').click();
  await expect(wallet).toContainText('200');
  await expect(item('sun_dial')).toHaveCount(0);
  await page.locator('[data-merchant-mode=sell]').click();
  await expect(page.locator('[data-merchant-item]')).toHaveCount(1);
  await item('hunter_bow').click();
  await page.locator('[data-merchant-trade=sell]').click();
  await expect(wallet).toContainText('218');
  await tab('characters').click();
  await expect(page.locator('.fg-stage [data-character-preview-ready]')).toBeVisible();
  await shot(page, 'hero');
  await page.locator('[data-hero-relic=master_archer]').click();
  await page.locator('[data-branch-ascension-buy=accuracy]').click();
  await expect(wallet).toContainText('38');
  await expect(page.locator('[data-branch-ascension-step]')).toContainText('3/3');
  await shot(page, 'relic');
  await tab('equipment').click();
  await page.locator('[data-item-card=master_archer]').click();
  await expect(page.locator('[data-equipped-slot=relic] [data-item-icon=master_archer]')).toBeVisible();
  await page.locator('[data-workshop-close]').click();
  await expect(page.locator('[data-camp-action=workshop]')).toBeVisible();
  await page.reload();
  await page.locator('[data-camp-action=workshop]').click();
  await expect(wallet).toContainText('38');
  await expect(page.locator('[data-workshop-hero] [data-item-icon=master_archer]')).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.fg-stage [data-character-preview-ready]')).toBeVisible();
  await shot(page, 'small');
  await tab('merchant').click();
  await item('ember_heart').click();
  await expect(page.locator('[data-merchant-trade=buy]')).toBeDisabled();
  await shot(page, 'small-market');
  expect(await page.locator('.fg-content').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThan(2);
  expect(errors).toEqual([]);
});
