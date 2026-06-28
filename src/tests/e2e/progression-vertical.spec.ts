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

async function seedLyraProgression(page: Page) {
  await page.evaluate(async (unlockedNodes) => {
    // @ts-expect-error browser-side Vite source import
    const { roster } = await import('/src/core/roster.ts');
    roster.reset();
    roster.unlockAutomation();
    const archer = roster.getState('archer');
    if (archer) {
      archer.level = 6;
      archer.skillPoints = 1;
      archer.unlocked = true;
      archer.unlockedNodes = unlockedNodes;
    }
    roster.unlock('archer');
  }, lyraDepthProfile.states.find(state => state.id === 'archer')?.unlockedNodes ?? []);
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
    await expect(page.locator('[data-skill-node-detail="true"]')).toContainText('ТОЧНОСТЬ · D5 · 1 SP');
    await expect(page.locator('[data-skill-node-detail="true"]')).toContainText('Глаз охотника');
    await expect(page.locator('[data-skill-node-detail="true"]')).not.toContainText('archer_accuracy_5');

    await page.locator('[data-workshop-tab="characters"]').click();
    const actions = page.locator('[data-hero-action-list="true"]');
    await expect(actions).toContainText('Пронзающий выстрел');
    await expect(actions).toContainText('Прижать');
    await expect(page.locator('[data-hero-passive-effects="true"]')).toContainText('+2 Урон');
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
