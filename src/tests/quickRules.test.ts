import { expect, it } from 'vitest';
import { getRuleConditions, type CharacterScript, type ConditionBlock } from '../core/scriptEngine';
import { addQuickRule, editQuickRule, setQuickCondition, setQuickTarget } from '../edition/quickRules';

const empty: CharacterScript = { version: 3, rules: [], targetPriorities: [] };
const basic = addQuickRule(empty, 'attack');
const rotation = addQuickRule(addQuickRule(basic, 'volley'), 'ally_heal');
const healId = rotation.rules[1].id;
const ids = (script: CharacterScript) => script.rules.map((rule) => rule.id);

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
