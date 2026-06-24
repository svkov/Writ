import { getCharacterSkillDefs } from './scriptEngine';
import { createParallelScript } from './scriptEngine';
import type { CharacterScript, TargetPriorityRule } from './scriptEngine';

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

function createStarterPriorities(makeId: () => string): TargetPriorityRule[] {
  return [
    {
      id: makeId(),
      enabled: true,
      label: 'P1: Лекарь',
      selector: { type: 'enemy_class', value: 'support' },
    },
    {
      id: makeId(),
      enabled: true,
      label: 'P2: любой враг',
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
    label: 'P1: любой враг',
    selector: { type: 'target_priority', value: 'any' },
  }], [{
    id: makeId(),
    enabled: true,
    condition: { subject: 'current_enemy', predicate: 'exists', param: null },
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
        label: 'Если приём готов -> использовать приём',
        condition: { subject: 'skill', predicate: 'is_ready', param: { type: 'skill_id', value: skillId } },
        action: { type: 'use_skill', param: { type: 'skill_id', value: skillId } },
      },
      {
        id: makeId(),
        enabled: true,
        label: 'Атаковать приоритетную цель',
        condition: { subject: 'current_enemy', predicate: 'exists', param: null },
        action: { type: 'attack', param: null },
      },
    ]);
  }

  if (templateId === 'skill_rotation') {
    return createParallelScript([], getCharacterSkillDefs(charId).map(skill => ({
      id: makeId(),
      enabled: true,
      label: `${skill.name} по готовности`,
      condition: { subject: 'skill', predicate: 'is_ready', param: { type: 'skill_id', value: skill.id } },
      action: { type: 'use_skill', param: { type: 'skill_id', value: skill.id } },
    })));
  }

  if (templateId === 'focus_weakest') {
    return createParallelScript([{
      id: makeId(),
      enabled: true,
      label: 'P1: мин. HP',
      selector: { type: 'target_priority', value: 'lowest_hp' },
    }], []);
  }

  return createParallelScript([{
    id: makeId(),
    enabled: true,
    label: 'P1: саппорт',
    selector: { type: 'enemy_class', value: 'support' },
  }], []);
}
