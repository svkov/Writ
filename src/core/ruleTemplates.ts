import { getCharacterSkillDefs } from './scriptEngine';
import { createParallelScript } from './scriptEngine';
import type { CharacterScript, TargetPriorityRule } from './scriptEngine';
import { text } from '../content/texts';

export type RuleTemplateId = 'starter_focus' | 'skill_rotation' | 'focus_weakest' | 'anti_healer';

interface RuleTemplateDef {
  id: RuleTemplateId;
  name: string;
  description: string;
}

export const RULE_TEMPLATES: RuleTemplateDef[] = [
  { id: 'starter_focus', name: text('ruleTemplate.starter_focus.name'), description: text('ruleTemplate.starter_focus.desc') },
  { id: 'skill_rotation', name: text('ruleTemplate.skill_rotation.name'), description: text('ruleTemplate.skill_rotation.desc') },
  { id: 'focus_weakest', name: text('ruleTemplate.focus_weakest.name'), description: text('ruleTemplate.focus_weakest.desc') },
  { id: 'anti_healer', name: text('ruleTemplate.anti_healer.name'), description: text('ruleTemplate.anti_healer.desc') },
];

let templateRuleCounter = 9000;
function nextTemplateRuleId(): string {
  return `tpl_${++templateRuleCounter}`;
}

function createStarterPriorities(makeId: () => string): TargetPriorityRule[] {
  return [
    {
      id: makeId(),
      enabled: true,
      label: text('ruleTemplate.priority.healer'),
      selector: { type: 'enemy_class', value: 'support' },
    },
    {
      id: makeId(),
      enabled: true,
      label: text('ruleTemplate.priority.anyEnemyP2'),
      selector: { type: 'target_priority', value: 'any' },
    },
  ];
}

export function createBasicAttackScript(
  makeId: () => string = nextTemplateRuleId,
): CharacterScript {
  return createParallelScript([{
    id: makeId(),
    enabled: true,
    label: text('ruleTemplate.priority.anyEnemy'),
    selector: { type: 'target_priority', value: 'any' },
  }], [{
    id: makeId(),
    enabled: true,
    condition: { subject: 'any_enemy', predicate: 'exists', param: null },
    action: { type: 'attack', param: null },
   }]);
}

export function createFirstOrderAttackScript(
  makeId: () => string = nextTemplateRuleId,
): CharacterScript {
  return createParallelScript([{
    id: makeId(),
    enabled: true,
    label: text('ruleTemplate.priority.anyEnemy'),
    selector: { type: 'target_priority', value: 'any' },
  }], [{
    id: makeId(),
    enabled: true,
    label: text('ruleTemplate.rule.firstOrderAttack'),
    condition: { subject: 'any_enemy', predicate: 'exists', param: null },
    action: { type: 'attack', param: null },
  }]);
}

export function createTemplateScript(
  templateId: RuleTemplateId,
  charId: string,
  makeId: () => string = nextTemplateRuleId,
): CharacterScript {
  if (templateId === 'starter_focus') {
    const firstSkill = getCharacterSkillDefs(charId)[0];
    const skillId = firstSkill?.id ?? 'precise_shot';
    return createParallelScript(createStarterPriorities(makeId), [
      {
        id: makeId(),
        enabled: true,
        label: text('ruleTemplate.rule.skillReady'),
        condition: { subject: 'skill', predicate: 'is_ready', param: { type: 'skill_id', value: skillId } },
        action: { type: 'use_skill', param: { type: 'skill_id', value: skillId } },
      },
      {
        id: makeId(),
        enabled: true,
        label: text('ruleTemplate.rule.attackPriority'),
        condition: { subject: 'current_enemy', predicate: 'exists', param: null },
        action: { type: 'attack', param: null },
      },
    ]);
  }

  if (templateId === 'skill_rotation') {
    return createParallelScript([], getCharacterSkillDefs(charId).map(skill => ({
      id: makeId(),
      enabled: true,
      label: `${skill.name} ${text('ruleTemplate.rule.skillWhenReadySuffix')}`,
      condition: { subject: 'skill', predicate: 'is_ready', param: { type: 'skill_id', value: skill.id } },
      action: { type: 'use_skill', param: { type: 'skill_id', value: skill.id } },
    })));
  }

  if (templateId === 'focus_weakest') {
    return createParallelScript([{
      id: makeId(),
      enabled: true,
      label: text('ruleTemplate.priority.lowestHealth'),
      selector: { type: 'target_priority', value: 'lowest_hp' },
    }], []);
  }

  return createParallelScript([{
    id: makeId(),
    enabled: true,
    label: text('ruleTemplate.priority.support'),
    selector: { type: 'enemy_class', value: 'support' },
  }], []);
}
