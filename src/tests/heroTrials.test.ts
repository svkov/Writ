import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { BattleSystem, battleSystem } from '../core/battleSystem';
import { combatLog } from '../core/combatLog';
import type { CharIdComponent, FactionComponent, HealthComponent, SkillComponent } from '../core/components';
import { ecs } from '../core/ecs';
import { HERO_TRIALS } from '../core/heroTrials';
import { getLevelEnemySummary, levelManager } from '../core/levelManager';
import type { RewardSummaryViewModel } from '../core/postBattleRewards';
import { roster } from '../core/roster';
import { createParallelScript, scriptEngine, type CharacterScript } from '../core/scriptEngine';
import { fieldThreats, fieldUnit } from '../core/tacticalField';
import { WorldMapManager, worldMap } from '../core/worldMap';
import { chapterOf, isMainPathNode } from '../core/worldMapCatalog';
import { addQuickRule, setQuickTarget } from '../edition/quickRules';

vi.mock('../editionMode', () => ({ is3D: true }));

let result: RewardSummaryViewModel;
beforeEach(() => {
  roster.reset();
  worldMap.reset(true);
  vi.spyOn(Math, 'random').mockReturnValue(0.6);
  vi.spyOn(console, 'log').mockImplementation(() => {});
  levelManager.init({
    onBeforeLoad: () => { battleSystem.reset(); combatLog.clear(); },
    onHeroCreated: () => {},
    onShowPostBattle: async ({ viewModel }) => {
      result = viewModel;
      return { lootChoice: null };
    },
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  scriptEngine.stop();
  battleSystem.reset();
  ecs.reset();
});

function players() {
  return ecs.getEntities().filter(e => ecs.getComponent<FactionComponent>(e, 'faction')?.side === 'player');
}

function findChar(id: string) {
  return ecs.getEntities().find(e => ecs.getComponent<CharIdComponent>(e, 'charId')?.charId === id)!;
}

async function progressTo(row: number) {
  for (const n of worldMap.getNodes().filter(n => isMainPathNode(n) && n.row <= row)) {
    levelManager.loadLevel(n.levelId, undefined, n.name, n.id, { startBattle: false });
    await battleSystem.onVictory?.();
    worldMap.markCompleted(n.id);
  }
}

it.each(HERO_TRIALS)('открывает $title на старом профиле и не меняет основной путь', trial => {
  const map = new WorldMapManager({
    getItem: () => JSON.stringify({ nodes: { [trial.after]: 'completed' } }),
    setItem: () => {}, removeItem: () => {},
  });
  const suggested = map.getSuggestedMainPathNode();
  const node = map.getNodeById(trial.id)!;
  expect(chapterOf(node)).toBe(trial.levelId === 19 ? 2 : 3);
  expect(node.enemies).toBe(getLevelEnemySummary(node.levelId));
  expect(map.getState(trial.id)).toBe('available');
  map.markFailed(trial.id);
  expect(map.getSuggestedMainPathNode()).toBe(suggested);
  map.markCompleted(trial.id);
  expect(map.getSuggestedMainPathNode()).toBe(suggested);
  expect(map.isLastNode(trial.id)).toBe(false);
});

it.each(HERO_TRIALS)('$title допускает одного героя и даёт предмет только за первую победу', async trial => {
  await progressTo(trial.row);
  const balance = roster.getEssence();
  const load = () => levelManager.loadLevel(trial.levelId, ['healer', 'zara'], trial.title, trial.id);
  load();
  expect(players()).toEqual([findChar(trial.soloCharId)]);
  await battleSystem.onDefeat?.();
  expect(roster.hasItem(trial.rewardItemId)).toBe(false);
  load();
  await battleSystem.onVictory?.();
  expect(result.loot.mode).toBe('auto_granted');
  expect(result.loot.grantedItems.map(item => item.id)).toEqual([trial.rewardItemId]);
  // A reload between the grant and closing the reward screen must also be idempotent.
  load();
  await battleSystem.onVictory?.();
  expect(result.loot.mode).toBe('none');
  expect(roster.getOwnedItemIds().filter(id => id === trial.rewardItemId)).toHaveLength(1);
  expect(roster.getEssence()).toBe(balance);
});

function simulate(levelId: number, skills: string[], priority?: string) {
  levelManager.loadLevel(levelId, undefined, undefined, undefined, { startBattle: false });
  const [hero] = players();
  let script: CharacterScript = createParallelScript([], []);
  for (const skill of [...skills, 'attack']) script = addQuickRule(script, skill);
  if (priority) script = setQuickTarget(script, priority === 'lowest_hp'
    ? { type: 'target_priority', value: 'lowest_hp' }
    : { type: 'enemy_name', value: priority });
  scriptEngine.setEntityRules(hero.id, script);
  scriptEngine.start();
  const simulation = new BattleSystem(true);
  simulation.beginBattle();
  return simulation.simulateToEnd().outcome;
}

it('Дуэлянт парирует стрелы вблизи, Лира побеждает с приказом держать дистанцию', async () => {
  await progressTo(7);
  expect(simulate(19, ['precise_shot'])).toBe('defeat');
  expect(combatLog.getAll().some(e => e.text.includes('отбил стрелу'))).toBe(true);
  expect(simulate(19, ['distance', 'precise_shot'])).toBe('victory');
});

it('Эйтан проигрывает с фокусом на Страже, но побеждает при смене приоритета', async () => {
  await progressTo(11);
  expect(simulate(20, ['evade'])).toBe('defeat');
  expect(simulate(20, ['evade'], 'lowest_hp')).toBe('defeat');
  expect(simulate(20, ['evade'], 'Застрельщик')).toBe('victory');
  expect(simulate(20, [], 'Застрельщик')).toBe('victory');
});

it('Страж повторяет круговой удар вокруг себя, даже если герой ушёл к лучнику', () => {
  roster.unlock('paladin');
  levelManager.loadLevel(20);
  battleSystem.update(1.2, 1.2);
  const [first] = fieldThreats();
  expect(first).toMatchObject({ name: 'Круговой удар', duration: 2.5 });
  battleSystem.moveFighter(players()[0].id, 612, 410);
  battleSystem.update(3.1, 4.3);
  const [second] = fieldThreats();
  expect(second).not.toBe(first);
  expect(second.x).toBeCloseTo(fieldUnit(second.casterId)!.x);
  expect(second.z).toBeCloseTo(fieldUnit(second.casterId)!.z);
});

it.each([true, false])('смена фазы королевы переводит заморозку на другую сторону, Оракул жив — %s', alive => {
  levelManager.loadLevel(14);
  const queen = findChar('frost_queen');
  const hp = ecs.getComponent<HealthComponent>(queen, 'health')!;
  if (!alive) ecs.removeEntity(findChar('frost_oracle').id);
  for (const ratio of [0.64, 0.29]) {
    hp.current = hp.max * ratio;
    battleSystem.update(0.1, performance.now() / 1000 + 1 - ratio);
    const frozen = (id: string) => battleSystem.getStatusEffects(id).some(e => e.type === 'stun' && e.duration === 2);
    expect(frozen(players()[0].id)).toBe(alive);
    expect(frozen(queen.id)).toBe(!alive);
  }
});

it.each([true, false])('разряд после «Ока бури» зависит от Ветролова на момент удара, жив — %s', alive => {
  levelManager.loadLevel(18);
  const hero = players()[0];
  const admiral = findChar('chapter2_boss');
  const wind = findChar('frost_oracle');
  for (const e of ecs.getEntities()) {
    if (e !== hero && e !== admiral && e !== wind) ecs.removeEntity(e.id);
  }
  ecs.getComponent<SkillComponent>(admiral, 'skill')!.currentCd = 0;
  battleSystem.update(0.1, 0.1);
  const [eye] = fieldThreats();
  expect(eye.echo?.allyId).toBe(wind.id);
  if (!alive) ecs.removeEntity(wind.id);
  battleSystem.moveFighter(hero.id, 571, 428);
  battleSystem.update(3.3, 3.4);
  expect(combatLog.getAll().some(e => e.text.includes('отряд уклонился'))).toBe(true);
  expect(combatLog.getAll().some(e => e.text.includes('Разряд маяка по всему отряду'))).toBe(alive);
});
