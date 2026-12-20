import { archetype } from '../core/forging';
import type { LevelObjective } from '../core/combatStats';
import { BASE_CHAR_SKILL_DEFS, type CharacterScriptInput } from '../core/scriptEngine';
import { addQuickRule } from './quickRules';

export function suggestOrder(
  input: CharacterScriptInput,
  hero: string,
  enemies: number,
  objectives: LevelObjective[],
) {
  const rules = Array.isArray(input) ? input : input.rules;
  const skills = BASE_CHAR_SKILL_DEFS[archetype(hero)];
  if (!skills?.length || rules.some((rule) => rule.action.type === 'switch_target')) return null;
  const requested = objectives.find((o) => o.criterion.type === 'skill_uses')?.criterion;
  const wanted = requested?.type === 'skill_uses' ? requested.skillId : null;
  const skill =
    skills.find((item) => item.id === wanted) ??
    skills.find((item) => item.id === 'volley' && enemies >= 4) ??
    skills[0];
  const heal = skill.id === 'ally_heal';
  if (heal && objectives.some((o) => o.criterion.type === 'no_healing')) return null;
  const source = Array.isArray(input) ? { version: 1 as const, rules: input } : input;
  const script = addQuickRule(source, skill.id, 0);
  if (script === source) return null;
  return {
    script,
    title: skill.name,
    when: heal ? 'Если здоровье союзника ниже 70%' : 'Когда приём готов',
    why: skill.id === wanted ? 'Поможет выполнить дополнительную цель.' : skill.description,
  };
}
