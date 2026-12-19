import { expect, Page, test } from 'playwright/test';
import {
  openPreparation,
  unlockedProfileSave,
  waitForAppReady,
  waitForWorldMap,
} from './helpers';

const lyraDepthProfile = {
  ...unlockedProfileSave,
  states: unlockedProfileSave.states.map(state => state.id === 'archer'
    ? {
        ...state,
        level: 6,
        skillPoints: 1,
        unlockedNodes: [
          'archer_accuracy_1',
          'archer_accuracy_2',
          'archer_accuracy_3',
          'archer_accuracy_4',
          'archer_accuracy_5',
          'archer_shadow_1',
          'archer_shadow_2',
          'archer_shadow_3',
          'archer_shadow_4',
        ],
      }
    : state),
  automationUnlocked: true,
  firstAutoWinShown: true,
  skillAutomationLessonSeen: true,
  firstEditorTutorialSeen: true,
};

async function seedLyraProgression(page: Page, essence = 0) {
  await page.evaluate(async ({ unlockedNodes, essence }) => {
    // @ts-expect-error browser-side Vite source import
    const { roster } = await import('/src/core/roster.ts');
    roster.reset();
    roster.unlockAutomation();
    if (essence > 0) roster.addEssence(essence);
    const archer = roster.getState('archer');
    if (archer) {
      archer.level = 6;
      archer.skillPoints = 1;
      archer.unlocked = true;
      archer.unlockedNodes = unlockedNodes;
    }
    roster.unlock('archer');
  }, {
    unlockedNodes: lyraDepthProfile.states.find(state => state.id === 'archer')?.unlockedNodes ?? [],
    essence,
  });
}

async function seedZaraDepthProgression(page: Page) {
  await page.evaluate(async () => {
    // @ts-expect-error browser-side Vite source import
    const { roster } = await import('/src/core/roster.ts');
    roster.reset();
    roster.unlockAutomation();
    roster.addEssence(500);
    roster.recruit('zara');
    const zara = roster.getState('zara');
    if (zara) {
      zara.level = 6;
      zara.skillPoints = 8;
      zara.unlocked = true;
      [
        'zara_embers_1',
        'zara_embers_2',
        'zara_embers_3',
        'zara_embers_4',
        'zara_embers_5',
        'zara_venom_1',
        'zara_venom_2',
        'zara_venom_3',
      ].forEach(nodeId => roster.unlockSkillNode('zara', nodeId));
    }
  });
}

async function openWorkshop(page: Page, initialSection: 'characters' | 'skills' | 'script') {
  await page.evaluate(async (section) => {
    // @ts-expect-error browser-side Vite source import
    const { showWorkshopScreen } = await import('/src/ui/workshopScreen.ts');
    const worldOverlay = Array.from(document.body.children).find((element) =>
      element.textContent?.includes('ГЛАВА') &&
      window.getComputedStyle(element).position === 'fixed',
    );
    worldOverlay?.remove();
    void showWorkshopScreen({ initialSection: section });
  }, initialSection);
  await page.waitForSelector('[data-workshop-tab]');
}

test.describe('Sprint 69 progression vertical slice', () => {
  test('Workshop shows Lyra depth-5 schema and shared action facts', async ({ page }) => {
    await waitForAppReady(page);
    await seedLyraProgression(page);
    await openWorkshop(page, 'characters');
    await page.locator('[data-workshop-tab="skills"]').click();
    await page.waitForSelector('[data-skill-node="archer_accuracy_5"]');

    await page.locator('[data-skill-node="archer_accuracy_5"]').click();
    await expect(page.locator('[data-skill-node-detail="true"]')).toContainText('ТОЧНОСТЬ · ступень 5 · 1 оч. умения');
    await expect(page.locator('[data-skill-node-detail="true"]')).toContainText('Глаз охотника');
    await expect(page.locator('[data-skill-node-detail="true"]')).not.toContainText('archer_accuracy_5');

    await page.locator('[data-workshop-tab="characters"]').click();
    const actions = page.locator('[data-hero-action-list="true"]');
    await expect(actions).toContainText('Пронзающий выстрел');
    await expect(actions).toContainText('Прижать');
    await expect(page.locator('[data-hero-passive-effects="true"]')).toContainText('+2 к урону');
  });

  test('prep editor sees unlocked 35% condition and Lyra active skill', async ({ page }) => {
    await waitForAppReady(page);
    await waitForWorldMap(page, 'ГЛАВА 1');
    await seedLyraProgression(page);
    await openPreparation(page, 'Дорога разбойников');
    await expect(page.locator('[data-arena-planning="true"]')).toBeVisible();

    const prepFacts = await page.evaluate(async () => {
      const scriptEngineModule = await (
        // @ts-expect-error browser-side Vite source import
        import('/src/core/scriptEngine.ts')
      );
      const { getCharacterSkillDefs, getConditionPercentageOptions } = scriptEngineModule;
      const hp35 = getConditionPercentageOptions('archer', 'current_enemy', 'hp_below')
        .find((option: { value: number }) => option.value === 35);
      const piercing = getCharacterSkillDefs('archer')
        .find((skill: { id: string }) => skill.id === 'piercing_shot');
      return {
        hp35Exists: Boolean(hp35),
        hp35Disabled: hp35?.disabled ?? null,
        piercingExists: Boolean(piercing),
        piercingCooldown: piercing?.cooldown ?? null,
      };
    });

    expect(prepFacts).toEqual({
      hp35Exists: true,
      hp35Disabled: false,
      piercingExists: true,
      piercingCooldown: 6,
    });
  });
});

test.describe('Sprint 70 Chapter 2 progression data slice', () => {
  test('Workshop and prep see Zara depth-5 branch facts', async ({ page }) => {
    await waitForAppReady(page);
    await seedZaraDepthProgression(page);
    await page.reload();
    await waitForWorldMap(page, 'ГЛАВА 1');
    await openPreparation(page, 'Дорога разбойников');
    await expect(page.locator('[data-prep-char="zara"]')).toContainText('Зара');
    const prepFacts = await page.evaluate(async () => {
      const scriptEngineModule = await (
        // @ts-expect-error browser-side Vite source import
        import('/src/core/scriptEngine.ts')
      );
      const { getCharacterSkillDefs, getConditionStatusOptions } = scriptEngineModule;
      const burn = getConditionStatusOptions('zara', 'current_enemy')
        .find((option: { value: string }) => option.value === 'burn');
      const decay = getCharacterSkillDefs('zara')
        .find((skill: { id: string }) => skill.id === 'decay_bolt');
      return {
        burnExists: Boolean(burn),
        burnDisabled: burn?.disabled ?? null,
        decayExists: Boolean(decay),
      };
    });

    expect(prepFacts).toEqual({
      burnExists: true,
      burnDisabled: false,
      decayExists: true,
    });

    await openWorkshop(page, 'characters');
    await page.locator('[data-workshop-roster="zara"]').click();
    await page.locator('[data-workshop-tab="skills"]').click();
    await page.waitForSelector('[data-skill-node="zara_embers_5"]');

    await page.locator('[data-skill-node="zara_embers_5"]').click();
    await expect(page.locator('[data-skill-node-detail="true"]')).toContainText('УГЛИ · ступень 5 · 1 оч. умения');
    await expect(page.locator('[data-skill-node-detail="true"]')).toContainText('Пожар');
    await expect(page.locator('[data-skill-node-detail="true"]')).not.toContainText('zara_embers_5');

    await page.locator('[data-workshop-tab="characters"]').click();
    const actions = page.locator('[data-hero-action-list="true"]');
    await expect(actions).toContainText('Огненный ливень');
    await expect(actions).toContainText('Тленный болт');
  });
});

test.describe('Sprint 72 branch ascension', () => {
  test('Workshop buys branch ascension after depth-5 capstone without auto-buy', async ({ page }) => {
    await waitForAppReady(page);
    await seedLyraProgression(page, 500);
    await openWorkshop(page, 'skills');
    await page.waitForSelector('[data-skill-node="archer_accuracy_5"]');
    await page.locator('[data-skill-node="archer_accuracy_5"]').click();

    await expect(page.locator('[data-branch-ascension="accuracy"]')).toContainText('Возвышение ветки');
    await expect(page.locator('[data-branch-ascension-step="accuracy"]')).toContainText('Шаг 0/3');
    await expect(page.locator('[data-branch-ascension-state="accuracy"]')).toContainText('Цена: 80 эсс.');
    await expect(page.locator('[data-branch-ascension-effect="accuracy"]')).toContainText('В бою оно пока не даёт бонусов');

    await page.locator('[data-branch-ascension-buy="accuracy"]').click();

    await expect(page.locator('[data-workshop-essence="true"]')).toContainText('420');
    await expect(page.locator('[data-branch-ascension-step="accuracy"]')).toContainText('Шаг 1/3');
    await expect(page.locator('[data-branch-ascension-state="accuracy"]')).toContainText('Цена: 120 эсс.');

    const profile = await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { roster } = await import('/src/core/roster.ts');
      return {
        essence: roster.getEssence(),
        step: roster.getBranchAscensionStep('archer', 'accuracy'),
      };
    });
    expect(profile).toEqual({ essence: 420, step: 1 });
  });
});
