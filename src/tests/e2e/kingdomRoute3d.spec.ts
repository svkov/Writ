/// <reference types="node" />
import { join } from 'node:path';
import { expect, test, type Page } from 'playwright/test';
import { unlockedProfileSave, e2eStorageKeys } from './helpers';
import { onRoad, encounter } from './roam';

async function shot(page: Page, name: string) {
  if (process.env.WRIT_SHOTS) {
    await page.waitForTimeout(420);
    await page.screenshot({ path: join(process.env.WRIT_SHOTS, 'arden-' + name + '.png') });
  }
}

async function enter(page: Page, target: string) {
  await page.addInitScript(
    ({ keys, save, journey }) => {
      localStorage.setItem(keys.analyticsNoTrack, '1');
      if (localStorage.getItem('writ3d:' + keys.worldMap)) return;
      localStorage.setItem(
        'writ3d:' + keys.roster,
        JSON.stringify({
          ...save,
          firstOrderConfirmed: true,
          skillAutomationLessonSeen: true,
          targetPriorityLessonSeen: true,
          reactiveHealLessonSeen: true,
          states: save.states.map((hero) => ({
            ...hero,
            unlocked: true,
            level: 10,
            maxHp: 1500,
            atk: 250,
            def: 45,
          })),
        }),
      );
      const nodes = Object.fromEntries(
        [
          's1',
          's2',
          's3',
          's4',
          's4b',
          'boss1',
          's5',
          's6',
          's7',
          's8',
          's9',
          's10',
          's11',
          's12',
          's13',
          's14',
          's15',
        ].map((id) => [id, 'completed']),
      );
      localStorage.setItem('writ3d:' + keys.worldMap, JSON.stringify({ nodes, journey }));
    },
    { keys: e2eStorageKeys, save: unlockedProfileSave, journey: onRoad(target) },
  );
  await page.goto('/3d/');
  await page.locator('[data-title-action=continue]').click();
  await expect(page.locator('[data-world-map-screen][data-x]')).toBeVisible({ timeout: 30000 });
}

test('Арден · свободный путь от пролома до ледника и бухты', async ({ page }) => {
  test.setTimeout(180000);
  await enter(page, 's7');
  const sameView = await page.locator('.writ-view').elementHandle();
  const map = page.locator('[data-world-map-screen]');
  await expect(map).toHaveAttribute('data-world-map-chapter', '2');
  await shot(page, 'fen');
  for (const [x, z, district, photo] of [
    [169, 55, 3, 'glacier'],
    [61, 49, 4, 'coast'],
  ] as const) {
    await page.locator('[data-overview]').click();
    const chart = await page.locator('.chart').boundingBox();
    await page.mouse.click(chart!.x + (x * chart!.width) / 200, chart!.y + (z * chart!.height) / 160);
    await expect(map).toHaveClass(/walking/);
    await expect(map).not.toHaveClass(/walking/, { timeout: 85000 });
    await expect(map).toHaveAttribute('data-world-map-chapter', String(district));
    expect(await sameView!.evaluate((el) => el.isConnected)).toBe(true);
    await shot(page, photo);
  }
  await expect(page.locator('[data-start-battle]')).toHaveCount(0);
});

test('Арден · победа у маяка возвращает Яна на побережье и открывает след Вейра', async ({ page }) => {
  test.setTimeout(135000);
  await enter(page, 's16');
  await shot(page, 'lighthouse');
  await encounter(page);
  await page.locator('[data-start-battle]').click();
  await page.locator('#battle-skip-btn').click();
  const next = page.locator('#result-btn');
  await expect(next).toBeVisible({ timeout: 30000 });
  for (let n = 0; n < 6 && (await next.isVisible()); n++) await next.click();
  const ending = page.locator('dialog.letter[open]');
  await expect(ending).toContainText('След на север', { timeout: 15000 });
  await expect(ending).toContainText('увёл основную армию');
  await expect(ending).toContainText('Догоняй');
  await shot(page, 'conclusion');
  await ending.locator('[data-page-action]').click();
  await expect(page.locator('[data-visit=s16]')).toHaveCount(0);
  await page.reload();
  await page.locator('[data-title-action=continue]').click();
  await expect(page.locator('[data-world-map-chapter="4"]')).toBeVisible({ timeout: 25000 });
  await expect(ending).toHaveCount(0);
  await shot(page, 'beacons');
  await page.locator('[data-journal]').click();
  await expect(page.locator('.diary')).toContainText('Вейр ушёл на север');
  await expect(page.locator('.diary')).toContainText('След на север');
});
