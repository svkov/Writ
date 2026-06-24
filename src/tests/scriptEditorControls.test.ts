import { describe, expect, it } from 'vitest';
import { autogrowUseSkillActionFromCondition } from '../ui/scriptEditorControls';
import type { Rule } from '../core/scriptEngine';

function makeRule(overrides: Partial<Rule> = {}): Rule {
  return {
    id: 'rule',
    enabled: true,
    condition: { subject: 'current_enemy', predicate: 'exists', param: null },
    action: { type: 'attack', param: null },
    ...overrides,
  };
}

describe('script editor controls', () => {
  it('autogrows matching use_skill action from skill ready condition', () => {
    const rule = makeRule({
      condition: { subject: 'skill', predicate: 'is_ready', param: { type: 'skill_id', value: 'precise_shot' } },
    });

    expect(autogrowUseSkillActionFromCondition(rule)).toBe(true);
    expect(rule.action).toEqual({ type: 'use_skill', param: { type: 'skill_id', value: 'precise_shot' } });
  });

  it('does not mutate the condition when action changes later', () => {
    const rule = makeRule({
      condition: { subject: 'skill', predicate: 'is_ready', param: { type: 'skill_id', value: 'precise_shot' } },
    });

    autogrowUseSkillActionFromCondition(rule);
    rule.action = { type: 'wait', param: null };

    expect(rule.condition).toEqual({
      subject: 'skill',
      predicate: 'is_ready',
      param: { type: 'skill_id', value: 'precise_shot' },
    });
  });

  it('does not override a different explicit skill action', () => {
    const rule = makeRule({
      condition: { subject: 'skill', predicate: 'is_ready', param: { type: 'skill_id', value: 'precise_shot' } },
      action: { type: 'use_skill', param: { type: 'skill_id', value: 'volley' } },
    });

    expect(autogrowUseSkillActionFromCondition(rule)).toBe(false);
    expect(rule.action).toEqual({ type: 'use_skill', param: { type: 'skill_id', value: 'volley' } });
  });
});
