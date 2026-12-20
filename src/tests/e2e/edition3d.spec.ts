/// <reference types="node" />
import { join } from 'node:path';
import { roadDialogue } from '../../content/kingdomStory';
import { voiceLines } from '../../edition/voiceCatalog';
import { approachSeconds, castSeconds, releasePhase, swingSeconds } from '../../core/actionTiming';
import { test, expect, type Page } from 'playwright/test';
import { dismissDialogs, e2eStorageKeys, unlockedProfileSave } from './helpers';
import { encounter, encounters, loadBattleSave, onRoad } from './roam';

async function open(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    if (msg.text().includes('THREE.BufferGeometry')) errors.push(msg.text());
    else console.log(msg.text());
  });
  await page.addInitScript((keys) => {
    localStorage.setItem(keys.analyticsNoTrack, '1');
    localStorage.setItem(keys.roster, '{"original":true}');
  }, e2eStorageKeys);
  await page.goto('/3d/');
  await expect(page.locator('[data-title-screen]')).toBeVisible({ timeout: 20000 });
  return errors;
}

async function capture(page: Page, name: string) {
  if (process.env.WRIT_SHOTS) {
    await page.waitForTimeout(600);
    await page.screenshot({ path: join(process.env.WRIT_SHOTS, 'writ-' + name + '.png') });
  }
}

test('3D · separate profile, campaign and first order', async ({ page }) => {
  test.setTimeout(120000);
  const errors = await open(page);
  const clip = voiceLines().get(roadDialogue.s1.after_win[0].text)!;
  let played = 0;
  page.on('request', request => {
    if (new URL(request.url()).pathname === '/voice/' + clip.file) played++;
  });
  await capture(page, 'title');
  await page.getByText('Как играть').click();
  await expect(page.locator('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('[data-title-action=new]').click();
  await page.locator('[data-page-action]').click();
  await expect(page.locator('[data-world-map-chapter="1"]')).toBeVisible();
  await page.locator('[data-overview]').click();
  await expect(page.locator('[data-place=s1]')).toHaveAttribute('data-place-state', 'available');
  await expect(page.locator('[data-place=s5]')).toHaveAttribute('data-place-state', 'available');
  await capture(page, 'map');
  await page.keyboard.press('Escape');
  await encounter(page);
  await expect(page.locator('[data-plan-locked]')).toBeVisible();
  await capture(page, 'prep');
  await page.locator('[data-start-battle]').click();
  await page.waitForTimeout(500);
  await dismissDialogs(page);
  await expect(page.locator('[data-battle-hud]')).toBeVisible();
  await capture(page, 'combat');
  await page.keyboard.press('Space');
  await expect(page.locator('[data-confirm-first-order]')).toBeVisible();
  await page.locator('[data-confirm-first-order]').click();
  await page.locator('[data-speed="8"]').first().click();
  await expect(page.locator('[data-arrival=healer]')).toBeVisible({ timeout: 35000 });
  await expect(page.locator('[data-arrival=healer] strong')).toHaveText('Фрея', { timeout: 15000 });
  await capture(page, 'met-healer');
  await expect(page.locator('#result-overlay')).toBeVisible({ timeout: 35000 });
  await capture(page, 'result');
  await page.locator('#result-replay-btn').click();
  await expect(page.locator('[data-replay-stage]')).toBeVisible();
  await page.locator('.writ-replay input[type=range]').press('End');
  await capture(page, 'replay');
  await page.keyboard.press('Escape');
  await expect(page.locator('#result-overlay')).toBeVisible();
  for (let slide = 0; slide < 5 && (await page.locator('#result-btn').isVisible()); slide++) {
    expect(played).toBe(0);
    await page.locator('#result-btn').click();
  }
  await expect(page.locator('[data-world-map-screen]')).toBeVisible({ timeout: 30000 });
  await expect(page.locator('.writ-workshop')).toHaveCount(0);
  await expect.poll(() => played).toBe(1);
  await expect(page.locator('body')).toHaveClass(/workshop-news/);
  await page.locator('[data-world-map-action=workshop]').click();
  await expect(page.locator('.writ-workshop')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('body')).not.toHaveClass(/workshop-news/);
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-world-map-action=sandbox]')).toHaveCount(0);
  expect(await page.evaluate((k) => localStorage.getItem(k), e2eStorageKeys.roster)).toEqual(
    '{"original":true}',
  );
  await page.reload();
  await expect(page.locator('[data-title-action=continue]')).toBeVisible({ timeout: 10000 });
  expect(errors).toEqual([]);
});

test('3D · workshop, camp and preparation shortcuts', async ({ page }) => {
  test.setTimeout(100000);
  await page.addInitScript(
    ({ keys, save }) => {
      localStorage.setItem('writ3d:' + keys.roster, JSON.stringify(save));
      localStorage.setItem(
        'writ3d:' + keys.worldMap,
        JSON.stringify({ nodes: { s1: 'completed', s2: 'available' } }),
      );
    },
    { keys: e2eStorageKeys, save: unlockedProfileSave },
  );
  const errors = await open(page);
  await page.locator('[data-title-action=new]').click();
  await page.getByText('Отмена').click();
  await page.locator('[data-title-action=continue]').click();
  await page.locator('[data-world-map-action=workshop]').click();
  await expect(page.locator('[data-character-preview-ready]').first()).toBeVisible();
  await capture(page, 'workshop');
  await page.locator('[data-workshop-close]').click();
  await encounter(page);
  await expect(page.locator('[data-plan-target]')).toBeVisible();
  await page.locator('[data-plan-mode=manual]').click();
  await expect(page.locator('[data-plan-mode=manual]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-plan-mode=auto]').click();
  const choice = await page.locator('[data-plan-target]').inputValue();
  await page.locator('[data-plan-apply]').click();
  await expect(page.locator('[data-plan-status]')).toContainText(choice);
  await page.locator('.skill-suggestion summary').click();
  await page.locator('[data-plan-order]').click();
  await expect(page.locator('.skill-suggestion')).toBeHidden();
  await capture(page, 'orders');
  await page.setViewportSize({ width: 1024, height: 690 });
  await page.locator('[data-plan-edit]').click();
  await expect(page.locator('#tab-script.active')).toBeVisible();
  await capture(page, 'editor');
  const healer = await page.locator('#game-container canvas').evaluate((canvas) => {
    const rect = canvas.getBoundingClientRect();
    const plane = canvas as HTMLCanvasElement;
    return {
      x: rect.left + (610 * rect.width) / plane.width,
      y: rect.top + (350 * rect.height) / plane.height,
    };
  });
  await page.mouse.click(healer.x, healer.y);
  await expect(page.locator('[data-enemy-scene-card]')).toContainText('Лекарь');
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-world-map-screen]')).toBeVisible();
  const stage = await page.locator('.writ-view').elementHandle();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-title-action=continue]')).toBeVisible();
  expect(await stage!.evaluate((node) => node.isConnected)).toBe(true);
  await page.setViewportSize({ width: 430, height: 860 });
  await capture(page, 'compact-title');
  await page.locator('[data-title-action=new]').click();
  await page.locator('dialog .gold').click();
  await page.locator('[data-page-action]').click();
  await page.locator('[data-overview]').click();
  await expect(page.locator('[data-place="s2"]')).toHaveCount(0);
  await capture(page, 'compact-map');
  await page.keyboard.press('Escape');
  await encounter(page);
  await expect(page.locator('[data-plan-locked]')).toBeVisible();
  await capture(page, 'compact-prep');
  expect(await page.evaluate((k) => localStorage.getItem(k), e2eStorageKeys.roster)).toEqual(
    '{"original":true}',
  );
  expect(errors).toEqual([]);
});

async function chapterTwoProfile(
  page: Page,
  party?: string[],
  progress: 'second' | 'legacy' = 'second',
) {
  await page.addInitScript(
    ({ keys, save, party, progress, journey }) => {
      if (localStorage.getItem('writ3d:' + keys.worldMap)) return;
      localStorage.setItem(
        'writ3d:' + keys.roster,
        JSON.stringify({
          ...save,
          states: save.states.map((hero) => ({ ...hero, unlocked: !party || party.includes(hero.id) })),
          firstOrderConfirmed: true,
          skillAutomationLessonSeen: true,
          targetPriorityLessonSeen: true,
          reactiveHealLessonSeen: true,
        }),
      );
      localStorage.setItem(
        'writ3d:' + keys.worldMap,
        JSON.stringify({
          nodes: {
            s1: 'completed',
            s2: 'completed',
            s3: 'completed',
            s4: 'completed',
            s4b: 'completed',
            boss1: 'completed',
            s5: 'completed',
            s6: 'completed',
            s7: progress === 'second' ? 'available' : 'completed',
            ...(progress === 'legacy' ? { s8: 'completed', endless1: 'available' } : {}),
          },
          journey,
        }),
      );
    },
    { keys: e2eStorageKeys, save: unlockedProfileSave, party, progress,
      journey: progress === 'legacy' ? undefined : onRoad('s7') },
  );
}

test('3D · Вулканический пролом с четырьмя героями в подготовке и бою', async ({ page }) => {
  test.setTimeout(80000);
  await page.setViewportSize({ width: 1470, height: 843 });
  await chapterTwoProfile(page, ['archer', 'healer', 'paladin', 'zara']);
  const errors = await open(page);
  await page.locator('[data-title-action=continue]').click();
  await encounter(page);
  await expect(page.locator('[data-prep-char][data-selected=true]')).toHaveCount(4);
  await expect(page.locator('[data-prep-actions-panel] h1')).toHaveText('Вулканический пролом');
  await expect(page.locator('canvas.writ-view')).toHaveCSS('opacity', '1');
  // Sample the empty foreground below the enemies in arena coordinates.
  const clip = await page.locator('#game-container canvas').evaluate((plane: HTMLCanvasElement) => {
    const rect = plane.getBoundingClientRect();
    const scale = rect.width / plane.width;
    return { x: rect.x + 270 * scale, y: rect.y + 440 * scale, width: 390 * scale, height: 70 * scale };
  });
  const floor = await page.screenshot({ clip, scale: 'css' });
  const orangeFraction = await page.evaluate(async (png) => {
    const image = new Image();
    image.src = 'data:image/png;base64,' + png;
    await image.decode();
    const ctx = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
    ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, image.width, image.height).data;
    let orange = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] > 170 && pixels[i + 1] < 140 && pixels[i + 2] < 72) orange++;
    }
    return orange / (image.width * image.height);
  }, floor.toString('base64'));
  // Allow isolated sparks, but no bright strokes across the floor.
  expect(orangeFraction).toBeLessThan(0.005);
  await capture(page, 'volcano-prep');
  await page.locator('[data-start-battle]').click();
  await dismissDialogs(page);
  await expect(page.locator('[data-battle-hud]')).toBeVisible();
  await capture(page, 'volcano-battle');
  expect(errors).toEqual([]);
});

test('3D · обзор всех арен кампании и побочных заданий', async ({ page }) => {
  test.skip(!process.env.WRIT_SHOTS, 'Visual review with WRIT_SHOTS');
  test.setTimeout(900000);
  await chapterTwoProfile(page);
  const errors = await open(page);
  for (const id of encounters) {
    await loadBattleSave(page, id);
    await capture(page, 'review-' + id);
  }
  expect(errors).toEqual([]);
});

test('3D · Ледяной венец открывается в старом профиле, подготовка и бой доступны', async ({ page }) => {
  test.setTimeout(120000);
  await chapterTwoProfile(page, undefined, 'legacy');
  const errors = await open(page);
  await page.locator('[data-title-action=continue]').click();
  await expect(page.locator('[data-world-map-chapter="3"]')).toBeVisible({ timeout: 20000 });
  await page.locator('[data-overview]').click();
  await expect(page.locator('[data-place=s8]')).toHaveAttribute('data-place-state', 'completed');
  await expect(page.locator('[data-place=s9]')).toHaveAttribute('data-place-state', 'available');
  await page.locator('[data-place=s9]').click();
  await expect(page.locator('.site-detail')).toContainText('Ледяной венец');
  await expect(page.locator('.site-detail')).toContainText('Ловчий');
  await expect(page.locator('[data-place=s16]')).toHaveCount(0);
  await capture(page, 'chapter3');
  await page.keyboard.press('Escape');
  await encounter(page);
  await capture(page, 'frost-prep');
  await page.locator('[data-start-battle]').click();
  await dismissDialogs(page);
  await expect(page.locator('[data-battle-hud]')).toBeVisible();
  await expect(page.locator('#endless-hud')).toHaveCount(0);
  await capture(page, 'frost-battle');
  expect(errors).toEqual([]);
});

test('3D · second chapter, biomes and exit from battle', async ({ page }) => {
  test.setTimeout(300000);
  await chapterTwoProfile(page);
  const errors = await open(page);
  await page.locator('[data-title-action=continue]').click();
  await expect(page.locator('[data-world-map-chapter="2"]')).toBeVisible({ timeout: 20000 });
  await capture(page, 'chapter2');
  await page.locator('[data-overview]').click();
  await expect(page.locator('[data-place=endless1]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.locator('[data-world-map-action=title]').click();
  for (const id of ['s3', 's5', 's6', 's7', 's8']) {
    await loadBattleSave(page, id);
    await expect(page.locator('canvas.writ-view')).toBeVisible();
    await capture(page, id);
  }
  await page.locator('[data-start-battle]').click();
  await dismissDialogs(page);
  await expect(page.locator('[data-battle-hud]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.writ-confirm')).toBeVisible();
  await page.keyboard.press('KeyZ');
  await expect(page.locator('.speed-btn.active')).toHaveAttribute('data-speed', '0');
  await page.locator('.writ-confirm [value=ok]').click();
  await expect(page.locator('[data-world-map-screen]')).toBeVisible();
  expect(errors).toEqual([]);
});

test('3D · Лира выпускает стрелу с тетивы, остальные герои атакуют от оружия', async ({ page }) => {
  test.setTimeout(110000);
  await chapterTwoProfile(page);
  const errors = await open(page);
  await page.locator('[data-title-action=continue]').click();
  await encounter(page);
  await page.locator('[data-plan-mode=manual]').click();
  await page.locator('[data-start-battle]').click();
  await dismissDialogs(page);
  await expect(page.locator('[data-battle-hud]')).toBeVisible();

  // Advance only the renderer between captures, keeping the simulation paused.
  const step = (seconds: number, attack = false) =>
    page.evaluate(
      async ({ seconds, attack }) => {
        type Unit = {
          base: import('three').Group;
          opponent?: Unit;
          enemy: boolean;
          actor: import('../../edition/actors').Actor;
          hitTime: number;
          incoming: number;
        };
        type Arena = {
          actors: Map<string, Unit>;
          fx: { root: import('three').Group; finish?: () => void }[];
        };
        const game = (
          window as Window & {
            __AUTO_RPG_DEBUG__?: { getRenderSystem: () => { arena: Arena; update: (dt: number) => void } };
          }
        ).__AUTO_RPG_DEBUG__!.getRenderSystem();
        const { arena } = game;
        if (attack) {
          // @ts-expect-error browser-side Vite source import
          const { uiManager } = await import('/src/ui/uiManager.ts');
          // @ts-expect-error browser-side Vite source import
          const { battleSystem } = await import('/src/core/battleSystem.ts');
          // @ts-expect-error browser-side Vite source import
          const { ecs } = await import('/src/core/ecs.ts');
          uiManager.setTimeScale(0, false);
          battleSystem.update(1.1, 0);
          for (let i = 0; i < 3; i++) game.update(1);
          const enemies = [...arena.actors.keys()].filter(
            (id) => ecs.getEntity(id)?.components.get('faction').side === 'enemy',
          );
          let n = 0;
          for (const id of arena.actors.keys()) {
            const entity = ecs.getEntity(id);
            if (entity?.components.get('faction').side !== 'player') continue;
            entity.components.get('cooldown').current = 0;
            const unit = arena.actors.get(id)!;
            const distance = (enemy: string) => unit.base.position.distanceTo(arena.actors.get(enemy)!.base.position);
            const selected = enemies[n++ % enemies.length];
            // Enemies may already have reached the formation while the browser opened the HUD.
            entity.components.get('target').targetId = ['axe', 'sword'].includes(unit.actor.weapon)
              ? [...enemies].sort((a, b) => distance(b) - distance(a))[0]
              : selected;
            battleSystem.triggerBasicAttack(id);
          }
        }
        game.update(seconds);
        const units = [...arena.actors.values()];
        const archer = units.find((unit) => !unit.enemy && unit.actor.weapon === 'bow')!;
        const melee = units.filter((unit) => !unit.enemy && ['axe', 'sword'].includes(unit.actor.weapon));
        const flights = arena.fx.filter((item) => item.finish);
        const tips = units.map(({ actor }) => actor.muzzle.getWorldPosition(actor.muzzle.position.clone()));
        return {
          feet: melee.map(({ base }) => ({ x: base.position.x, z: base.position.z })),
          reach: melee.map((u) => u.opponent?.base.position.distanceTo(u.base.position) ?? Infinity),
          visible: archer.actor.muzzle.children[0].visible,
          origins: flights.map((f) => Math.min(...tips.map((tip) => tip.distanceTo(f.root.position)))),
          hits: units.filter((unit) => unit.hitTime > 0).length,
          waiting: units.reduce((n, unit) => n + unit.incoming, 0),
        };
      },
      { seconds, attack },
    );
  const arrowRelease = castSeconds * releasePhase;
  const swordContact = approachSeconds + swingSeconds * releasePhase;
  const initial = await step(0, true);
  const moved = ({ feet }: typeof initial) =>
    feet.map(({ x, z }, i) => Math.hypot(x - initial.feet[i].x, z - initial.feet[i].z));
  const ready = await step(arrowRelease - 0.04);
  expect(ready.visible).toBe(true);
  expect(ready.origins).toHaveLength(0);
  expect(ready.waiting).toBe(6);
  expect(ready.hits).toBe(0);
  await capture(page, 'motion-draw');
  const release = await step(0.04);
  expect(release.visible).toBe(false);
  expect(release.origins).toHaveLength(4);
  expect(release.feet).toHaveLength(2);
  expect(Math.min(...moved(release))).toBeGreaterThan(45);
  expect(Math.max(...release.origins)).toBeLessThan(0.01);
  await capture(page, 'motion-release');
  const flight = await step(0.08);
  expect(flight.origins).toHaveLength(4);
  expect(Math.min(...flight.origins)).toBeGreaterThan(1);
  expect(flight.hits).toBe(0);
  await capture(page, 'motion-flight');
  const strike = await step(swordContact - arrowRelease - 0.08 + 0.001);
  expect(Math.max(...strike.reach)).toBeLessThan(95);
  expect(Math.min(...moved(strike))).toBeGreaterThan(60);
  await capture(page, 'motion-strike');
  const landed = await step(0.16);
  expect(landed.waiting).toBe(0);
  expect(landed.origins).toHaveLength(0);
  expect(landed.hits).toBeGreaterThan(0);
  await capture(page, 'motion-impact');
  const recovered = await step(0.37);
  expect(recovered.feet).toEqual(strike.feet);
  expect((await step(0.5)).feet).toEqual(strike.feet);
  const clicks = await page.evaluate(async (duration) => {
    // @ts-expect-error browser-side Vite source import
    const { battleSystem } = await import('/src/core/battleSystem.ts');
    // @ts-expect-error browser-side Vite source import
    const { uiManager } = await import('/src/ui/uiManager.ts');
    const id = uiManager.currentEntityId;
    battleSystem.update(1.1, 0);
    const first = battleSystem.activateSkill(id, 0);
    const second = battleSystem.activateSkill(id, 1);
    battleSystem.update(duration, 0);
    return [first, second, battleSystem.activateSkill(id, 1)];
  }, castSeconds);
  expect(clicks).toEqual([true, false, true]);
  expect(errors).toEqual([]);
});


test('3D · свободное поле, переключение отряда и журнал по герою', async ({ page }) => {
  test.setTimeout(155000);
  await chapterTwoProfile(page);
  const errors = await open(page);
  await page.locator('[data-title-action=continue]').click();
  await encounter(page);
  await page.locator('[data-plan-mode=manual]').click();
  await page.locator('[data-start-battle]').click();
  await dismissDialogs(page);
  const hud = page.locator('[data-battle-hud]');
  await expect(hud).toBeVisible();
  await expect(page.locator('#battle-script-panel')).toBeHidden();
  await expect(page.locator('#bottom-bar')).toBeHidden();
  await expect(hud.locator('[data-select-fighter]')).toHaveCount(6);
  await page.keyboard.press('KeyZ');
  await expect(page.locator('[data-speed="0"]')).toHaveClass(/active/);
  await page.keyboard.press('Digit6');
  await expect(hud.locator('.battle-self strong')).toHaveText('Грим');
  await hud.locator('[data-select-fighter=archer]').click();
  await expect(hud.locator('.battle-self strong')).toHaveText('Лира');
  const current = await hud.locator('.battle-foe strong').innerText();
  await hud.locator('.battle-foe').click();
  await expect(hud.locator('.battle-foe strong')).not.toHaveText(current);
  const position = () => page.evaluate(() => {
    type Actor = { enemy: boolean; actor: { weapon: string }; base: {position: {x:number}}; marker: unknown };
    type Debug = { getRenderSystem: () => { arena: { actors: Map<string, Actor> } } };
    const game = (window as Window & { __AUTO_RPG_DEBUG__?: Debug }).__AUTO_RPG_DEBUG__!.getRenderSystem();
    const hero = [...game.arena.actors.values()].find(x => !x.enemy && x.actor.weapon === 'bow')!;
    return { x: hero.base.position.x, marker: Boolean(hero.marker) };
  });
  const point = await page.locator('#game-container canvas').evaluate((node: HTMLCanvasElement) => {
    const rect = node.getBoundingClientRect();
    return {x: rect.x + 365 * rect.width / node.width, y: rect.y + 414 * rect.height / node.height};
  });
  const before = await position();
  await page.mouse.click(point.x, point.y);
  await expect.poll(position).toEqual({ x: before.x, marker: true });
  await capture(page, 'move');
  await page.locator('[data-speed="0"]').click();
  await expect.poll(async () => (await position()).x, {timeout: 10000}).toBeGreaterThan(before.x + 50);
  await page.keyboard.press('Space');
  await page.keyboard.press('KeyZ');
  await expect(page.locator('[data-speed="0"]')).toHaveClass(/active/);
  await capture(page, 'field');
  await hud.locator('.battle-self').click();
  const journal = page.locator('dialog.writ-journal');
  await expect(journal).toBeVisible();
  await expect(journal.locator('nav [aria-pressed=true]')).toHaveText('Лира');
  await journal.locator('nav button').first().click();
  await expect(journal.locator('ol')).toContainText('Лира');
  await capture(page, 'journal');
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-speed="0"]')).toHaveClass(/active/);
  for (const [width,height] of [[430,860],[800,390]]) {
    await page.setViewportSize({width,height});
    await capture(page, 'field-' + width);
    const inside = await hud.locator('button').evaluateAll(nodes => nodes.every(node => {
      const r=node.getBoundingClientRect();
      return r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight;
    }));
    expect(inside).toBe(true);
    const nameFits = await hud.locator('.battle-foe strong').evaluate(node => node.scrollWidth <= node.clientWidth);
    expect(nameFits).toBe(true);
  }
  await page.locator('#battle-restart-btn').click();
  await page.locator('.writ-confirm [value=ok]').click();
  await expect(page.locator('[data-select-fighter]')).toHaveCount(6);
  await expect(page.locator('.battle-self strong')).toHaveText('Лира');
  await expect(page.locator('#skill-bar')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('3D · знакомство при найме и повтор встречи в мастерской', async ({ page }) => {
  test.setTimeout(180000);
  await page.addInitScript(({keys,save})=>{
    localStorage.setItem('writ3d:' + keys.roster, JSON.stringify({
      ...save, essence:300, firstOrderConfirmed:true,
      states: save.states.map(hero => ({...hero,unlocked:['archer','healer','paladin'].includes(hero.id)}))
    }));
    localStorage.setItem('writ3d:' + keys.worldMap,JSON.stringify({nodes:{s1:'completed',s2:'available'},journey:{position:{x:18,z:133},scenes:['intro'],quests:[]}}));
  },{keys:e2eStorageKeys,save:unlockedProfileSave});
  const errors = await open(page);
  await page.locator('[data-title-action=continue]').click();
  await page.locator('[data-world-map-action=workshop]').click();
  for (const id of ['healer','paladin','zara','kaios','grim']) {
    if (['healer','paladin'].includes(id)) {
      await page.locator('[data-workshop-roster="'+id+'"]').click();
      await page.locator('[data-hero-memory="'+id+'"]').click();
    } else {
      if (id === 'zara') {
        await expect(page.locator('[data-workshop-add-recruit]')).toHaveCount(0);
        await page.locator('[data-workshop-close]').click();
        await capture(page, 'levon-stall');
        await page.locator('[data-visit=broker]').click();
        await expect(page.locator('dialog.letter')).toContainText('Механик Левон');
        await page.locator('[data-page-action]').click();
        await capture(page, 'recruit-merchant');
      }
      await page.locator('[data-recruit-hire="'+id+'"]').click();
    }
    const scene=page.locator('dialog[data-arrival="'+id+'"]');
    await expect(scene).toBeVisible();
    await expect(scene.locator('.writ-view')).toHaveCount(1);
    if(id==='paladin') await capture(page,'bars');
    await expect(scene).toHaveAttribute('data-spoken','true',{timeout:15000});
    await capture(page,'arrival-'+id);
    if(id==='grim') await page.keyboard.press('Escape');
    else await scene.locator('button').click();
    await expect(scene).toHaveCount(0);
    if (['healer','paladin'].includes(id))
      await expect(page.locator('[data-workshop-roster="'+id+'"]')).toBeVisible();
    else await expect(page.locator('[data-recruit-card="'+id+'"]')).toHaveCount(0);
    await expect(page.locator('body > .writ-view')).toHaveCount(1);
  }
  expect(await page.evaluate(k=>JSON.parse(localStorage.getItem('writ3d:'+k)!).essence,e2eStorageKeys.roster)).toBe(30);
  expect(errors).toEqual([]);
});
