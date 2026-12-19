import { expect, test } from 'playwright/test';
import { e2eStorageKeys, unlockedProfileSave } from './helpers';

test('3D · Лира выбирает лекаря и добавляет точный выстрел, Фрея лечит раненого союзника', async ({
  page,
}) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(
    ({ keys, save }) => {
      localStorage.setItem(keys.analyticsNoTrack, '1');
      localStorage.setItem(
        'writ3d:' + keys.roster,
        JSON.stringify({
          ...save,
          states: save.states.map((hero) => ({ ...hero, unlocked: ['archer', 'healer'].includes(hero.id) })),
          firstOrderConfirmed: true,
          targetPriorityLessonSeen: false,
          skillAutomationLessonSeen: false,
          reactiveHealLessonSeen: false,
        }),
      );
      localStorage.setItem(
        'writ3d:' + keys.worldMap,
        JSON.stringify({
          nodes: { s1: 'completed', s2: 'completed', s3: 'available' },
        }),
      );
    },
    { keys: e2eStorageKeys, save: unlockedProfileSave },
  );

  const profile = () =>
    page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), 'writ3d:' + e2eStorageKeys.roster);
  const flow = page.locator('#battle-script-flow');
  const editor = page.locator('#tab-script.active');
  const archer = editor.locator('.orders-board[data-quick-hero=archer]');
  const healer = editor.locator('.orders-board[data-quick-hero=healer]');

  await page.goto('/3d/');
  await expect(page.locator('[data-title-action=continue]')).toBeVisible({ timeout: 20000 });
  await page.locator('[data-title-action=continue]').click();
  await page.locator('[data-world-map-node=s2]').click();
  await page.locator('[data-world-map-start]').click();
  await expect(
    flow.locator('[data-prep-actions-panel] + [data-quick-lesson-kind=priority] + .writ-plan'),
  ).toBeVisible();
  await expect(page.locator('[data-skill-automation-lesson]')).toHaveCount(0);
  await flow.locator('[data-quick-lesson=priority]').click();
  await expect(archer).toBeVisible();
  await expect(archer.locator('[data-quick-target=enemy_class-support]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(await profile()).toMatchObject({ targetPriorityLessonSeen: true, skillAutomationLessonSeen: false });

  await flow.locator('[data-quick-lesson=skill]').click();
  await expect(archer.locator('[data-quick-rule][data-quick-skill=precise_shot]')).toBeVisible();
  await expect(flow.locator('[data-quick-lesson-kind]')).toHaveCount(0);
  expect(await profile()).toMatchObject({ skillAutomationLessonSeen: true, reactiveHealLessonSeen: false });

  await flow.locator('[data-prep-back]').click();
  await page.locator('[data-world-map-node=s3]').click();
  await page.locator('[data-world-map-start]').click();
  await flow.locator('[data-quick-lesson=heal]').click();
  await expect(healer).toBeVisible();
  const healRule = healer.locator('[data-quick-rule][data-quick-skill=ally_heal]');
  await expect(healRule).toBeVisible();
  await expect(healRule).toContainText('70%');
  await expect(flow.locator('[data-quick-lesson-kind]')).toHaveCount(0);
  expect(await profile()).toMatchObject({
    targetPriorityLessonSeen: true,
    skillAutomationLessonSeen: true,
    reactiveHealLessonSeen: true,
  });
  expect(errors).toEqual([]);
});
