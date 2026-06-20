import { getCharacterSkillDefs } from './scriptEngine';
import type { Rule } from './scriptEngine';

export type RuleTemplateId = 'starter_focus' | 'skill_rotation' | 'focus_weakest' | 'anti_healer';

interface RuleTemplateDef {
  id: RuleTemplateId;
  name: string;
  description: string;
}

export const RULE_TEMPLATES: RuleTemplateDef[] = [
  { id: 'starter_focus', name: 'Стартовый фокус', description: 'Лекарь первым, затем приём и базовая атака' },
  { id: 'skill_rotation', name: 'Ротация скиллов', description: 'Использовать каждый скилл, когда он готов' },
  { id: 'focus_weakest', name: 'Фокус слабейшего', description: 'Переключаться на врага с минимальным HP' },
  { id: 'anti_healer', name: 'Антихилер', description: 'В первую очередь выбирать врага-саппорта' },
];

let templateRuleCounter = 9000;
function nextTemplateRuleId(): string {
  return `tpl_${++templateRuleCounter}`;
}

export function createTemplateRules(
  templateId: RuleTemplateId,
  charId: string,
  makeId: () => string = nextTemplateRuleId,
): Rule[] {
  if (templateId === 'starter_focus') {
    return [
      {
        id: makeId(),
        enabled: true,
        label: 'Если есть Лекарь -> выбрать Лекаря',
        condition: { subject: 'any_enemy', predicate: 'has_class', param: { type: 'enemy_class', value: 'support' } },
        action: { type: 'switch_target', param: { type: 'enemy_class', value: 'support' } },
      },
      {
        id: makeId(),
        enabled: true,
        label: 'Если приём готов -> использовать приём',
        condition: { subject: 'skill', predicate: 'is_ready', param: { type: 'skill_id', value: 'precise_shot' } },
        action: { type: 'use_skill', param: { type: 'skill_id', value: 'precise_shot' } },
      },
      {
        id: makeId(),
        enabled: true,
        label: 'Атаковать текущего врага',
        condition: { subject: 'current_enemy', predicate: 'exists', param: null },
        action: { type: 'attack', param: null },
      },
    ];
  }

  if (templateId === 'skill_rotation') {
    return getCharacterSkillDefs(charId).map(skill => ({
      id: makeId(),
      enabled: true,
      label: `${skill.name} по готовности`,
      condition: { subject: 'skill', predicate: 'is_ready', param: { type: 'skill_id', value: skill.id } },
      action: { type: 'use_skill', param: { type: 'skill_id', value: skill.id } },
    }));
  }

  if (templateId === 'focus_weakest') {
    return [{
      id: makeId(),
      enabled: true,
      label: 'Фокус слабейшего',
      condition: { subject: 'any_enemy', predicate: 'exists', param: null },
      action: { type: 'switch_target', param: { type: 'target_priority', value: 'lowest_hp' } },
    }];
  }

  return [{
    id: makeId(),
    enabled: true,
    label: 'Антихилер',
    condition: { subject: 'any_enemy', predicate: 'has_class', param: { type: 'enemy_class', value: 'support' } },
    action: { type: 'switch_target', param: { type: 'enemy_class', value: 'support' } },
  }];
}
