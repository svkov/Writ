import { beforeEach, expect, it } from 'vitest';
import { ecs } from '../core/ecs';
import { createParallelScript, getRuleLabel, scriptEngine, type CharacterScript } from '../core/scriptEngine';
import { ScriptLibrary } from '../core/scriptLibrary';
import { TacticalField, fieldUnit } from '../core/tacticalField';
import { chooseCondition, quickPredicates } from '../edition/quickConditions';
import {
  addQuickRule,
  editQuickCondition,
  editQuickRule,
  setQuickAction,
  setQuickCondition,
} from '../edition/quickRules';

const empty = createParallelScript([], []);
const attack = addQuickRule(empty, 'attack');

function actor(id: string, x: number, enemy = false) {
  const entity = ecs.createEntity();
  ecs.addComponent(entity, 'name', { name: id });
  ecs.addComponent(entity, 'charId', { charId: id });
  ecs.addComponent(entity, 'faction', { side: enemy ? 'enemy' : 'player' });
  ecs.addComponent(entity, 'health', { current: 100, max: 100 });
  ecs.addComponent(entity, 'cooldown', { current: 0, max: 1 });
  ecs.addComponent(entity, 'target', { targetId: null });
  ecs.addComponent(entity, 'transform', { x, y: 170, width: 80, height: 80 });
  ecs.addComponent(entity, 'characterClass', {
    attackType: ['paladin', 'kaios'].includes(id) ? 'melee' : 'ranged',
  });
  return entity;
}

function windup(casterId: string, heroId: string, remaining = 1) {
  const { x, z } = fieldUnit(heroId)!;
  fieldUnit(casterId)!.threat = {
    casterId,
    name: 'Шквал',
    x,
    z,
    radius: 100,
    duration: 2,
    remaining,
    displacement: 0,
  };
}

function decide(id: string, rules: CharacterScript) {
  scriptEngine.setEntityRules(id, rules);
  return scriptEngine.evaluateScript(id);
}

beforeEach(() => {
  ecs.reset();
  scriptEngine.clearAll();
  scriptEngine.start();
});

it('показывает условия поля только в тактическом редакторе и связывает их с готовыми приказами', () => {
  for (const [key, subject, predicate] of [
    ['evade', 'self', 'in_danger'],
    ['interrupt', 'any_enemy', 'winding_up'],
    ['distance', 'self', 'enemy_near'],
    ['guard', 'ally', 'exists'],
  ] as const) {
    const script = addQuickRule(attack, key);
    expect(script.rules[0].action).toMatchObject({
      type: 'maneuver',
      param: { type: 'maneuver', value: key },
    });
    const value = chooseCondition('archer', attack.rules[0].condition, subject, predicate, undefined, true);
    expect(value).toEqual({ subject, predicate, param: null });
    expect(script.rules[0].condition).toEqual(value);
    expect(quickPredicates(subject, false).some((item) => item.value === predicate)).toBe(false);
    expect(addQuickRule(script, key)).toBe(script);
  }
});

it.each([1, 2, 3] as const)('пропускает неуместные манёвры без потери атаки, формат %i', (version) => {
  const player = actor('archer', 100);
  const foe = actor('caster', 205, true);
  ecs.addComponent(player, 'target', { targetId: foe.id });
  const rules = addQuickRule(addQuickRule(addQuickRule(attack, 'interrupt'), 'evade'), 'distance').rules;
  const script: CharacterScript =
    version === 1 ? { version, rules } : { version, rules, targetPriorities: [] };
  expect(decide(player.id, script)?.type).toBe('attack');
  const field = new TacticalField();
  field.spawn(player);
  field.spawn(foe);
  expect(decide(player.id, script)?.param?.value).toBe('distance');
  windup(foe.id, player.id);
  expect(decide(player.id, script)?.param?.value).toBe('interrupt');
  field.interruptCooldown = 3;
  expect(decide(player.id, script)?.param?.value).toBe('evade');
  fieldUnit(player.id)!.retry = { evade: 0.3, distance: 0.2 };
  expect(decide(player.id, script)?.type).toBe('attack');
});

it('реагирует на самый близкий по времени удар и различает любого врага и текущую цель', () => {
  const player = actor('archer', 100);
  const foe = actor('guard', 320, true);
  const caster = actor('caster', 480, true);
  const field = new TacticalField();
  [player, foe, caster].forEach((e) => field.spawn(e));
  ecs.addComponent(player, 'target', { targetId: foe.id });
  windup(caster.id, player.id);
  const condition = { subject: 'any_enemy', predicate: 'winding_up', param: null } as const;
  const shot = editQuickCondition(attack, attack.rules[0].id, 0, condition);
  expect(decide(player.id, shot)?.targetId).toBe(caster.id);
  expect(scriptEngine.checkCondition(player.id, { ...condition, subject: 'current_enemy' })).toBe(false);
  windup(foe.id, player.id, 2);
  expect(decide(player.id, shot)?.targetId).toBe(caster.id);
  const reacting = addQuickRule(addQuickRule(shot, 'evade'), 'interrupt');
  expect(decide(player.id, reacting)?.param?.value).toBe('evade');
  const reordered = editQuickRule(reacting, reacting.rules[1].id, 0);
  expect(decide(player.id, reordered)?.param?.value).toBe('interrupt');
});

it.each([1, 2, 3] as const)('при двух замахах срывает выбранный или самый ранний, формат %i', (version) => {
  const player = actor('archer', 100);
  const target = actor('guard', 320, true);
  const other = actor('caster', 480, true);
  const field = new TacticalField();
  [player, target, other].forEach((e) => field.spawn(e));
  ecs.addComponent(player, 'target', { targetId: target.id });
  windup(other.id, player.id, 0.4);
  const { rules } = addQuickRule(attack, 'interrupt');
  const script: CharacterScript =
    version === 1 ? { version, rules } : { version, rules, targetPriorities: [] };
  const specific = editQuickCondition(script, rules[0].id, 0, {
    subject: 'current_enemy',
    predicate: 'winding_up',
    param: null,
  });
  expect(decide(player.id, script)?.targetId).toBe(other.id);
  expect(decide(player.id, specific)?.type).toBe('attack');
  windup(target.id, player.id, 1.4);
  expect(decide(player.id, script)?.targetId).toBe(other.id);
  expect(decide(player.id, specific)?.targetId).toBe(target.id);
});

it('редактирует порог отступления и не отводит героя, которому ничего не угрожает', () => {
  const player = actor('archer', 100);
  const foe = actor('caster', 205, true);
  const field = new TacticalField();
  field.spawn(player);
  field.spawn(foe);
  const retreat = addQuickRule(attack, 'retreat');
  const rule = retreat.rules[0];
  expect(rule.condition.param?.value).toBe(35);
  ecs.addComponent(player, 'health', { current: 35, max: 100 });
  expect(decide(player.id, retreat)?.type).toBe('attack');
  const earlier = setQuickCondition(retreat, rule.id, 'self', 45);
  expect(decide(player.id, earlier)?.param?.value).toBe('retreat');
  fieldUnit(foe.id)!.x = 500;
  expect(decide(player.id, earlier)?.type).toBe('attack');
});

it('меняет союзника одним выбором и сохраняет цель прикрытия между сессиями', () => {
  const player = actor('paladin', 100);
  const healer = actor('healer', 200);
  const archer = actor('archer', 400);
  const foe = actor('caster', 470, true);
  const field = new TacticalField();
  [player, healer, archer, foe].forEach((e) => field.spawn(e));
  const guard = addQuickRule(attack, 'guard');
  expect(getRuleLabel(guard.rules[0])).toContain('Прикрыть Фрею');
  expect(decide(player.id, guard)?.param?.value).toBe('guard');
  expect(field.maneuver(player.id, 'guard', 'healer')).toBe(true);
  expect(fieldUnit(player.id)?.goal).toBeUndefined();
  expect(field.hold(player.id)).toBe(true);
  expect(decide(player.id, guard)).toBeNull();
  const newGuard = setQuickAction(guard, guard.rules[0].id, 'guard', undefined, 'archer');
  expect(getRuleLabel(newGuard.rules[0])).toContain('Прикрыть Лиру');
  let value: string | null = null;
  const storage = {
    getItem: () => value,
    setItem: (_: string, v: string) => {
      value = v;
    },
  };
  new ScriptLibrary(storage).ensureCharacter('paladin', newGuard);
  const saved = new ScriptLibrary(storage).getActiveRules('paladin');
  expect(decide(player.id, saved)?.param).toEqual({ type: 'maneuver', value: 'guard', allyCharId: 'archer' });
  expect(field.maneuver(player.id, 'guard', 'archer')).toBe(true);
  field.advance(1, () => false);
  ecs.removeEntity(archer.id);
  expect(decide(player.id, saved)?.type).toBe('attack');
  const flank = setQuickAction(saved, saved.rules[0].id, 'flank');
  expect(flank.rules[0].condition).toEqual(attack.rules[0].condition);
  expect(getRuleLabel(flank.rules[0])).toContain('Зайти за спину');
});
