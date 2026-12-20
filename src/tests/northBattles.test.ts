import { getCharacterDisplayName } from '../content/texts';
import { fieldOrderLabel } from '../content/fieldOrders';
import { buildHeroActionViewModel } from '../core/heroActionViewModel';
import { forgePrice } from '../core/forging';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BattleSystem, battleSystem } from '../core/battleSystem';
import { combatLog } from '../core/combatLog';
import type { CharIdComponent, FactionComponent, HealthComponent, SkillComponent } from '../core/components';
import { ecs } from '../core/ecs';
import { getLevelEncounterViewModel, levelManager } from '../core/levelManager';
import { NORTH_LEVELS, northEnemies, northNode } from '../core/northBattles';
import { roster } from '../core/roster';
import {
  type CharacterScript,
  createParallelScript,
  getSkillDisplayName,
  scriptEngine,
} from '../core/scriptEngine';
import { fieldThreats, fieldUnit } from '../core/tacticalField';
import { addQuickRule, setQuickTarget } from '../edition/quickRules';

vi.mock('../editionMode', () => ({ is3D: true }));

beforeEach(() => {
  vi.spyOn(Math, 'random').mockReturnValue(0.6);
  vi.spyOn(console, 'log').mockImplementation(() => {});
  roster.reset();
  levelManager.init({
    onBeforeLoad: () => {
      battleSystem.reset();
      combatLog.clear();
    },
    onHeroCreated: () => {},
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  scriptEngine.stop();
  scriptEngine.clearAll();
  battleSystem.reset();
  ecs.reset();
});

const id = (kind: string) =>
  ecs.getEntities().find((e) => ecs.getComponent<CharIdComponent>(e, 'charId')?.charId === kind)!;

describe('Северные походы', () => {
  it('карточки, видимые отряды и названия приёмов соответствуют всем уровням', () => {
    const ids = [
      'chase1',
      'chase2',
      'chase3',
      'gate1',
      'gate2',
      'gate3',
      'crypt',
      'veir',
      'engineer',
      'mage',
    ];
    for (let i = 1; i <= 4; i++) for (let j = 1; j <= 5; j++) ids.push('front' + i + '_' + j);
    ids.push('dragon');
    expect(northNode('s16')).toBeUndefined();
    expect(ids.map((key) => northNode(key)?.levelId)).toEqual(NORTH_LEVELS.map((l) => l.id));
    for (const [i, key] of ids.entries()) {
      const node = northNode(key)!;
      const encounter = getLevelEncounterViewModel(node.levelId);
      expect(encounter.summary).toEqual(node.enemies);
      const level = NORTH_LEVELS[i];
      expect(level.id).toBe(21 + i);
      expect(northEnemies(key)).toEqual(level.enemies.map((enemy) => enemy.charKind));
      expect(level.enemies.some((enemy) => !!enemy.skill?.windup)).toBe(true);
      for (const enemy of level.enemies) {
        expect(encounter.getByDisplayName(enemy.name)?.focusHint).toBeTruthy();
        const spells = [enemy.skill, ...(enemy.bossPhases?.map((p) => p.skill) ?? [])];
        for (const skill of spells) {
          if (!skill) continue;
          expect(getSkillDisplayName(skill.id)).not.toBe(getSkillDisplayName('???'));
          if (skill.windup?.echo) expect(northEnemies(key)).toContain(skill.windup.echo.allyCharId);
        }
      }
    }
  });

  it.each([true, false])('Корнеплёт лечится только за раненых, уклонение — %s', (dodge) => {
    levelManager.loadLevel(35);
    const keeper = id('amber_keeper'),
      hero = id('archer');
    for (const e of ecs.getEntities()) if (e !== hero && e !== keeper) ecs.removeEntity(e.id);
    const hp = ecs.getComponent<HealthComponent>(keeper, 'health')!;
    hp.current -= 480;
    const before = hp.current;
    ecs.getComponent<SkillComponent>(keeper, 'skill')!.currentCd = 0;
    battleSystem.update(0.1, 0.1);
    expect(fieldThreats()[0].name).toBe('Кража жизни');
    if (dodge) battleSystem.moveFighter(hero.id, 600, 392);
    battleSystem.update(3.2, 3.3);
    expect(hp.current - before).toBe(dodge ? 0 : 250);
  });

  it('промах Шлакового великана открывает окно для атаки', () => {
    levelManager.loadLevel(40);
    const giant = id('sulfur_guard'),
      hero = id('archer');
    for (const e of ecs.getEntities()) if (e !== hero && e !== giant) ecs.removeEntity(e.id);
    ecs.getComponent<SkillComponent>(giant, 'skill')!.currentCd = 0;
    battleSystem.update(0.1, 0.1);
    expect(fieldThreats()[0].name).toBe('Обрушение свода');
    battleSystem.update(3.2, 3.3);
    expect(battleSystem.getStatusEffects(giant.id)).toContainEqual({ type: 'stun', duration: 3 });
  });

  it('Аркат меняет приёмы и теряет помощь колокола, когда тот разбит', () => {
    levelManager.loadLevel(51);
    const dragon = id('dragon'),
      bell = id('storm_chime');
    ecs.removeEntity(id('cinder_guard').id);
    const hp = ecs.getComponent<HealthComponent>(dragon, 'health')!;
    const skill = ecs.getComponent<SkillComponent>(dragon, 'skill')!;
    skill.currentCd = 0;
    battleSystem.update(0.1, 0.1);
    expect(fieldThreats()[0].echo?.allyId).toBe(bell.id);
    ecs.removeEntity(bell.id);
    battleSystem.moveFighter(id('archer').id, 580, 400);
    battleSystem.update(3.3, 3.4);
    expect(combatLog.getAll().some((e) => e.text.includes('Удар по всему отряду'))).toBe(false);
    for (const [ratio, ability] of [
      [0.75, 'sap'],
      [0.5, 'glass_prison'],
      [0.2, 'dragon_breath'],
    ] as const) {
      hp.current = hp.max * ratio;
      battleSystem.update(0.1, 5 - ratio);
      expect(skill.id).toBe(ability);
    }
  });
});

const routes: Record<string, string[]> = {
  archer: [
    'archer_shadow_1',
    'archer_shadow_2',
    'archer_volley_1',
    'archer_volley_2',
    'archer_accuracy_1',
    'archer_accuracy_2',
  ],
  healer: ['healer_light_1', 'healer_light_2', 'healer_nature_1'],
  paladin: ['paladin_command_1', 'paladin_guard_1', 'paladin_guard_2', 'paladin_guard_3'],
  zara: ['zara_embers_1', 'zara_embers_2'],
  kaios: ['kaios_rage_1', 'kaios_rage_2', 'kaios_feral_1', 'kaios_feral_2', 'kaios_feral_3'],
  grim: ['grim_grave_1', 'grim_grave_2', 'grim_bond_1', 'grim_bond_2'],
};

function simulate(levelId: number, tactical: boolean, party?: string[]) {
  const skills: Record<string, string[]> = {
    archer: ['mark', 'shrapnel', 'precise_shot', 'volley'],
    healer: ['ally_heal', 'faith_shield'],
    paladin: ['taunt'],
    zara: ['firestorm', 'ember_bolt'],
    kaios: ['blood_cleave', 'frenzy_roar', 'frenzy_strike'],
    grim: ['weakening_hex', 'life_link'],
  };
  levelManager.loadLevel(levelId, party, undefined, undefined, { startBattle: false });
  const first = NORTH_LEVELS.find((l) => l.id === levelId)!.objectives[0].criterion;
  if (first.type !== 'first_enemy_kill') throw new Error('Нет приоритетной цели');
  for (const hero of ecs.getEntities()) {
    if (ecs.getComponent<FactionComponent>(hero, 'faction')?.side !== 'player') continue;
    const kind = ecs.getComponent<CharIdComponent>(hero, 'charId')!.charId;
    let script: CharacterScript = createParallelScript([], []);
    if (tactical) {
      script = setQuickTarget(script, { type: 'target_priority', value: 'lowest_hp' });
      script = setQuickTarget(script, { type: 'enemy_name', value: first.enemyName });
      script = addQuickRule(script, 'interrupt');
      script = addQuickRule(script, 'evade');
      if (kind === 'kaios') script = addQuickRule(script, 'flank');
      if (kind === 'paladin') script = addQuickRule(script, 'guard');
    }
    for (const action of [...skills[kind], 'attack']) script = addQuickRule(script, action);
    scriptEngine.setEntityRules(hero.id, script);
  }
  scriptEngine.start();
  const simulation = new BattleSystem(true);
  simulation.beginBattle();
  return simulation.simulateToEnd().outcome;
}
function equip(level: number) {
  for (const [kind, path] of Object.entries(routes)) {
    roster.unlock(kind);
    while (roster.getState(kind)!.level < level) {
      roster.addXp(kind, roster.xpThreshold(roster.getState(kind)!.level));
      roster.levelUp(kind);
    }
    for (const node of path) roster.unlockSkillNode(kind, node);
  }
}
it('отряд 8 уровня проходит север с тактикой, но без неё уступает каждому боссу', () => {
  equip(8);
  for (const level of NORTH_LEVELS) {
    const party =
      level.id >= 24 && level.id <= 26
        ? ['paladin', 'zara', 'kaios']
        : level.id > 26 && level.id < 29
          ? ['archer', 'healer', 'grim']
          : undefined;
    if (level.enemies.some((e) => e.aiCard?.rank === 'boss'))
      expect(simulate(level.id, false, party), String(level.id)).toBe('defeat');
    expect(simulate(level.id, true, party), String(level.id)).toBe('victory');
  }
});

it('четыре миньона могут разделиться на два отряда и пройти осаду', () => {
  equip(8);
  for (const id of [24, 25, 26])
    expect(simulate(id, true, ['archer', 'paladin']), String(id)).toBe('victory');
  for (const id of [27, 28]) expect(simulate(id, true, ['healer', 'zara']), String(id)).toBe('victory');
});

it('собранные миньоны сохраняют имена, боевые приёмы и свойства материалов в отряде', () => {
  roster.addEssence(forgePrice * 3);
  const knight = roster.assemble({ heart: 'titanium', body: 'plate', seal: 'ice' })!;
  const blade = roster.assemble({ heart: 'tungsten', body: 'silk', seal: 'pearl' })!;
  const healer = roster.assemble({ heart: 'jade', body: 'ore', seal: 'amber' })!;
  levelManager.loadLevel(21);
  const actions = buildHeroActionViewModel(blade.id).actions;
  expect(actions.map((a) => [a.id, a.cooldown])).toEqual([
    ['basic_attack', 0.68],
    ['frenzy_strike', 3.5],
    ['firestorm', 8.5],
  ]);
  expect(getCharacterDisplayName(knight.id)).toBe(knight.name);
  expect(fieldOrderLabel('guard', healer.id)).toContain(healer.name);
  expect(fieldUnit(id(knight.id).id)?.guard).toBe(true);
  expect(battleSystem.getStatusEffects(id(knight.id).id)).toContainEqual(
    expect.objectContaining({ type: 'shield', power: 160 }),
  );
  expect(battleSystem.getStatusEffects(id(healer.id).id)).toContainEqual(
    expect.objectContaining({ type: 'regeneration', power: 12 }),
  );
  const assassin = id(blade.id);
  const health = ecs.getComponent<HealthComponent>(assassin, 'health')!;
  health.current = 135;
  expect(battleSystem.activateEntitySkill(assassin.id)).toBe(true);
  expect(health.current).toBeGreaterThan(135);
  expect(ecs.getComponent<SkillComponent>(assassin, 'skill')!.currentCd).toBe(3.5);
  expect(battleSystem.activateSkill(assassin.id, 0)).toBe(false);
});
