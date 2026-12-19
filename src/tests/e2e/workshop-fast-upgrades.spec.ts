import { expect, test, type Page } from 'playwright/test';
import {
  addStorageInitScript,
  fastGoto,
  openPreparation,
  unlockedProfileSave,
  waitForAppReady,
} from './helpers';

async function openWorkshop(page: Page, setup: {
  unlockCharIds?: string[];
  essence?: number;
  items?: string[];
  healerSkillPoints?: number;
  automationUnlocked?: boolean;
  initialSection?: 'characters' | 'skills' | 'equipment' | 'recruits';
} = {}) {
  await fastGoto(page);
  await page.evaluate(async ({
    unlockCharIds,
    essence,
    items,
    healerSkillPoints,
    automationUnlocked,
    initialSection,
  }: {
    unlockCharIds?: string[];
    essence?: number;
    items?: string[];
    healerSkillPoints?: number;
    automationUnlocked?: boolean;
    initialSection?: 'characters' | 'skills' | 'equipment' | 'recruits';
  }) => {
    const [{ roster }, { showWorkshopScreen }] = await Promise.all([
      // @ts-expect-error browser-side Vite source import
      import('/src/core/roster.ts'),
      // @ts-expect-error browser-side Vite source import
      import('/src/ui/workshopScreen.ts'),
    ]);

    localStorage.clear();
    roster.reset();
    unlockCharIds?.forEach((charId: string) => roster.unlock(charId));
    if (automationUnlocked) roster.unlockAutomation();
    if (typeof essence === 'number' && essence > 0) roster.addEssence(essence);
    items?.forEach((itemId: string) => roster.addItem(itemId));
    const healer = roster.getState('healer');
    if (healer && typeof healerSkillPoints === 'number') healer.skillPoints = healerSkillPoints;

    const worldOverlay = Array.from(document.body.children).find((element) =>
      element.textContent?.includes('ГЛАВА') &&
      window.getComputedStyle(element).position === 'fixed',
    );
    worldOverlay?.remove();

    void showWorkshopScreen({ initialSection: initialSection ?? 'characters' });
  }, setup);

  await page.waitForSelector('[data-workshop-hero="true"]');
}

test.describe('Спринт 36 — workshop fast upgrades', () => {
  test('ростер слева даёт нанять рекрута через + Добавить и герой остаётся видимым в разных разделах', async ({ page }) => {
    await openWorkshop(page, {
      unlockCharIds: ['healer'],
      essence: 80,
      initialSection: 'characters',
    });

    await expect(page.locator('[data-workshop-hero="true"]')).toContainText('Лира');
    await page.locator('[data-workshop-tab="recruits"]').click();
    await expect(page.locator('[data-workshop-hero="true"]')).toHaveCount(0);
    await expect(page.locator('[data-recruit-card="zara"]')).toBeVisible();
    await expect(page.locator('[data-recruit-preview="zara"] [data-character-preview="zara"]')).toBeVisible();
    await expect(page.locator('[data-recruit-card="zara"] [data-hero-action-list="true"]')).toContainText('Обычная атака');
    await expect(page.locator('[data-recruit-card="zara"] [data-hero-action-list="true"]')).toContainText('Ядовитый болт');
    await page.locator('[data-recruit-hire="zara"]').click();

    await expect(page.locator('[data-workshop-roster="zara"]')).toBeVisible();
    await expect(page.locator('[data-workshop-hero="true"]')).toContainText('Зара');
    await page.locator('[data-workshop-tab="skills"]').click();
    await expect(page.locator('[data-workshop-hero="true"]')).toContainText('Зара');
    await page.locator('[data-workshop-tab="equipment"]').click();
    await expect(page.locator('[data-workshop-hero="true"]')).toContainText('Зара');
  });

  test('attention badges show skill and equipment counts without recommending a node or item', async ({ page }) => {
    await openWorkshop(page, {
      unlockCharIds: ['healer'],
      items: ['hunter_bow', 'restoration_wand'],
      healerSkillPoints: 1,
      initialSection: 'characters',
    });

    await expect(page.locator('[data-workshop-actionable-hero="true"]')).toHaveCount(0);
    await expect(page.locator('[data-workshop-actionable-section="true"]')).toHaveCount(0);
    await expect(page.locator('[data-workshop-actionable-node="true"]')).toHaveCount(0);
    await expect(page.locator('[data-workshop-actionable-item="true"]')).toHaveCount(0);
    await expect(page.locator('[data-workshop-quick-path="true"]')).toHaveCount(0);

    await expect(page.locator('[data-workshop-roster="archer"] [data-workshop-attention-badge="equipment"]')).toHaveText('Экип. 1');
    await expect(page.locator('[data-workshop-roster="healer"] [data-workshop-attention-badge="skills"]')).toHaveText('Умения 1');
    await expect(page.locator('[data-workshop-roster="healer"] [data-workshop-attention-badge="equipment"]')).toHaveText('Экип. 1');

    await page.locator('[data-workshop-roster="healer"]').click();
    await expect(page.locator('[data-workshop-attention-section="skills"]')).toHaveText('Умения · 1');
    await expect(page.locator('[data-workshop-attention-section="equipment"]')).toHaveText('Экипировка · 1');

    await page.locator('[data-workshop-tab="skills"]').click();
    await expect(page.locator('[data-skill-node-recommended="true"]')).toHaveCount(0);
    await page.locator('[data-skill-node="healer_nature_1"]').click();
    await page.getByRole('button', { name: 'Изучить узел' }).click();

    await expect(page.locator('[data-workshop-roster="healer"] [data-workshop-attention-badge="skills"]')).toHaveCount(0);
    await expect(page.locator('[data-workshop-attention-section="skills"]')).toHaveCount(0);
    await expect(page.locator('[data-workshop-roster="healer"] [data-workshop-attention-badge="equipment"]')).toHaveText('Экип. 1');

    await page.locator('[data-workshop-tab="equipment"]').click();
    await page.locator('[data-item-card="restoration_wand"]').click();

    await expect(page.locator('[data-workshop-roster="healer"] [data-workshop-attention-badge="equipment"]')).toHaveCount(0);
    await expect(page.locator('[data-workshop-attention-section="equipment"]')).toHaveCount(0);
  });

  test('Герой показывает все действия, а Скрипт сохраняется в library и виден в prep', async ({ page }) => {
    await openWorkshop(page, {
      unlockCharIds: ['healer'],
      automationUnlocked: true,
      initialSection: 'characters',
    });

    await expect(page.locator('[data-workshop-hero="true"]')).toContainText('Лира');
    await expect(page.locator('[data-hero-action-list="true"]')).toContainText('Обычная атака');
    await expect(page.locator('[data-hero-action-list="true"]')).toContainText('Точный выстрел');
    await expect(page.locator('[data-hero-action-list="true"]')).toContainText('Залп');
    await expect(page.locator('[data-hero-action-list="true"]')).not.toContainText('precise_shot');

    await page.locator('[data-workshop-tab="script"]').click();
    await expect(page.locator('[data-workshop-script="true"]')).toBeVisible();
    const workshopRule = page.locator('[data-workshop-script="true"] ~ div .rule-row').first();
    await expect(workshopRule).toBeVisible();
    await workshopRule.locator('[data-control="action-type"]').selectOption('use_skill');
    await workshopRule.locator('[data-control="action-param"]').selectOption('precise_shot');

    const persisted = await page.evaluate(() => {
      const raw = localStorage.getItem('automate_rpg_script_library_v1');
      return raw ? JSON.parse(raw).archer.presets[0].script : null;
    });
    expect(persisted.version).toBe(3);
    expect(persisted.rules[0].action).toEqual({ type: 'use_skill', param: { type: 'skill_id', value: 'precise_shot' } });

    await page.getByRole('button', { name: '← На карту' }).click();

    await addStorageInitScript(page, {
      roster: unlockedProfileSave,
      scriptLibrary: {
        archer: {
          active: 'default',
          presets: [{ id: 'default', name: 'Основной', script: persisted }],
        },
      },
      noTrack: true,
    });
    await waitForAppReady(page);
    await openPreparation(page, 'Дорога разбойников');
    await page.locator('.tab-btn[data-tab="script"]').click();
    await expect(page.locator('#tab-script .rule-row').first().locator('[data-control="action-type"]')).toHaveValue('use_skill');
    await expect(page.locator('#tab-script .rule-row').first().locator('[data-control="action-param"]')).toHaveValue('precise_shot');
  });
});
