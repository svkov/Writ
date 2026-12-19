import { expect, it } from 'vitest';
import { suggestOrder } from '../edition/skillAdvice';
import { getLevelObjectives } from '../core/levelManager';
import { createBasicAttackScript } from '../core/ruleTemplates';

it('suggests a mission skill or a group attack and preserves the existing attack and priorities', () => {
  const base = createBasicAttackScript();
  const plan = suggestOrder(base, 'archer', 4, getLevelObjectives(2))!.script;
  expect(plan.rules[0].action.param?.value).toBe('precise_shot');
  expect(plan.rules.slice(1)).toEqual(base.rules);
  expect(plan).toMatchObject({ ...base, rules: plan.rules });
  expect(suggestOrder(base, 'archer', 4, [])?.script.rules[0].action.param?.value).toBe('volley');
  plan.rules[0].enabled = false;
  expect(suggestOrder(plan, 'archer', 2, [])).toBeNull();
});

it('combines the health and cooldown checks and respects the no-healing objective', () => {
  expect(suggestOrder([], 'healer', 2, getLevelObjectives(4))).toBeNull();
  const heal = suggestOrder([], 'healer', 2, [])!.script.rules[0];
  expect(heal.conditions?.map((c) => c.predicate)).toEqual(['hp_below', 'is_ready']);
  expect(heal.action.param?.value).toBe('ally_heal');
});
