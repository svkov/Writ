import {
  getCharacterSkillDefs,
  getRuleConditions,
  getSkillDisplayName,
} from './scriptEngine';
import type {
  ActionBlock,
  ConditionBlock,
  Rule,
  SkillDef,
} from './scriptEngine';

type ScriptRuleSuggestionKind =
  | 'set_use_skill_action'
  | 'add_ready_condition'
  | 'set_support_skill_action'
  | 'set_attack_action'
  | 'set_attack_skill_action';

interface ScriptRuleSuggestion {
  id: string;
  kind: ScriptRuleSuggestionKind;
  message: string;
  applyLabel: string;
  action?: ActionBlock;
  addCondition?: ConditionBlock;
}

interface ScriptRuleWarning {
  id: string;
  message: string;
  severity: 'warning' | 'error';
}

interface ScriptRuleAnalysis {
  suggestions: ScriptRuleSuggestion[];
  warnings: ScriptRuleWarning[];
  impossibleReasons: string[];
}

interface ScriptRuleAnalyzerContext {
  charId: string;
  skills?: SkillDef[];
}

function cloneCondition(condition: ConditionBlock): ConditionBlock {
  return {
    ...condition,
    param: condition.param ? { ...condition.param } : null,
  };
}

function cloneAction(action: ActionBlock): ActionBlock {
  return {
    ...action,
    param: action.param ? { ...action.param } : null,
  };
}

function getSkillIdFromCondition(condition: ConditionBlock): string | null {
  return condition.subject === 'skill' && condition.param?.type === 'skill_id'
    ? condition.param.value
    : null;
}

function getSkillIdFromAction(action: ActionBlock): string | null {
  return action.type === 'use_skill' && action.param?.type === 'skill_id'
    ? action.param.value
    : null;
}

function isSkillReadyCondition(condition: ConditionBlock, skillId: string): boolean {
  return condition.subject === 'skill' &&
    condition.predicate === 'is_ready' &&
    condition.param?.type === 'skill_id' &&
    condition.param.value === skillId;
}

function includesReadyCondition(rule: Rule, skillId: string): boolean {
  return getRuleConditions(rule).some(condition => isSkillReadyCondition(condition, skillId));
}

function hasSkill(skills: SkillDef[], skillId: string): boolean {
  return skills.some(skill => skill.id === skillId);
}

function isAllyLowHpCondition(condition: ConditionBlock): boolean {
  return condition.subject === 'ally' && condition.predicate === 'hp_below';
}

function isAnyEnemyExistsCondition(condition: ConditionBlock): boolean {
  return condition.subject === 'any_enemy' && condition.predicate === 'exists';
}

function isSupportSkill(skill: SkillDef): boolean {
  const text = `${skill.id} ${skill.name} ${skill.description ?? ''}`.toLowerCase();
  return skill.id === 'ally_heal' ||
    skill.id === 'faith_shield' ||
    text.includes('леч') ||
    text.includes('щит');
}

function isAttackSkill(skill: SkillDef): boolean {
  return !isSupportSkill(skill) &&
    skill.id !== 'taunt' &&
    skill.id !== 'cover_ally' &&
    skill.id !== 'bone_guard';
}

function suggestionExists(suggestions: ScriptRuleSuggestion[], id: string): boolean {
  return suggestions.some(suggestion => suggestion.id === id);
}

export function isSkillReadyUseSkillRule(rule: Rule): boolean {
  const actionSkillId = getSkillIdFromAction(rule.action);
  return !!actionSkillId && includesReadyCondition(rule, actionSkillId);
}

export function analyzeRule(rule: Rule, context: ScriptRuleAnalyzerContext): ScriptRuleAnalysis {
  if (!rule.enabled) {
    return { suggestions: [], warnings: [], impossibleReasons: [] };
  }

  const skills = context.skills ?? getCharacterSkillDefs(context.charId);
  const suggestions: ScriptRuleSuggestion[] = [];
  const warnings: ScriptRuleWarning[] = [];
  const impossibleReasons: string[] = [];
  const seenImpossibleMessages = new Set<string>();
  const conditions = getRuleConditions(rule);

  const pushImpossible = (id: string, message: string) => {
    if (seenImpossibleMessages.has(message)) return;
    seenImpossibleMessages.add(message);
    warnings.push({ id, message, severity: 'error' });
    impossibleReasons.push(message);
  };

  conditions.forEach((condition, index) => {
    if (condition.subject !== 'skill') return;
    const skillId = getSkillIdFromCondition(condition);
    if (!skillId) {
      pushImpossible(`condition-${index}-missing-skill`, 'Условие про скилл не выбрало конкретный скилл.');
      return;
    }
    if (!hasSkill(skills, skillId)) {
      pushImpossible(
        `condition-${index}-skill-unavailable-${skillId}`,
        `${getSkillDisplayName(skillId, context.charId)} недоступен этому герою.`,
      );
    }
  });

  const actionSkillId = getSkillIdFromAction(rule.action);
  if (rule.action.type === 'use_skill') {
    if (!actionSkillId) {
      pushImpossible('action-missing-skill', 'Действие "использовать скилл" не выбрало конкретный скилл.');
    } else if (!hasSkill(skills, actionSkillId)) {
      pushImpossible(
        `action-skill-unavailable-${actionSkillId}`,
        `${getSkillDisplayName(actionSkillId, context.charId)} недоступен этому герою.`,
      );
    }
  }

  for (const condition of conditions) {
    const readySkillId = condition.predicate === 'is_ready' ? getSkillIdFromCondition(condition) : null;
    if (
      readySkillId &&
      hasSkill(skills, readySkillId) &&
      getSkillIdFromAction(rule.action) !== readySkillId
    ) {
      suggestions.push({
        id: `use-ready-skill-${readySkillId}`,
        kind: 'set_use_skill_action',
        message: `Если проверяешь готовность, следующим шагом обычно используют ${getSkillDisplayName(readySkillId, context.charId)}.`,
        applyLabel: `Использовать ${getSkillDisplayName(readySkillId, context.charId)}`,
        action: { type: 'use_skill', param: { type: 'skill_id', value: readySkillId } },
      });
    }
  }

  if (actionSkillId && hasSkill(skills, actionSkillId) && !includesReadyCondition(rule, actionSkillId)) {
    const hasRoomForCondition = conditions.length < 2;
    if (hasRoomForCondition) {
      suggestions.push({
        id: `ready-condition-${actionSkillId}`,
        kind: 'add_ready_condition',
        message: `${getSkillDisplayName(actionSkillId, context.charId)} лучше запускать только когда он готов.`,
        applyLabel: `Добавить "скилл готов"`,
        addCondition: {
          subject: 'skill',
          predicate: 'is_ready',
          param: { type: 'skill_id', value: actionSkillId },
        },
      });
    }
  }

  if (conditions.some(isAllyLowHpCondition)) {
    skills
      .filter(isSupportSkill)
      .filter(skill => getSkillIdFromAction(rule.action) !== skill.id)
      .forEach(skill => {
        const id = `support-skill-${skill.id}`;
        if (suggestionExists(suggestions, id)) return;
        suggestions.push({
          id,
          kind: 'set_support_skill_action',
          message: `Для низкого HP союзника подходит ${skill.name}.`,
          applyLabel: `Использовать ${skill.name}`,
          action: { type: 'use_skill', param: { type: 'skill_id', value: skill.id } },
        });
      });
  }

  if (conditions.some(isAnyEnemyExistsCondition) && rule.action.type === 'wait') {
    suggestions.push({
      id: 'attack-any-enemy',
      kind: 'set_attack_action',
      message: 'Если враг есть, можно атаковать выбранную приоритетами цель.',
      applyLabel: 'Атаковать',
      action: { type: 'attack', param: null },
    });

    const attackSkill = skills.find(isAttackSkill);
    if (attackSkill) {
      suggestions.push({
        id: `attack-skill-${attackSkill.id}`,
        kind: 'set_attack_skill_action',
        message: `${attackSkill.name} тоже подходит для живой цели, если скилл готов.`,
        applyLabel: `Использовать ${attackSkill.name}`,
        action: { type: 'use_skill', param: { type: 'skill_id', value: attackSkill.id } },
      });
    }
  }

  return { suggestions, warnings, impossibleReasons };
}

export function applyRuleSuggestion(rule: Rule, suggestion: ScriptRuleSuggestion): void {
  if (suggestion.action) {
    rule.action = cloneAction(suggestion.action);
  }

  if (suggestion.addCondition) {
    const conditions = getRuleConditions(rule).map(cloneCondition);
    if (conditions.length >= 2) return;
    const nextConditions = [cloneCondition(suggestion.addCondition), ...conditions];
    rule.condition = nextConditions[0];
    rule.conditions = nextConditions.length > 1 ? nextConditions : undefined;
  }
}
