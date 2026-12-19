import { describe, expect, it } from 'vitest';
import {
  analyzeRule,
  applyRuleSuggestion,
  applyRuleWarning,
  isSkillReadyUseSkillRule,
} from '../core/scriptRuleAnalyzer';
import type { Rule, SkillDef } from '../core/scriptEngine';

function rule(overrides: Partial<Rule> = {}): Rule {
  return {
    id: 'r1',
    enabled: true,
    condition: { subject: 'current_enemy', predicate: 'exists', param: null },
    action: { type: 'wait', param: null },
    ...overrides,
  };
}

const healerSkills: SkillDef[] = [
  { id: 'ally_heal', name: 'Лечение', icon: '+', cooldown: 4, description: 'Лечит союзника с наименьшим HP' },
  { id: 'faith_shield', name: 'Щит веры', icon: '*', cooldown: 10, description: 'Даёт союзнику щит' },
];

describe('scriptRuleAnalyzer', () => {
  it('skill ready -> suggests matching use skill action', () => {
    const tested = rule({
      condition: { subject: 'skill', predicate: 'is_ready', param: { type: 'skill_id', value: 'precise_shot' } },
      action: { type: 'attack', param: null },
    });

    const analysis = analyzeRule(tested, { charId: 'archer' });
    const suggestion = analysis.suggestions.find(item => item.kind === 'set_use_skill_action');

    expect(suggestion?.id).toBe('use-ready-skill-precise_shot');
    applyRuleSuggestion(tested, suggestion!);
    expect(tested.action).toEqual({ type: 'use_skill', param: { type: 'skill_id', value: 'precise_shot' } });
    expect(isSkillReadyUseSkillRule(tested)).toBe(true);
  });

  it('use skill -> suggests ready condition before the action', () => {
    const tested = rule({
      condition: { subject: 'current_enemy', predicate: 'exists', param: null },
      action: { type: 'use_skill', param: { type: 'skill_id', value: 'volley' } },
    });

    const analysis = analyzeRule(tested, { charId: 'archer' });
    const suggestion = analysis.suggestions.find(item => item.kind === 'add_ready_condition');

    expect(suggestion?.id).toBe('ready-condition-volley');
    applyRuleSuggestion(tested, suggestion!);
    expect(tested.conditions).toEqual([
      { subject: 'skill', predicate: 'is_ready', param: { type: 'skill_id', value: 'volley' } },
      { subject: 'current_enemy', predicate: 'exists', param: null },
    ]);
  });

  it('Freya ally low HP condition suggests heal and shield actions when available', () => {
    const tested = rule({
      condition: { subject: 'ally', predicate: 'hp_below', param: { type: 'percentage', value: 50 } },
      action: { type: 'wait', param: null },
    });

    const analysis = analyzeRule(tested, { charId: 'healer', skills: healerSkills });

    expect(analysis.suggestions.map(item => item.id)).toEqual([
      'support-skill-ally_heal',
      'support-skill-faith_shield',
    ]);
  });

  it('warns when rule uses a skill unavailable to this hero', () => {
    const tested = rule({
      condition: { subject: 'skill', predicate: 'is_ready', param: { type: 'skill_id', value: 'ally_heal' } },
      action: { type: 'use_skill', param: { type: 'skill_id', value: 'ally_heal' } },
    });

    const analysis = analyzeRule(tested, { charId: 'archer' });

    expect(analysis.impossibleReasons).toEqual(['Герой не владеет приёмом «Лечение».']);
    expect(analysis.warnings.every(warning => warning.severity === 'error')).toBe(true);
  });

  it('warns about v3 use_skill without ready condition', () => {
    const tested = rule({
      action: { type: 'use_skill', param: { type: 'skill_id', value: 'precise_shot' } },
    });

    const analysis = analyzeRule(tested, { charId: 'archer', scriptVersion: 3, allRules: [tested] });

    expect(analysis.warnings.map(warning => warning.id)).toContain('v3-use-skill-without-ready-precise_shot');
  });

  it('warns about switch_target in v3', () => {
    const tested = rule({
      action: { type: 'switch_target', param: { type: 'target_priority', value: 'lowest_hp' } },
    });

    const analysis = analyzeRule(tested, { charId: 'archer', scriptVersion: 3, allRules: [tested] });

    expect(analysis.warnings.map(warning => warning.id)).toContain('v3-switch-target');
  });

  it('warns about v3 same-condition active action conflicts', () => {
    const first = rule({ id: 'r1', action: { type: 'attack', param: null } });
    const second = rule({ id: 'r2', action: { type: 'use_skill', param: { type: 'skill_id', value: 'precise_shot' } } });

    const analysis = analyzeRule(first, { charId: 'archer', scriptVersion: 3, allRules: [first, second] });

    expect(analysis.warnings.map(warning => warning.id)).toContain('v3-parallel-action-conflict');
  });

  it('warns when v3 script lacks attack fallback', () => {
    const tested = rule({
      action: { type: 'use_skill', param: { type: 'skill_id', value: 'precise_shot' } },
    });

    const analysis = analyzeRule(tested, { charId: 'archer', scriptVersion: 3, allRules: [tested] });

    expect(analysis.warnings.map(warning => warning.id)).toContain('v3-missing-attack-fallback');
  });

  it('v3-missing-attack-fallback warning carries applyLabel and applyAction', () => {
    const tested = rule({
      action: { type: 'use_skill', param: { type: 'skill_id', value: 'precise_shot' } },
    });

    const analysis = analyzeRule(tested, { charId: 'archer', scriptVersion: 3, allRules: [tested] });

    const warning = analysis.warnings.find(item => item.id === 'v3-missing-attack-fallback');
    expect(warning?.applyLabel).toBe('Атаковать любого врага');
    expect(warning?.applyAction?.addRule).toEqual({
      enabled: true,
      condition: { subject: 'any_enemy', predicate: 'exists', param: null },
      action: { type: 'attack', param: null },
    });
  });

  it('applyRuleWarning adds fallback rule to allRules', () => {
    const tested = rule({
      action: { type: 'use_skill', param: { type: 'skill_id', value: 'precise_shot' } },
    });
    const allRules = [tested];

    const analysis = analyzeRule(tested, { charId: 'archer', scriptVersion: 3, allRules });
    const warning = analysis.warnings.find(item => item.id === 'v3-missing-attack-fallback')!;

    applyRuleWarning(allRules, warning);
    expect(allRules).toHaveLength(2);
    const added = allRules[1];
    expect(added.enabled).toBe(true);
    expect(added.condition).toEqual({ subject: 'any_enemy', predicate: 'exists', param: null });
    expect(added.action).toEqual({ type: 'attack', param: null });
  });

  it('default rule any_enemy exists -> attack suppresses v3-missing-attack-fallback', () => {
    const skillRule = rule({
      id: 'r1',
      action: { type: 'use_skill', param: { type: 'skill_id', value: 'precise_shot' } },
    });
    const fallbackRule = rule({
      id: 'r2',
      condition: { subject: 'any_enemy', predicate: 'exists', param: null },
      action: { type: 'attack', param: null },
    });
    const allRules = [skillRule, fallbackRule];

    const analysis = analyzeRule(skillRule, { charId: 'archer', scriptVersion: 3, allRules });

    expect(analysis.warnings.map(warning => warning.id)).not.toContain('v3-missing-attack-fallback');
  });

  it('suggests replacing occupied use_skill action when condition targets a different skill', () => {
    const tested = rule({
      condition: { subject: 'skill', predicate: 'is_ready', param: { type: 'skill_id', value: 'volley' } },
      action: { type: 'use_skill', param: { type: 'skill_id', value: 'precise_shot' } },
    });

    const analysis = analyzeRule(tested, { charId: 'archer' });
    const suggestion = analysis.suggestions.find(item => item.kind === 'set_use_skill_action');

    expect(suggestion?.id).toBe('use-ready-skill-volley');
    expect(suggestion?.applyLabel).toBe('Использовать Залп');
    applyRuleSuggestion(tested, suggestion!);
    expect(tested.action).toEqual({ type: 'use_skill', param: { type: 'skill_id', value: 'volley' } });
  });

  it('warns when any_enemy condition tries to drive action target without P1/P2', () => {
    const tested = rule({
      condition: { subject: 'any_enemy', predicate: 'has_class', param: { type: 'enemy_class', value: 'support' } },
      action: { type: 'attack', param: null },
    });

    const analysis = analyzeRule(tested, { charId: 'archer', scriptVersion: 3, allRules: [tested], targetPriorities: [] });

    expect(analysis.warnings.map(warning => warning.id)).toContain('v3-any-enemy-needs-priority');
  });
});
