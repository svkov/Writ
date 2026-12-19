import { beforeEach, expect, it } from 'vitest';
import { roster } from '../core/roster';
import { PREDICATES_FOR_SUBJECT, SUBJECT_OPTIONS, type ConditionBlock } from '../core/scriptEngine';
import { chooseCondition, healthThreshold, paramChoices } from '../edition/quickConditions';

const ready: ConditionBlock = {
  subject: 'skill',
  predicate: 'is_ready',
  param: { type: 'skill_id', value: 'volley' },
};

beforeEach(() => roster.reset());

it('builds a usable condition for every supported subject and predicate', () => {
  for (const { value: subject } of SUBJECT_OPTIONS) {
    for (const { value: predicate } of PREDICATES_FOR_SUBJECT[subject]) {
      const result = chooseCondition('archer', ready, subject, predicate);
      expect(result).toMatchObject({ subject, predicate });
      if (predicate === 'exists') expect(result.param).toBeNull();
      else expect(result.param?.value).toBeTruthy();
    }
  }
});

it('keeps compatible filters when changing subject or predicate and falls back on invalid combinations', () => {
  const recharging = chooseCondition('archer', ready, 'skill', 'is_recharging');
  expect(recharging.param).toEqual(ready.param);
  const target = chooseCondition('archer', ready, 'current_enemy', 'hp_below');
  expect(target.param).toEqual({ type: 'percentage', value: 50 });
  const teammate = chooseCondition('archer', target, 'ally', 'hp_above');
  expect(teammate.param).toEqual(target.param);
  const switched = chooseCondition('archer', teammate, 'any_enemy', 'hp_above');
  expect(switched).toEqual({ subject: 'any_enemy', predicate: 'exists', param: null });
  expect(chooseCondition('archer', switched, 'skill', 'exists', 'volley')).toEqual(ready);
});

it('honours skill tree status restrictions and shows only available skills', () => {
  const marked = () =>
    paramChoices('archer', 'current_enemy', 'has_status').find((c) => c.param.value === 'marked');
  const skills = () => paramChoices('archer', 'skill', 'is_ready').map((c) => c.param.value);
  expect(marked()).toMatchObject({ disabled: true, title: expect.any(String) });
  expect(skills()).not.toContain('mark');
  const old: ConditionBlock = {
    subject: 'any_enemy',
    predicate: 'has_status',
    param: { type: 'status_effect', value: 'marked' },
  };
  expect(chooseCondition('archer', old, 'current_enemy', 'has_status').param?.value).not.toBe('marked');
  roster.getState('archer')!.skillPoints = 2;
  for (const node of ['archer_shadow_1', 'archer_shadow_2'])
    expect(roster.unlockSkillNode('archer', node)).toBe(true);
  expect(marked()).toMatchObject({ disabled: false });
  expect(skills()).toContain('mark');
  expect(chooseCondition('archer', old, 'current_enemy', 'has_status').param?.value).toBe('marked');
});

it('skips locked slider ticks in both directions until the required upgrade is learned', () => {
  expect(healthThreshold('archer', 'current_enemy', 'hp_below', 35, 40)).toBe(34);
  expect(healthThreshold('archer', 'current_enemy', 'hp_below', 35, 30)).toBe(36);
  expect(healthThreshold('archer', 'ally', 'hp_below', 35)).toBe(35);
  expect(healthThreshold('archer', 'self', 'hp_above', 100)).toBe(99);
  expect(healthThreshold('kaios', 'self', 'hp_below', 50)).not.toBe(50);
  roster.getState('archer')!.skillPoints = 4;
  for (let i = 1; i <= 4; i++) expect(roster.unlockSkillNode('archer', 'archer_accuracy_' + i)).toBe(true);
  expect(healthThreshold('archer', 'current_enemy', 'hp_below', 35)).toBe(35);
});
