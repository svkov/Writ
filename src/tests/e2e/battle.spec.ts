import { test, expect } from 'playwright/test';
import { loadBattleDirect, dismissDialogs, navigateToBattle, unlockedProfileSave } from './helpers';

test.describe('Combat log', () => {
  test('panel is visible and collapsed by default', async ({ page }) => {
    await navigateToBattle(page);

    const panel = page.locator('#combat-log-panel');
    await expect(panel).toBeVisible();
    await expect(panel).toHaveCSS('height', '46px');

    await page.evaluate(() => document.getElementById('combat-log-toggle')?.click());
    await expect(panel).toHaveCSS('height', '160px');

    await page.waitForFunction(
      () => {
        const items = document.querySelectorAll('#combat-log-list > div');
        return [...items].some(
          el => window.getComputedStyle(el).color === 'rgb(85, 85, 85)',
        );
      },
      { timeout: 8000 },
    );

    const items = page.locator('#combat-log-list > div');
    const count = await items.count();
    expect(count).toBeGreaterThan(2);

    const first = await items.first().textContent();
    expect(first).toMatch(/\[\d+:\d{2}\]/);

  });

  test('collapses to 46px and hides script entries from compact view', async ({ page }) => {
    await loadBattleDirect(page);

    const panel = page.locator('#combat-log-panel');
    await expect(panel).toHaveCSS('height', '46px');

    const items = page.locator('#combat-log-list > div');
    const colors = await items.evaluateAll(els =>
      els.map(el => window.getComputedStyle(el).color),
    );
    expect(colors.some(c => c === 'rgb(85, 85, 85)')).toBe(false);
  });

  test('expands back to 160px after manual toggle', async ({ page }) => {
    await loadBattleDirect(page);

    await expect(page.locator('#combat-log-panel')).toHaveCSS('height', '46px');
    await page.evaluate(() => document.getElementById('combat-log-toggle')?.click()); // expand

    await expect(page.locator('#combat-log-panel')).toHaveCSS('height', '160px');
  });

  test('right-side script flow stays visible when text combat log is collapsed or expanded', async ({ page }) => {
    await loadBattleDirect(page);

    const flow = page.locator('#battle-script-flow');
    const flowRows = flow.locator('.flow-rule');
    const log = page.locator('#combat-log-panel');

    await expect(flow).toBeVisible();
    await expect(flowRows.first()).toBeVisible();
    await expect(log).toHaveAttribute('data-combat-log-expanded', 'false');

    await page.locator('[data-combat-log-toggle="true"]').click();
    await expect(log).toHaveAttribute('data-combat-log-expanded', 'true');
    await expect(flow).toBeVisible();
    await expect(flowRows.first()).toBeVisible();

    await page.locator('[data-combat-log-toggle="true"]').click();
    await expect(log).toHaveAttribute('data-combat-log-expanded', 'false');
    await expect(flow).toBeVisible();
    await expect(flowRows.first()).toBeVisible();
  });

  test('death entry appears in red when enemy dies', async ({ page }) => {
    await loadBattleDirect(page, {
      saveData: {
        ...unlockedProfileSave,
        states: unlockedProfileSave.states.map((state) =>
          state.id === 'archer' ? { ...state, atk: 500, cd: 0.1 } : state,
        ),
      },
    });

    // Ждём пока кто-нибудь умрёт (max 30s)
    await page.waitForFunction(
      () => {
        const list = document.getElementById('combat-log-list');
        return list && [...list.children].some(
          el => window.getComputedStyle(el).color === 'rgb(231, 76, 60)',
        );
      },
      { timeout: 30000 },
    );

    // Закрыть возможный экран победы / levelup перед кликом
    await dismissDialogs(page);
    await page.evaluate(() => {
      document.getElementById('result-btn')?.click();
      document.getElementById('levelup-bonuses')?.querySelector('button')?.click();
    });

    const items = page.locator('#combat-log-list > div');
    const colors = await items.evaluateAll(els =>
      els.map(el => window.getComputedStyle(el).color),
    );
    expect(colors.some(c => c === 'rgb(231, 76, 60)')).toBe(true);
  });
});

test.describe('Debug indicators', () => {
  test('battle flow highlights rules when auto script runs', async ({ page }) => {
    await loadBattleDirect(page);

    // Ждём пока хотя бы один блок боевой flow-панели получит подсветку скрипта
    await page.waitForFunction(
      () => {
        const rules = document.querySelectorAll<HTMLElement>('#battle-script-flow .flow-rule');
        return rules.length > 0 && [...rules].some(rule => {
          const cond = rule.querySelector<HTMLElement>('.flow-cond');
          const act = rule.querySelector<HTMLElement>('.flow-act');
          return cond?.style.borderColor === 'rgb(39, 174, 96)' ||
            act?.style.borderColor === 'rgb(39, 174, 96)';
        });
      },
      { timeout: 8000 },
    );

    const highlightedRules = await page.locator('#battle-script-flow .flow-rule').evaluateAll(rules =>
      rules.filter(rule => {
        const cond = rule.querySelector<HTMLElement>('.flow-cond');
        const act = rule.querySelector<HTMLElement>('.flow-act');
        return cond?.style.borderColor === 'rgb(39, 174, 96)' ||
          act?.style.borderColor === 'rgb(39, 174, 96)';
      }).length,
    );
    expect(highlightedRules).toBeGreaterThan(0);
  });
});
