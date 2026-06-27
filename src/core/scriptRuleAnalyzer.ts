import {
  getCharacterSkillDefs,
  getRuleConditions,
  getSkillDisplayName,
} from './scriptEngine';
import { text, textf } from '../content/texts';
import type {
  ActionBlock,
  CharacterScript,
  ConditionBlock,
  Rule,
  SkillDef,
  TargetPriorityRule,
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
  applyLabel?: string;
  applyAction?: ScriptRuleApplyAction;
}

interface ScriptRuleApplyAction {
  addRule?: {
    enabled: true;
    condition: ConditionBlock;
    action: ActionBlock;
  };
}

interface ScriptRuleAnalysis {
  suggestions: ScriptRuleSuggestion[];
  warnings: ScriptRuleWarning[];
  impossibleReasons: string[];
}

interface ScriptRuleAnalyzerContext {
  charId: string;
  skills?: SkillDef[];
  scriptVersion?: CharacterScript['version'];
  allRules?: Rule[];
  targetPriorities?: TargetPriorityRule[];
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

function isAnyEnemyTargetingCondition(condition: ConditionBlock): boolean {
  return condition.subject === 'any_enemy' && condition.predicate !== 'exists';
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

function isConcreteAction(rule: Rule): boolean {
  return rule.action.type === 'attack' || rule.action.type === 'use_skill';
}

function conditionKey(rule: Rule): string {
  return getRuleConditions(rule)
    .map(condition => JSON.stringify(condition))
    .join('|');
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
  const isV3 = context.scriptVersion === 3;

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
      pushImpossible(`condition-${index}-missing-skill`, text('editor.analyzer.conditionMissingSkill'));
      return;
    }
    if (!hasSkill(skills, skillId)) {
      pushImpossible(
        `condition-${index}-skill-unavailable-${skillId}`,
        textf('editor.analyzer.skillUnavailable', { skillName: getSkillDisplayName(skillId, context.charId) }),
      );
    }
  });

  const actionSkillId = getSkillIdFromAction(rule.action);
  if (rule.action.type === 'use_skill') {
    if (!actionSkillId) {
      pushImpossible('action-missing-skill', text('editor.analyzer.actionMissingSkill'));
    } else if (!hasSkill(skills, actionSkillId)) {
      pushImpossible(
        `action-skill-unavailable-${actionSkillId}`,
        textf('editor.analyzer.skillUnavailable', { skillName: getSkillDisplayName(actionSkillId, context.charId) }),
      );
    }
  }

  if (isV3 && rule.action.type === 'switch_target') {
    warnings.push({
      id: 'v3-switch-target',
      message: text('editor.analyzer.switchTargetWarning'),
      severity: 'warning',
    });
  }

  if (isV3 && actionSkillId && hasSkill(skills, actionSkillId) && !includesReadyCondition(rule, actionSkillId)) {
    const skillName = getSkillDisplayName(actionSkillId, context.charId);
    warnings.push({
      id: `v3-use-skill-without-ready-${actionSkillId}`,
      message: textf('editor.analyzer.useSkillWithoutReady', { skillName }),
      severity: 'warning',
    });
  }

  if (isV3 && isConcreteAction(rule) && conditions.some(isAnyEnemyTargetingCondition) && (context.targetPriorities?.length ?? 0) === 0) {
    warnings.push({
      id: 'v3-any-enemy-needs-priority',
      message: text('editor.analyzer.anyEnemyNeedsPriority'),
      severity: 'warning',
    });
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
        message: textf('editor.analyzer.useReadySkill.message', {
          skillName: getSkillDisplayName(readySkillId, context.charId),
        }),
        applyLabel: textf('editor.analyzer.useSkill.apply', {
          skillName: getSkillDisplayName(readySkillId, context.charId),
        }),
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
        message: textf('editor.analyzer.readyCondition.message', {
          skillName: getSkillDisplayName(actionSkillId, context.charId),
        }),
        applyLabel: textf('editor.analyzer.readyCondition.apply', {
          term: text('term.skill.combat'),
          predicate: text('editor.predicate.ready'),
        }),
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
          message: textf('editor.analyzer.supportSkill.message', { skillName: skill.name }),
          applyLabel: textf('editor.analyzer.useSkill.apply', { skillName: skill.name }),
          action: { type: 'use_skill', param: { type: 'skill_id', value: skill.id } },
        });
      });
  }

  if (conditions.some(isAnyEnemyExistsCondition) && rule.action.type === 'wait') {
    suggestions.push({
      id: 'attack-any-enemy',
      kind: 'set_attack_action',
      message: text('editor.analyzer.attackAnyEnemy.message'),
      applyLabel: text('editor.analyzer.attackAnyEnemy.apply'),
      action: { type: 'attack', param: null },
    });

    const attackSkill = skills.find(isAttackSkill);
    if (attackSkill) {
      suggestions.push({
        id: `attack-skill-${attackSkill.id}`,
        kind: 'set_attack_skill_action',
        message: textf('editor.analyzer.attackSkill.message', { skillName: attackSkill.name }),
        applyLabel: textf('editor.analyzer.useSkill.apply', { skillName: attackSkill.name }),
        action: { type: 'use_skill', param: { type: 'skill_id', value: attackSkill.id } },
      });
    }
  }

  if (isV3 && context.allRules) {
    const enabledRules = context.allRules.filter(candidate => candidate.enabled);
    const hasFallbackAttack = enabledRules.some(candidate =>
      candidate.action.type === 'attack' &&
      getRuleConditions(candidate).some(isAnyEnemyExistsCondition),
    );
    if (rule.id === enabledRules[0]?.id && !hasFallbackAttack) {
      warnings.push({
        id: 'v3-missing-attack-fallback',
        message: text('editor.analyzer.missingAttackFallback.message'),
        severity: 'warning',
        applyLabel: text('editor.analyzer.missingAttackFallback.apply'),
        applyAction: {
          addRule: {
            enabled: true,
            condition: { subject: 'any_enemy', predicate: 'exists', param: null },
            action: { type: 'attack', param: null },
          },
        },
      });
    }

    if (rule.action.type === 'wait' && enabledRules.some(isConcreteAction)) {
      warnings.push({
        id: 'v3-wait-with-concrete-actions',
        message: text('editor.analyzer.waitWithConcreteActions'),
        severity: 'warning',
      });
    }

    if (isConcreteAction(rule)) {
      const sameConditionConcreteRules = enabledRules.filter(candidate =>
        candidate.id !== rule.id &&
        isConcreteAction(candidate) &&
        conditionKey(candidate) === conditionKey(rule),
      );
      if (sameConditionConcreteRules.length > 0) {
        warnings.push({
          id: 'v3-parallel-action-conflict',
          message: text('editor.analyzer.parallelActionConflict'),
          severity: 'warning',
        });
      }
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

export function applyRuleWarning(allRules: Rule[], warning: ScriptRuleWarning): void {
  if (!warning.applyAction?.addRule) return;
  const newRule = warning.applyAction.addRule;
  allRules.push({
    id: `aw_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    enabled: newRule.enabled,
    condition: cloneCondition(newRule.condition),
    action: cloneAction(newRule.action),
  });
}
