import { describe, expect, it } from 'vitest';
import {
  analyzeRule,
  applyRuleSuggestion,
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

    expect(analysis.impossibleReasons).toEqual(['Лечение недоступен этому герою.']);
    expect(analysis.warnings.every(warning => warning.severity === 'error')).toBe(true);
  });
});
