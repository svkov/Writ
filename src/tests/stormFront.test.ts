import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BattleSystem, battleSystem } from '../core/battleSystem';
import type { CharIdComponent, FactionComponent, SkillComponent } from '../core/components';
import { ecs } from '../core/ecs';
import { getLevelEnemySummary, levelManager } from '../core/levelManager';
import type { RewardSummaryViewModel } from '../core/postBattleRewards';
import { roster } from '../core/roster';
import { getSkillDisplayName, scriptEngine, type CharacterScript } from '../core/scriptEngine';
import { STORM_FRONT } from '../core/stormFront';
import { WorldMapManager, worldMap } from '../core/worldMap';
import { WORLD_NODES, chapterOf, isMainPathNode, type WorldNode } from '../core/worldMapCatalog';
import { addQuickRule, editQuickCondition, setQuickTarget } from '../edition/quickRules';

vi.mock('../editionMode', () => ({ is3D: true }));

const fourth = WORLD_NODES.filter(node => chapterOf(node) === 4);
let summary: RewardSummaryViewModel;

beforeEach(() => {
  battleSystem.reset();
  ecs.reset();
  roster.reset();
  worldMap.reset(true);
  vi.spyOn(Math, 'random').mockReturnValue(0.6);
  vi.spyOn(console, 'log').mockImplementation(() => {});
  levelManager.init({
    onBeforeLoad: () => {},
    onHeroCreated: () => {},
    onShowPostBattle: async ({ viewModel }) => {
      summary = viewModel;
      return { lootChoice: null };
    },
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  scriptEngine.stop();
  scriptEngine.clearAll();
  battleSystem.reset();
});

async function claimBaseRewards(node: WorldNode) {
  levelManager.loadLevel(node.levelId, undefined, node.name, node.id, { startBattle: false });
  await battleSystem.onVictory?.();
}

async function prepareParty(withGrim: boolean) {
  // Claim only base story rewards, no extra runs or equipment.
  for (const node of WORLD_NODES.filter(n => isMainPathNode(n) && chapterOf(n) < 4)) {
    await claimBaseRewards(node);
    if (node.levelId === 6) expect(roster.recruit('zara')).toBe(true);
    if (node.levelId === 8) expect(roster.recruit('kaios')).toBe(true);
    if (withGrim && node.levelId === 10) expect(roster.recruit('grim')).toBe(true);
  }
  const paths: Record<string, string[]> = {
    archer: ['archer_shadow_1', 'archer_shadow_2', 'archer_volley_1', 'archer_volley_2', 'archer_accuracy_1', 'archer_accuracy_2'],
    healer: ['healer_light_1', 'healer_light_2', 'healer_nature_1'],
    paladin: ['paladin_command_1', 'paladin_guard_1', 'paladin_guard_2', 'paladin_guard_3'],
    zara: ['zara_embers_1', 'zara_embers_2'],
    kaios: ['kaios_rage_1', 'kaios_rage_2', 'kaios_feral_1', 'kaios_feral_2', 'kaios_feral_3'],
    grim: ['grim_grave_1', 'grim_grave_2', 'grim_bond_1', 'grim_bond_2'],
  };
  for (const hero of roster.getUnlocked()) {
    for (const id of paths[hero.id].slice(0, hero.skillPoints)) {
      expect(roster.unlockSkillNode(hero.id, id), id).toBe(true);
    }
  }
}

function run(level: number, orders: 'basic' | 'routine' | 'reserve' | 'wind' | 'all') {
  const skills: Record<string, string[]> = {
    archer: ['mark', 'shrapnel', 'precise_shot', 'volley'],
    healer: ['ally_heal', 'faith_shield'],
    paladin: ['taunt'],
    zara: ['firestorm', 'ember_bolt'],
    kaios: ['blood_cleave', 'frenzy_roar', 'frenzy_strike'],
    grim: ['weakening_hex', 'life_link'],
  };
  const def = STORM_FRONT.find(d => d.id === level)!;
  const priority = def.objectives[0].criterion;
  if (priority.type !== 'first_enemy_kill') throw new Error('Нет приоритетной цели');
  levelManager.loadLevel(level, undefined, undefined, undefined, { startBattle: false });
  for (const hero of ecs.getEntities()) {
    if (ecs.getComponent<FactionComponent>(hero, 'faction')?.side !== 'player') continue;
    const id = ecs.getComponent<CharIdComponent>(hero, 'charId')!.charId;
    let script: CharacterScript = { version: 3, rules: [], targetPriorities: [] };
    script = setQuickTarget(script, { type: 'target_priority', value: 'lowest_hp' });
    script = setQuickTarget(script, {
      type: 'enemy_name', value: orders === 'wind' ? 'Ветролов' : priority.enemyName,
    });
    if (orders !== 'basic') {
      if (id === 'archer' || orders === 'all') {
        script = addQuickRule(script, 'interrupt');
        if (orders === 'reserve') {
          script = editQuickCondition(script, script.rules[0].id, 0,
            { subject: 'current_enemy', predicate: 'winding_up', param: null });
        }
      }
      script = addQuickRule(script, 'evade');
      if (id === 'kaios') script = addQuickRule(script, 'flank');
      if (orders === 'all') {
        if (id === 'paladin') script = addQuickRule(script, 'guard');
        if (id !== 'paladin' && id !== 'kaios') script = addQuickRule(script, 'distance');
        script = addQuickRule(script, 'retreat');
      }
    }
    for (const action of [...skills[id], 'attack']) script = addQuickRule(script, action);
    scriptEngine.setEntityRules(hero.id, script);
  }
  scriptEngine.start();
  const simulation = new BattleSystem(true);
  simulation.beginBattle();
  return simulation.simulateToEnd().outcome;
}

describe('Награды на свободных маршрутах Ардена', () => {
  it('тренировка не освобождает Эйтана до победы в логове', async () => {
    await claimBaseRewards(worldMap.getNodeById('farm1')!);
    expect(roster.getState('paladin')?.unlocked).toBe(false);
    expect(worldMap.getState('farm1')).toBe('available');
    await claimBaseRewards(worldMap.getNodeById('s3')!);
    expect(roster.getState('paladin')?.unlocked).toBe(true);
    expect(worldMap.getState('s3')).toBe('completed');
  });

  it('победа в тайнике ведёт к купцу и не выдаёт награду за сдачу заранее', async () => {
    await claimBaseRewards(worldMap.getNodeById('side1')!);
    expect(worldMap.getState('side1')).toBe('completed');
    expect(summary.nextStep.label).toContain('Тихону');
    expect(roster.hasDeliveredOil()).toBe(false);
  });
});

describe('Грозовой рубеж в 3D', () => {
  it('открывает главу в старом профиле, в том числе с неполной историей', () => {
    const old = new WorldMapManager({
      getItem: () => JSON.stringify({ nodes: { s12: 'completed' } }),
      setItem: () => {},
      removeItem: () => {},
    });
    expect(old.currentChapter).toBe(4);
    expect(old.isLastNode('s12')).toBe(false);
    expect(old.isLastNode('s16')).toBe(true);
    expect(fourth.map(node => node.levelId)).toEqual([15, 16, 17, 18]);
    for (const node of fourth) {
      expect(worldMap.getState(node.id)).toBe('locked');
      expect(old.getSuggestedMainPathNode()?.id).toBe(node.id);
      old.markCompleted(node.id);
    }
  });

  it('передаёт в бой замах, радиус и направление смещения каждого приёма', () => {
    for (const node of fourth) {
      expect(getLevelEnemySummary(node.levelId)).toBe(node.enemies);
      levelManager.loadLevel(node.levelId, ['archer'], node.name, node.id);
      const attacks = ecs.getEntities().flatMap(entity => {
        const skill = ecs.getComponent<SkillComponent>(entity, 'skill');
        return skill?.windup ? [{ id: skill.id, ...skill.windup }] : [];
      });
      expect(attacks).toHaveLength([1, 1, 2, 3][node.levelId - 15]);
      for (const attack of attacks) {
        expect(getSkillDisplayName(attack.id)).not.toContain('storm_');
        expect(attack.seconds).toBeGreaterThanOrEqual(3);
        expect(attack.radius).toBeGreaterThan(100);
        if (attack.id === 'storm_pull') expect(attack.displacement).toBeLessThan(0);
        if (attack.id === 'storm_gust') expect(attack.displacement).toBeGreaterThan(0);
      }
    }
  });

  it.each([true, false])('отряд проходит главу по приказам без повторных боёв, с Гримом — %s', async withGrim => {
    await prepareParty(withGrim);
    expect(summary.nextStep.label).toContain('Громовой брод');
    for (const node of fourth) {
      expect(worldMap.getSuggestedMainPathNode()?.id).toBe(node.id);
      if (node.type === 'boss') {
        expect(run(node.levelId, 'basic')).toBe('defeat');
        expect(run(node.levelId, 'routine')).toBe('defeat');
        expect(run(node.levelId, 'all')).toBe('defeat');
        expect(run(node.levelId, 'reserve')).toBe('victory');
        expect(run(node.levelId, 'wind')).toBe('victory');
      } else {
        expect(run(node.levelId, 'routine'), node.name).toBe('victory');
      }
      await claimBaseRewards(node);
    }
    expect(summary.primaryLabel).toBe('В путь');
    expect(summary.nextStep.label).toBe('Гавань взята');
    expect(worldMap.getSuggestedMainPathNode()).toBeNull();
  });
});
