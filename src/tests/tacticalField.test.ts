import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { BattleSystem } from '../core/battleSystem';
import { combatLog } from '../core/combatLog';
import type { SkillComponent, HealthComponent } from '../core/components';
import { ecs, type Entity } from '../core/ecs';
import { createParallelScript, scriptEngine } from '../core/scriptEngine';
import { backstab, fieldUnit, fieldThreats, inDanger, isGuarded } from '../core/tacticalField';
import { addQuickRule } from '../edition/quickRules';

const battle = new BattleSystem(true);
function spawn(id: string, x: number, enemy = false) {
  const unit = ecs.createEntity();
  ecs.addComponent(unit, 'charId', { charId: id });
  ecs.addComponent(unit, 'name', { name: id });
  ecs.addComponent(unit, 'faction', { side: enemy ? 'enemy' : 'player' });
  ecs.addComponent(unit, 'transform', { x: x - 50, y: 170, width: 100, height: 100, color: 0 });
  ecs.addComponent(unit, 'health', { current: 500, max: 500 });
  ecs.addComponent(unit, 'characterClass', {
    attackType: ['paladin', 'kaios'].includes(id) ? 'melee' : 'ranged',
  });
  ecs.addComponent(unit, 'stats', { def: 0, atk: 100, attackCooldown: 1.6 });
  ecs.addComponent(unit, 'cooldown', { current: enemy ? 100 : 0, max: 1.6 });
  ecs.addComponent(unit, 'target', { targetId: null });
  return unit;
}
function hp(unit: Entity) {
  return ecs.getComponent<HealthComponent>(unit, 'health')!;
}
function caster(target: Entity, displacement = 0, seconds = 1) {
  const foe = spawn('warlock', 500, true);
  ecs.addComponent(foe, 'target', { targetId: target.id });
  ecs.addComponent(target, 'target', { targetId: foe.id });
  ecs.addComponent<SkillComponent>(foe, 'skill', {
    id: 'storm_bolt',
    type: 'attack',
    targetType: 'enemy',
    value: 100,
    cooldown: 12,
    currentCd: 0,
    windup: { radius: 115, seconds, displacement },
  });
  return foe;
}

beforeEach(() => {
  ecs.reset();
  battle.reset();
  combatLog.clear();
  scriptEngine.stop();
  vi.spyOn(Math, 'random').mockReturnValue(0.9);
});
afterEach(() => {
  vi.restoreAllMocks();
  scriptEngine.stop();
});

it('фиксирует место при замахе, на паузе не тикает, попадает в того, кто вошёл в круг', () => {
  const hero = spawn('archer', 210);
  const partner = spawn('healer', 370);
  caster(hero);
  battle.beginBattle();
  battle.update(0.1, 100);
  const [threat] = fieldThreats();
  expect(threat.x).toBe(210);
  expect(inDanger(hero.id)).toBe(true);
  expect(inDanger(partner.id)).toBe(false);
  expect(battle.moveFighter(hero.id, 100, 435)).toBe(true);
  battle.update(0, 500);
  expect(fieldUnit(hero.id)?.x).toBe(210);
  expect(threat.remaining).toBe(1);
  battle.update(0.4, 501);
  battle.moveFighter(partner.id, 210, 266);
  battle.update(0.6, 502);
  expect(threat.remaining).toBe(0);
  expect(hp(hero).current).toBe(500);
  expect(hp(partner).current).toBe(400);
  expect(fieldThreats()).toHaveLength(0);
});

it('срывает только выбранный удар и расходует общую перезарядку один раз', () => {
  const hero = spawn('archer', 200);
  const slow = caster(hero, 0, 1.8);
  const fast = caster(hero);
  battle.beginBattle();
  battle.update(0.1, 1);
  expect(fieldThreats().map((t) => t.casterId)).toEqual([fast.id, slow.id]);
  expect(battle.interruptCast('missing')).toBe(false);
  expect(battle.interruptCast(slow.id)).toBe(true);
  expect(battle.interruptCast(fast.id)).toBe(false);
  expect(battle.getBattleResultFlags().manualInputUsed).toBe(true);
  battle.update(2, 3);
  expect(hp(hero).current).toBe(400);
  expect(battle.interruptCooldown).toBeCloseTo(7);
  battle.update(7, 10);
  expect(battle.interruptCooldown).toBe(0);
  battle.reset();
  expect(fieldUnit(hero.id)).toBeUndefined();
});

it('смерть и оглушение прерывают замах без расхода приказа отряда', () => {
  const hero = spawn('archer', 200);
  const first = caster(hero);
  const second = caster(hero);
  battle.beginBattle();
  battle.update(0.1, 1);
  hp(second).current = 1;
  battle.triggerBasicAttack(hero.id);
  ecs.addComponent(first, 'statusEffects', { effects: [{ type: 'stun', duration: 0.6 }] });
  battle.update(1.05, 2);
  expect(hp(hero).current).toBe(500);
  expect(fieldThreats()).toHaveLength(0);
  expect(battle.interruptCooldown).toBe(0);
});

it.each([160, -160])('смещение %i двигает героя после удара и не выводит за поле', (shift) => {
  const hero = spawn('archer', 210);
  const foe = caster(hero, shift);
  battle.beginBattle();
  expect(battle.moveFighter(foe.id, 150, 300)).toBe(false);
  battle.update(1.4, 2);
  expect(hp(hero).current).toBe(400);
  const { x } = fieldUnit(hero.id)!;
  expect(x).toBeCloseTo(Math.max(68, 210 - shift));
});

it('считает защиту и удар со спины по точкам на поле только в новой главе', () => {
  const paladin = spawn('paladin', 270);
  const ally = spawn('archer', 175);
  const axe = spawn('kaios', 595);
  const enemy = caster(ally);
  ecs.addComponent(axe, 'target', { targetId: enemy.id });
  battle.beginBattle();
  expect(isGuarded(paladin.id)).toBe(false);
  expect(isGuarded(ally.id)).toBe(true);
  expect(backstab(axe.id, enemy.id)).toBe(true);
  battle.triggerBasicAttack(axe.id);
  expect(hp(enemy).current).toBe(370);
  battle.update(1.1, 2);
  expect(hp(ally).current).toBe(435);
  expect(hp(paladin).current).toBe(400);
  expect(
    battle
      .getDamageCalculationTraces()
      .flatMap((t) => t.modifiers)
      .map((m) => m.reason),
  ).toEqual(['backstab', 'guard_aura']);
  battle.reset();
  ecs.removeComponent(enemy, 'skill');
  battle.beginBattle();
  expect(isGuarded(ally.id)).toBe(false);
  expect(backstab(axe.id, enemy.id)).toBe(false);
  expect(battle.moveFighter(axe.id, 330, 200)).toBe(false);
});

it.each(['evade', 'interrupt'])(
  'один приказ %s работает с ускорением и в расчёте пропущенного боя',
  (order) => {
    function run(skip: boolean) {
      ecs.reset();
      battle.reset();
      const hero = spawn('archer', 200);
      const enemy = caster(hero);
      battle.beginBattle();
      scriptEngine.setEntityRules(hero.id, addQuickRule(createParallelScript([], []), order));
      scriptEngine.start();
      if (skip) expect(battle.simulateToEnd().outcome).toBe('victory');
      else for (let i = 0; i < 10; i++) battle.update(0.8, i);
      expect(hp(hero).current).toBe(500);
      expect(hp(enemy).current).toBe(0);
      expect(battle.getBattleResultFlags().wonWithoutInput).toBe(true);
      return fieldUnit(hero.id)?.x;
    }
    expect(run(true)).toBeCloseTo(run(false)!);
  },
);

it('начинает замах в один тик при разных размерах кадра', () => {
  for (const frames of [7, 14, 42]) {
    ecs.reset();
    battle.reset();
    const enemy = caster(spawn('archer', 210));
    ecs.getComponent<SkillComponent>(enemy, 'skill')!.currentCd = 0.7;
    for (let i = 0; i < frames; i++) {
      if (i === 0) battle.beginBattle();
      battle.update(0.7 / frames, i);
    }
    expect(fieldThreats()[0]?.remaining).toBe(1);
  }
});

it('не возвращает бойца под второй замах после прерывания первого', () => {
  const hero = spawn('paladin', 440);
  const first = caster(hero);
  const second = caster(hero, 0, 3);
  battle.beginBattle();
  battle.update(0.1, 0.1);
  battle.moveFighter(hero.id, 180, 266);
  battle.update(0.5, 0.6);
  expect(inDanger(hero.id)).toBe(false);
  expect(battle.interruptCast(first.id)).toBe(true);
  const field = fieldUnit(hero.id)!.field;
  expect(field.hold(hero.id, second.id)).toBe(true);
  battle.update(2.5, 3.1);
  expect(field.hold(hero.id, second.id)).toBe(false);
});

it('при прикрытии пропускает сближение, сохраняет провокацию и остаётся рядом при контрударе', () => {
  const hero = spawn('paladin', 160);
  spawn('archer', 90);
  const foe = caster(hero);
  ecs.addComponent<SkillComponent>(hero, 'skill', {
    id: 'taunt',
    type: 'taunt',
    targetType: 'all_enemies',
    value: 0,
    cooldown: 6,
    currentCd: 0,
  });
  ecs.getComponent<SkillComponent>(foe, 'skill')!.currentCd = 30;
  ecs.addComponent(foe, 'cooldown', { current: 0, max: 2 });
  battle.beginBattle();
  const field = fieldUnit(hero.id)!.field;
  expect(field.maneuver(hero.id, 'guard', 'archer')).toBe(true);
  const attack = addQuickRule(createParallelScript([], []), 'attack');
  scriptEngine.setEntityRules(hero.id, attack);
  scriptEngine.start();
  expect(scriptEngine.evaluateScript(hero.id)).toBeNull();
  vi.mocked(Math.random).mockReturnValue(0);
  battle.update(0.5, 0.5);
  expect(hp(hero).current).toBeLessThan(500);
  expect(fieldUnit(hero.id)!.x).toBe(160);
  scriptEngine.setEntityRules(hero.id, addQuickRule(attack, 'taunt'));
  battle.update(0.1, 0.6);
  expect(ecs.getComponent<SkillComponent>(hero, 'skill')!.currentCd).toBe(6);
});
