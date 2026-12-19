import type { LevelObjective } from '../core/combatStats';
import {
  BASE_CHAR_SKILL_DEFS,
  cloneRules,
  cloneTargetPriorities,
  type CharacterScript,
  type CharacterScriptInput,
  type ConditionBlock,
  type Rule,
} from '../core/scriptEngine';

export function suggestOrder(
  input: CharacterScriptInput,
  hero: string,
  enemies: number,
  objectives: LevelObjective[],
) {
  const rules = Array.isArray(input) ? input : input.rules;
  const skills = BASE_CHAR_SKILL_DEFS[hero];
  if (!skills?.length || rules.some((rule) => rule.action.type === 'switch_target')) return null;
  const requested = objectives.find((o) => o.criterion.type === 'skill_uses')?.criterion;
  const wanted = requested?.type === 'skill_uses' ? requested.skillId : null;
  const skill =
    skills.find((item) => item.id === wanted) ??
    skills.find((item) => item.id === 'volley' && enemies >= 4) ??
    skills[0];
  const heal = skill.id === 'ally_heal';
  if (heal && objectives.some((o) => o.criterion.type === 'no_healing')) return null;
  // Respect disabled rules too. A deliberate exclusion must not be reintroduced.
  if (
    rules.some(
      ({ action }) =>
        action.type === 'use_skill' && action.param?.type === 'skill_id' && action.param.value === skill.id,
    )
  )
    return null;

  const ready: ConditionBlock = {
    subject: 'skill',
    predicate: 'is_ready',
    param: { type: 'skill_id', value: skill.id },
  };
  const lowHealth: ConditionBlock = {
    subject: 'ally',
    predicate: 'hp_below',
    param: { type: 'percentage', value: 70 },
  };
  const priorities = 'targetPriorities' in input ? cloneTargetPriorities(input.targetPriorities) : [];
  const ids = new Set([...priorities, ...rules].map((item) => item.id));
  let id = 'order_' + skill.id;
  while (ids.has(id)) id += '_1';
  const order: Rule = {
    id,
    enabled: true,
    condition: heal ? lowHealth : ready,
    ...(heal ? { conditions: [lowHealth, ready] } : {}),
    action: { type: 'use_skill', param: { type: 'skill_id', value: skill.id } },
  };
  const next = [order, ...cloneRules(rules)];
  const script: CharacterScript =
    'targetPriorities' in input
      ? { version: input.version, targetPriorities: priorities, rules: next }
      : { version: 1, rules: next };
  return {
    script,
    title: skill.name,
    when: heal ? 'Если здоровье союзника ниже 70%' : 'Когда приём готов',
    why: skill.id === wanted ? 'Поможет выполнить дополнительную цель.' : skill.description,
  };
}
