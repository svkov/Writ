import { beforeEach, expect, it, vi } from 'vitest';
import { BattleSystem, battleSystem as battle } from '../core/battleSystem';
import type { ActiveSkillsComponent, SkillComponent } from '../core/components';
import { castSeconds } from '../core/actionTiming';
import { ecs } from '../core/ecs';
import { combatLog } from '../core/combatLog';

beforeEach(() => {
  ecs.reset();
  battle.reset();
  combatLog.clear();
});

function unit(side: 'player' | 'enemy', x: number, current = 100) {
  const entity = ecs.createEntity();
  ecs.addComponent(entity, 'faction', { side });
  ecs.addComponent(entity, 'health', { current, max: 100 });
  ecs.addComponent(entity, 'stats', { atk: 20, def: 0, attackCooldown: 1 });
  ecs.addComponent(entity, 'cooldown', { current: 0, max: 1 });
  ecs.addComponent(entity, 'transform', { x, y: 120, width: 100, height: 100, color: 0 });
  return entity;
}

function archer(targetId: string) {
  const hero = unit('player', 10);
  ecs.addComponent(hero, 'target', { targetId });
  ecs.addComponent<ActiveSkillsComponent>(hero, 'activeSkills', {
    skills: ['precise_shot', 'volley', 'mark'].map((id) => ({
      id,
      name: id,
      icon: '',
      cooldown: 8,
      currentCd: 0,
    })),
  });
  return hero.id;
}

it.each(['attack', 'precise_shot'])('%s follows the guard who actually received the hit', (action) => {
  const enemy = unit('enemy', 350);
  const guard = unit('enemy', 500);
  ecs.addComponent(enemy, 'coverGuard', { guardedById: guard.id });
  const hero = archer(enemy.id);
  const basic = action === 'attack';
  expect(basic ? battle.triggerBasicAttack(hero) : battle.activateSkill(hero, 0)).toBe(true);
  expect(battle.pendingEvents).toEqual([
    { targetId: guard.id, x: 550, y: 120, faction: 'enemy', type: 'damage', amount: basic ? 20 : 50 },
  ]);
  expect(battle.pendingAnimations).toMatchObject([
    {
      entityId: hero,
      state: basic ? 'attack' : 'spell',
      targetId: guard.id,
      impacts: [{ targetId: guard.id }],
    },
  ]);
  expect(battle.pendingAnimations[0].impacts![0]).toBe(battle.pendingEvents[0]);
});

it('volley keeps blocked shots in the flight list and two distinct impacts on the same guard', () => {
  const blocked = unit('enemy', 250);
  const enemy = unit('enemy', 350);
  const guard = unit('enemy', 500);
  ecs.addComponent(blocked, 'statusEffects', { effects: [{ type: 'shield', duration: 10, power: 50 }] });
  ecs.addComponent(enemy, 'coverGuard', { guardedById: guard.id });
  ecs.addComponent(guard, 'name', { name: 'Страж' });
  const hero = archer(blocked.id);
  ecs.addComponent(ecs.getEntity(hero)!, 'name', { name: 'Лира' });
  expect(battle.activateSkill(hero, 1)).toBe(true);
  expect(combatLog.getRecent(1)[0].text).toBe('Лира: Залп → Страж −32');
  expect(battle.pendingShieldImpacts).toEqual([blocked.id]);
  expect(battle.pendingAnimations).toHaveLength(1);
  const [volley] = battle.pendingAnimations;
  expect(volley.targetIds).toEqual([blocked.id, guard.id, guard.id]);
  expect(volley.impacts?.map((hit) => hit.targetId)).toEqual([guard.id, guard.id]);
  expect(battle.pendingEvents).toHaveLength(2);
  expect(battle.pendingEvents[0]).not.toBe(battle.pendingEvents[1]);
  battle.pendingEvents.forEach((event, index) => {
    expect(event).toMatchObject({ x: 550, amount: 16, type: 'damage' });
    expect(volley.impacts![index]).toBe(event);
  });
});

it('healing follows the most injured ally instead of the selected enemy', () => {
  const healer = unit('player', 50);
  ecs.addComponent(healer, 'target', { targetId: unit('enemy', 400).id });
  ecs.addComponent<SkillComponent>(healer, 'skill', {
    id: 'ally_heal',
    type: 'heal',
    value: 0.2,
    cooldown: 4,
    currentCd: 0,
    targetType: 'lowest_hp_ally',
  });
  unit('player', 100, 70);
  const ally = unit('player', 200, 30);
  expect(battle.activateEntitySkill(healer.id)).toBe(true);
  expect(battle.pendingEvents).toEqual([
    { targetId: ally.id, x: 250, y: 120, faction: 'player', type: 'heal', amount: 20 },
  ]);
  expect(battle.pendingAnimations).toMatchObject([
    { entityId: healer.id, state: 'spell', targetId: ally.id, impacts: [{ targetId: ally.id }] },
  ]);
  expect(battle.pendingAnimations[0].impacts![0]).toBe(battle.pendingEvents[0]);
});

it('keeps the paladin counterattack separate from the incoming blow', () => {
  const hero = unit('player', 70);
  const enemy = unit('enemy', 450);
  ecs.addComponent(hero, 'charId', { charId: 'paladin' });
  ecs.addComponent(enemy, 'name', { name: 'Вестник' });
  ecs.addComponent(enemy, 'target', { targetId: hero.id });
  const roll = vi.spyOn(Math, 'random').mockReturnValue(0);
  try {
    battle.triggerBasicAttack(enemy.id);
  } finally {
    roll.mockRestore();
  }
  expect(combatLog.getRecent(1)[0].text).toBe('Эйтан: Контрудар → Вестник: 20 урона');
  expect(battle.pendingAnimations).toMatchObject([
    { entityId: enemy.id, state: 'attack', impacts: [{ targetId: hero.id }] },
    { entityId: hero.id, state: 'attack', impacts: [{ targetId: enemy.id }] },
  ]);
});

it('a mark and a fully absorbed attack animate without inventing damage', () => {
  const target = unit('enemy', 500);
  ecs.addComponent(target, 'statusEffects', { effects: [{ type: 'shield', duration: 10, power: 100 }] });
  const hero = archer(target.id);
  ecs.addComponent(ecs.getEntity(hero)!, 'name', { name: 'Лира' });
  ecs.addComponent(target, 'name', { name: 'Вестник' });
  expect(battle.activateSkill(hero, 2)).toBe(true);
  expect(battle.triggerBasicAttack(hero)).toBe(true);
  expect(battle.pendingAnimations).toMatchObject([
    { state: 'spell' },
    { state: 'attack', targetId: target.id },
  ]);
  expect(battle.pendingAnimations.flatMap((motion) => motion.impacts ?? [])).toEqual([]);
  expect(battle.pendingEvents).toEqual([]);
  expect(battle.pendingShieldImpacts).toEqual([target.id]);
  expect(combatLog.getRecent(1)).toMatchObject([
    { type: 'attack', text: 'Лира → Вестник · щит поглотил 23 урона' },
  ]);
});

it('3D rejects simultaneous casts without spending another cooldown, independently for each hero', () => {
  const b = new BattleSystem(true);
  b.reset();
  const foe = unit('enemy', 350);
  const hero = archer(foe.id);
  const ally = archer(foe.id);
  expect(b.activateSkill(hero, 2)).toBe(true);
  expect(b.activateSkill(hero, 1)).toBe(false);
  expect(b.triggerBasicAttack(hero)).toBe(false);
  expect(b.activateSkill(ally, 2)).toBe(true);
  expect(
    ecs.getComponent<ActiveSkillsComponent>(ecs.getEntity(hero)!, 'activeSkills')!.skills[1].currentCd,
  ).toBe(0);
  b.update(0, 0);
  expect(b.actionRemaining(hero)).toBe(1);
  b.update(castSeconds - 0.01, 0);
  expect(b.activateSkill(hero, 1, 'script')).toBe(false);
  b.update(0.01, 0);
  expect(b.activateSkill(hero, 1, 'script')).toBe(true);
  b.reset();
  expect(b.actionRemaining(hero)).toBe(0);
});

it('3D blocks a melee skill until the attacker recovers and holds the result for the final hit', () => {
  const b = new BattleSystem(true);
  b.reset();
  const foe = unit('enemy', 350, 40);
  const hero = unit('player', 90);
  ecs.addComponent(hero, 'characterClass', { attackType: 'melee', characterClass: 'warrior' });
  ecs.addComponent(hero, 'target', { targetId: foe.id });
  ecs.addComponent<SkillComponent>(hero, 'skill', {
    id: 'hit',
    type: 'attack',
    value: 40,
    cooldown: 4,
    currentCd: 0,
    targetType: 'enemy',
  });
  const won = vi.fn();
  b.onVictory = won;
  b.triggerBasicAttack(hero.id);
  expect(b.pendingAnimations[0].closeIn).toBe(true);
  b.update(0.75, 0);
  expect(b.activateEntitySkill(hero.id)).toBe(false);
  b.update(0.25, 0);
  expect(b.activateEntitySkill(hero.id)).toBe(true);
  expect(won).not.toHaveBeenCalled();
  b.update(1.1, 0);
  b.update(1.1, 0);
  expect(won).toHaveBeenCalledTimes(1);
});
