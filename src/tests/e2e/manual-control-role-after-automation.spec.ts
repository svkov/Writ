import { expect, Page, test } from 'playwright/test';
import {
  advancePostBattleToSlide,
  forceVictory,
  loadBattleDirect,
  unlockedProfileSave,
} from './helpers';

const sprint65Save = {
  ...unlockedProfileSave,
  automationUnlocked: true,
  firstAutoWinShown: false,
  states: unlockedProfileSave.states.map(state => ({
    ...state,
    unlocked: ['archer', 'paladin'].includes(state.id),
    level: ['archer', 'paladin'].includes(state.id) ? 5 : state.level,
    maxHp: state.id === 'archer' ? 360 : state.id === 'paladin' ? 620 : state.maxHp,
    atk: state.id === 'archer' ? 28 : state.id === 'paladin' ? 24 : state.atk,
    def: state.id === 'archer' ? 18 : state.id === 'paladin' ? 42 : state.def,
  })),
};

async function pressPhysical(page: Page, code: string) {
  await page.evaluate((physicalCode) => {
    window.dispatchEvent(new KeyboardEvent('keydown', {
      code: physicalCode,
      key: physicalCode.replace('Key', '').toLowerCase(),
      bubbles: true,
    }));
  }, code);
}

async function runtimeState(page: Page) {
  return page.evaluate(async () => {
    // @ts-expect-error browser-side Vite source import
    const { ecs } = await import('/src/core/ecs.ts');
    // @ts-expect-error browser-side Vite source import
    const { battleSystem } = await import('/src/core/battleSystem.ts');
    // @ts-expect-error browser-side Vite source import
    const { scriptEngine } = await import('/src/core/scriptEngine.ts');
    // @ts-expect-error browser-side Vite source import
    const { uiManager } = await import('/src/ui/uiManager.ts');
    const paladin = ecs.getEntities().find((entity: any) =>
      (ecs.getComponent(entity, 'charId') as { charId: string } | undefined)?.charId === 'paladin' &&
      (ecs.getComponent(entity, 'faction') as { side: string } | undefined)?.side === 'player',
    );
    const paladinSkill = paladin
      ? ecs.getComponent(paladin, 'skill') as { currentCd: number } | undefined
      : undefined;
    return {
      flags: battleSystem.getBattleResultFlags(),
      scriptRunning: scriptEngine.isRunning(),
      timeScale: uiManager.timeScale,
      paladinSkillCd: paladinSkill?.currentCd ?? null,
    };
  });
}

test.describe('Sprint 65 — manual control role after automation', () => {
  test('paused auto-battle shows manual override affordance and resumes scripts after non-main hero skill', async ({ page }) => {
    await loadBattleDirect(page, {
      autoMode: true,
      levelId: 4,
      selectedCharIds: ['archer', 'paladin'],
      saveData: sprint65Save,
    });

    await expect(page.locator('[data-manual-override-hint="true"]')).toHaveCount(0);

    await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { uiManager } = await import('/src/ui/uiManager.ts');
      uiManager.setTimeScale(0, false);
    });
    await expect(page.locator('[data-manual-override-hint="true"]')).toContainText('Ручной приказ');

    await pressPhysical(page, 'Digit2');
    await expect(page.locator('[data-active-hero-indicator="paladin"]')).toBeVisible();
    await pressPhysical(page, 'KeyQ');

    await expect.poll(async () => (await runtimeState(page)).flags.manualInputUsed).toBe(true);
    const afterOverride = await runtimeState(page);
    expect(afterOverride.scriptRunning).toBe(true);
    expect(afterOverride.timeScale).toBe(1);
    expect(afterOverride.paladinSkillCd).toBeGreaterThan(0);
    await expect(page.locator('[data-manual-override-hint="true"]')).toHaveCount(0);
  });

  test('manual override prevents first-auto-win celebration and explains it in result summary', async ({ page }) => {
    await loadBattleDirect(page, {
      autoMode: true,
      levelId: 4,
      selectedCharIds: ['archer', 'paladin'],
      saveData: sprint65Save,
    });

    await page.evaluate(async () => {
      // @ts-expect-error browser-side Vite source import
      const { uiManager } = await import('/src/ui/uiManager.ts');
      uiManager.setTimeScale(0, false);
    });
    await pressPhysical(page, 'Digit2');
    await pressPhysical(page, 'KeyQ');
    await forceVictory(page);

    await expect(page.locator('#result-box')).not.toContainText('Первая победа по скрипту');
    await advancePostBattleToSlide(page, 'summary');
    await expect(page.locator('#result-detail')).toContainText('Для первой победы по скрипту пройди бой без ручных приказов');
  });
});
