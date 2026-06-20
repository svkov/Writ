import { describe, expect, it } from 'vitest';
import { createTemplateRules } from '../core/ruleTemplates';

function idFactory() {
  let id = 0;
  return () => `test_${++id}`;
}

describe('rule templates', () => {
  it('создаёт стартовый шаблон первого правила', () => {
    expect(createTemplateRules('starter_focus', 'archer', idFactory())).toEqual([
      expect.objectContaining({
        label: 'Если есть Лекарь -> выбрать Лекаря',
        action: { type: 'switch_target', param: { type: 'enemy_class', value: 'support' } },
      }),
      expect.objectContaining({
        label: 'Если приём готов -> использовать приём',
        action: { type: 'use_skill', param: { type: 'skill_id', value: 'precise_shot' } },
      }),
      expect.objectContaining({
        label: 'Атаковать текущего врага',
        action: { type: 'attack', param: null },
      }),
    ]);
  });

  it('создаёт правило на каждый скилл персонажа', () => {
    const rules = createTemplateRules('skill_rotation', 'archer', idFactory());
    expect(rules.map(rule => rule.action.param)).toEqual([
      { type: 'skill_id', value: 'precise_shot' },
      { type: 'skill_id', value: 'volley' },
    ]);
    expect(new Set(rules.map(rule => rule.id)).size).toBe(rules.length);
  });

  it('создаёт фокус по минимальному HP', () => {
    expect(createTemplateRules('focus_weakest', 'healer', idFactory())[0]).toMatchObject({
      condition: { subject: 'any_enemy', predicate: 'exists' },
      action: { type: 'switch_target', param: { type: 'target_priority', value: 'lowest_hp' } },
    });
  });

  it('создаёт независимые правила антихилера', () => {
    const first = createTemplateRules('anti_healer', 'paladin', idFactory());
    const second = createTemplateRules('anti_healer', 'paladin', idFactory());
    first[0].condition.subject = 'self';
    expect(second[0].condition.subject).toBe('any_enemy');
  });
});
