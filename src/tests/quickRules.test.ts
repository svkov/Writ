import { expect, it } from 'vitest';
import { createFirstOrderAttackScript } from '../core/ruleTemplates';
import { getRuleConditions, type CharacterScript, type ConditionBlock } from '../core/scriptEngine';
import {
  addQuickRule,
  editQuickCondition,
  editQuickRule,
  removeQuickTarget,
  setQuickAction,
  setQuickCondition,
  setQuickTarget,
} from '../edition/quickRules';

const empty: CharacterScript = { version: 3, rules: [], targetPriorities: [] };
const basic = addQuickRule(empty, 'attack');
const rotation = addQuickRule(addQuickRule(basic, 'volley'), 'ally_heal');
const healId = rotation.rules[1].id;
const ids = (script: CharacterScript) => script.rules.map((rule) => rule.id);

it('replaces the first order with skill readiness, preserving target priorities and compound filters', () => {
  const first = createFirstOrderAttackScript();
  const rule = first.rules[0];
  const shot = setQuickAction(first, rule.id, 'precise_shot');
  const support = setQuickTarget(shot, { type: 'enemy_class', value: 'support' });
  expect(support).toMatchObject({
    version: 3,
    targetPriorities: [
      { selector: { type: 'enemy_class', value: 'support' } },
      { selector: { type: 'target_priority', value: 'any' } },
    ],
  });
  expect(getRuleConditions(support.rules[0])).toEqual([
    { subject: 'skill', predicate: 'is_ready', param: { type: 'skill_id', value: 'precise_shot' } },
  ]);
  expect(support.rules[0].action).toEqual({
    type: 'use_skill',
    param: { type: 'skill_id', value: 'precise_shot' },
  });
  expect(support.rules[0].label).toBeUndefined();
  expect(rule.condition.subject).toBe('any_enemy');
  const filter: ConditionBlock = {
    subject: 'current_enemy',
    predicate: 'has_class',
    param: { type: 'enemy_class', value: 'warrior' },
  };
  const custom = { ...first, rules: [{ ...rule, conditions: [rule.condition, filter] }] };
  const changed = setQuickAction(custom, rule.id, 'precise_shot');
  expect(getRuleConditions(changed.rules[0])).toEqual([rule.condition, filter]);
});

it('drops only the stale first-order label and preserves a custom name or unchanged order', () => {
  const first = createFirstOrderAttackScript();
  const { id, label, condition } = first.rules[0];
  expect(label).toBeTruthy();
  expect(setQuickAction(first, id, 'wait').rules[0].label).toBeUndefined();
  const threshold: ConditionBlock = {
    subject: 'ally',
    predicate: 'hp_below',
    param: { type: 'percentage', value: 60 },
  };
  expect(editQuickCondition(first, id, 1, threshold).rules[0].label).toBeUndefined();
  expect(editQuickCondition(first, id, 0, { ...condition }).rules[0].label).toBe(label);
  expect(setQuickAction(first, id, 'attack').rules[0].label).toBe(label);
  expect(first.rules[0].label).toBe(label);
  const named = structuredClone(first);
  named.rules[0].label = 'Решающий удар';
  expect(editQuickCondition(named, id, 0, threshold).rules[0].label).toBe('Решающий удар');
  expect(setQuickAction(named, id, 'precise_shot').rules[0].label).toBe('Решающий удар');
});

it.each([2, 3] as const)(
  'removes just one priority by id in v%i and renumbers only standard labels',
  (version) => {
    const script: Exclude<CharacterScript, { version: 1 }> = {
      version,
      rules: basic.rules,
      targetPriorities: [
        { id: 'a', label: 'P1: A', enabled: true, selector: { type: 'enemy_name', value: 'A' } },
        { id: 'b', label: 'P2: A', enabled: false, selector: { type: 'enemy_name', value: 'A' } },
        { id: 'c', label: 'Враг P3: B', enabled: true, selector: { type: 'enemy_name', value: 'B' } },
        { id: 'd', label: 'P4: C', enabled: true, selector: { type: 'enemy_name', value: 'C' } },
      ],
    };
    const next = removeQuickTarget(script, 'a');
    expect(next).toMatchObject({
      version,
      rules: basic.rules,
      targetPriorities: [
        { id: 'b', enabled: false, label: 'P1: A' },
        { id: 'c', label: 'Враг P3: B' },
        { id: 'd', label: 'P3: C' },
      ],
    });
    expect(script.targetPriorities[1].label).toBe('P2: A');
    expect(removeQuickTarget(script, 'missing')).toBe(script);
    const cleared = ['b', 'c', 'd'].reduce(removeQuickTarget, next);
    expect(cleared).toMatchObject({ version, rules: basic.rules, targetPriorities: [] });
  },
);

it('keeps script v1 untouched when removing priorities', () => {
  const legacy: CharacterScript = { version: 1, rules: basic.rules };
  expect(removeQuickTarget(legacy, 'a')).toBe(legacy);
});

it('binds only the simple active v3 attack to a chosen target, preserving custom filters', () => {
  const base = structuredClone(basic.rules[0]);
  base.condition.subject = 'any_enemy';
  const custom: ConditionBlock = {
    subject: 'any_enemy',
    predicate: 'has_class',
    param: { type: 'enemy_class', value: 'warrior' },
  };
  const source: CharacterScript = {
    ...empty,
    rules: [
      base,
      { ...base, id: 'off', enabled: false },
      { ...base, id: 'filter', condition: custom },
      { ...base, id: 'compound', conditions: [base.condition, custom] },
    ],
  };
  const next = setQuickTarget(source, { type: 'enemy_class', value: 'support' });
  expect(next.rules[0].condition.subject).toBe('current_enemy');
  expect(source.rules[0].condition.subject).toBe('any_enemy');
  expect(next.rules.slice(1)).toEqual(source.rules.slice(1));
  const health = setQuickCondition(source, base.id, 'current_enemy', 50);
  expect(health.rules[0].conditions?.map((c) => c.subject)).toEqual(['current_enemy', 'current_enemy']);
});

it('inserts before the basic attack by default, allows an explicit position and respects disabled orders', () => {
  expect(empty.rules).toEqual([]);
  expect(basic.rules).toHaveLength(1);
  expect(rotation.rules.map((rule) => rule.action.param?.value ?? rule.action.type)).toEqual([
    'volley',
    'ally_heal',
    'attack',
  ]);
  expect(addQuickRule(rotation, 'precise_shot', 0).rules[0].action.param?.value).toBe('precise_shot');
  expect(addQuickRule(rotation, 'attack')).toBe(rotation);
  const disabled = editQuickRule(rotation, healId, 'toggle');
  expect(addQuickRule(disabled, 'ally_heal')).toBe(disabled);
  expect(disabled.rules[1].enabled).toBe(false);
  expect(rotation.rules[1].enabled).toBe(true);
});

it('preserves legacy format, user labels and existing target-switch rules', () => {
  const legacy: CharacterScript = {
    version: 1,
    rules: [
      {
        id: 'order_volley',
        label: 'custom',
        enabled: false,
        condition: { subject: 'current_enemy', predicate: 'exists', param: null },
        action: { type: 'switch_target', param: { type: 'target_priority', value: 'any' } },
      },
    ],
  };
  const next = addQuickRule(legacy, 'volley');
  expect(next.version).toBe(1);
  expect(next.rules[0]).toEqual(legacy.rules[0]);
  expect(next.rules[1].id).not.toBe(next.rules[0].id);
  expect(setQuickTarget(next, { type: 'enemy_name', value: 'X' })).toBe(next);
});

it.each([2, 3] as const)(
  'promotes and enables existing targets in v%i while preserving identities and fallback order',
  (version) => {
    const script: Exclude<CharacterScript, { version: 1 }> = {
      version,
      rules: basic.rules,
      targetPriorities: [
        { id: 'a', enabled: true, label: 'P1: A', selector: { type: 'enemy_name', value: 'A' } },
        { id: 'b', enabled: false, label: 'P2: B', selector: { type: 'enemy_name', value: 'B' } },
        { id: 'b2', enabled: true, label: 'P3: B', selector: { type: 'enemy_name', value: 'B' } },
        { id: 'priority', enabled: false, label: 'C', selector: { type: 'target_priority', value: 'any' } },
      ],
    };
    const next = setQuickTarget(script, { type: 'enemy_name', value: 'B' });
    expect(next).toMatchObject({
      version,
      rules: script.rules,
      targetPriorities: [
        { id: 'b', enabled: true, label: 'P1: B' },
        { id: 'a', label: 'P2: A' },
        { id: 'priority', enabled: false, label: 'C' },
      ],
    });
    expect(script.targetPriorities[1]).toMatchObject({ enabled: false, label: 'P2: B' });
    const added = setQuickTarget(next, { type: 'enemy_class', value: 'support' });
    if (added.version === 1) throw Error('changed version');
    expect(new Set(added.targetPriorities.map((p) => p.id)).size).toBe(4);
    expect(added.targetPriorities[0].selector.value).toBe('support');
  },
);

it('moves to the final index in either direction and makes explicit duplicates independent', () => {
  const [first, second, last] = ids(rotation);
  expect(ids(editQuickRule(rotation, first, 2))).toEqual([second, last, first]);
  expect(ids(editQuickRule(rotation, last, -1))).toEqual([last, first, second]);
  const copy = editQuickRule(rotation, second, 'duplicate');
  expect(new Set(ids(copy)).size).toBe(4);
  expect(copy.rules[2].conditions).toEqual(copy.rules[1].conditions);
  expect(copy.rules[2].conditions).not.toBe(copy.rules[1].conditions);
  expect(editQuickRule(copy, copy.rules[2].id, 'delete')).toEqual(rotation);
  expect(editQuickRule(rotation, 'unknown', 'delete')).toEqual(rotation);
});

it('edits one health threshold, synchronizes the primary condition and keeps readiness', () => {
  const [threshold, ready] = getRuleConditions(rotation.rules[1]);
  expect(threshold).toMatchObject({ subject: 'ally', predicate: 'hp_below', param: { value: 70 } });
  expect(ready).toMatchObject({ subject: 'skill', predicate: 'is_ready', param: { value: 'ally_heal' } });
  const changed = setQuickCondition(rotation, healId, 'self', 45);
  expect(changed.rules[1].condition).toMatchObject({ subject: 'self', param: { value: 45 } });
  expect(changed.rules[1].conditions).toEqual([changed.rules[1].condition, ready]);
  const cleared = setQuickCondition(changed, healId, null, 0);
  expect(getRuleConditions(cleared.rules[1])).toEqual([ready]);
  expect(setQuickCondition(cleared, healId, 'ally', 70)).toEqual(rotation);
  expect(getRuleConditions(rotation.rules[1])).toEqual([threshold, ready]);
});

it('preserves custom predicates, any-enemy thresholds and the basic existence check', () => {
  const custom = structuredClone(basic);
  const extra: ConditionBlock = {
    subject: 'any_enemy',
    predicate: 'hp_below',
    param: { type: 'percentage', value: 23 },
  };
  const rule = custom.rules[0];
  rule.conditions = [rule.condition, extra];
  const next = setQuickCondition(custom, rule.id, 'current_enemy', 50);
  expect(next.rules[0].conditions?.slice(0, 2)).toEqual(rule.conditions);
  expect(next.rules[0].conditions?.[2]).toMatchObject({ subject: 'current_enemy', param: { value: 50 } });
  expect(setQuickCondition(next, rule.id, null, 0)).toEqual(custom);
});

it('can change and remove independent checks, resynchronizing the primary condition', () => {
  const support: ConditionBlock = {
    subject: 'current_enemy',
    predicate: 'has_class',
    param: { type: 'enemy_class', value: 'support' },
  };
  const next = editQuickCondition(rotation, healId, 2, support);
  const original = getRuleConditions(rotation.rules[1]);
  expect(next.rules[1].conditions).toEqual([...original, support]);
  const changed = editQuickCondition(next, healId, 0, { ...support, subject: 'any_enemy' });
  expect(changed.rules[1].condition).toEqual(changed.rules[1].conditions?.[0]);
  expect(changed.rules[1].conditions?.slice(1)).toEqual([original[1], support]);
  const pair = editQuickCondition(changed, healId, 0, null);
  const single = editQuickCondition(pair, healId, 1, null);
  expect(single.rules[1].conditions).toBeUndefined();
  expect(single.rules[1].condition).toEqual(original[1]);
  expect(editQuickCondition(single, healId, 0, null)).toEqual(single);
  expect(editQuickCondition(single, healId, 2, support)).toBe(single);
  expect(editQuickCondition(single, healId, -1, null)).toBe(single);
  expect(rotation.rules[1].conditions).toHaveLength(2);
});

it('swaps the skill readiness check without replacing health filters or unrelated cooldowns', () => {
  const other: ConditionBlock = {
    subject: 'skill',
    predicate: 'is_recharging',
    param: { type: 'skill_id', value: 'volley' },
  };
  const script = editQuickCondition(rotation, healId, 2, other);
  const changed = setQuickAction(script, healId, 'faith_shield');
  expect(changed.rules[1].action).toEqual({
    type: 'use_skill',
    param: { type: 'skill_id', value: 'faith_shield' },
  });
  expect(changed.rules[1].conditions).toEqual([
    rotation.rules[1].condition,
    { subject: 'skill', predicate: 'is_ready', param: { type: 'skill_id', value: 'faith_shield' } },
    other,
  ]);
  const waiting = setQuickAction(changed, healId, 'wait');
  expect(waiting.rules[1].action).toEqual({ type: 'wait', param: null });
  expect(waiting.rules[1].conditions).toEqual([rotation.rules[1].condition, other]);
  expect(script.rules[1].action.param?.value).toBe('ally_heal');
});

it('keeps wait last by default and offers explicit target switches only for v1 scripts', () => {
  const next = addQuickRule(addQuickRule(addQuickRule(empty, 'wait'), 'attack'), 'volley');
  expect(next.rules.map((rule) => rule.action.type)).toEqual(['use_skill', 'attack', 'wait']);
  expect(addQuickRule(next, 'wait')).toBe(next);
  expect(addQuickRule(next, 'switch_target')).toBe(next);
  expect(setQuickAction(next, next.rules[0].id, 'switch_target')).toBe(next);
  const legacy = addQuickRule({ version: 1, rules: [] }, 'switch_target');
  const selector = { type: 'enemy_class', value: 'support' } as const;
  const edited = setQuickAction(legacy, legacy.rules[0].id, 'switch_target', selector);
  expect(edited.rules[0].action).toEqual({ type: 'switch_target', param: selector });
});
