import { describe, expect, it } from 'vitest';
import { createTemplateScript } from '../core/ruleTemplates';
import { isPriorityScript } from '../core/scriptEngine';

function idFactory() {
  let id = 0;
  return () => `test_${++id}`;
}

describe('rule templates', () => {
  it('создаёт стартовый шаблон первого правила', () => {
    const script = createTemplateScript('starter_focus', 'archer', idFactory());
    expect(isPriorityScript(script)).toBe(true);
    expect(script).toEqual({
      version: 2,
      targetPriorities: [
        expect.objectContaining({
          label: 'P1: Лекарь',
          selector: { type: 'enemy_class', value: 'support' },
        }),
        expect.objectContaining({
          label: 'P2: любой враг',
          selector: { type: 'target_priority', value: 'any' },
        }),
      ],
      rules: [
        expect.objectContaining({
          label: 'Если приём готов -> использовать приём',
          action: { type: 'use_skill', param: { type: 'skill_id', value: 'precise_shot' } },
        }),
        expect.objectContaining({
          label: 'Атаковать приоритетную цель',
          action: { type: 'attack', param: null },
        }),
      ],
    });
  });

  it('создаёт правило на каждый скилл персонажа', () => {
    const script = createTemplateScript('skill_rotation', 'archer', idFactory());
    expect(isPriorityScript(script)).toBe(true);
    expect(script.rules.map(rule => rule.action.param)).toEqual([
      { type: 'skill_id', value: 'precise_shot' },
      { type: 'skill_id', value: 'volley' },
    ]);
    expect(new Set(script.rules.map(rule => rule.id)).size).toBe(script.rules.length);
  });

  it('создаёт фокус по минимальному HP', () => {
    const script = createTemplateScript('focus_weakest', 'healer', idFactory());
    expect(isPriorityScript(script)).toBe(true);
    if (!isPriorityScript(script)) throw new Error('expected priority script');
    expect(script.targetPriorities[0]).toMatchObject({
      selector: { type: 'target_priority', value: 'lowest_hp' },
    });
  });

  it('создаёт независимые правила антихилера', () => {
    const first = createTemplateScript('anti_healer', 'paladin', idFactory());
    const second = createTemplateScript('anti_healer', 'paladin', idFactory());
    expect(isPriorityScript(first) && isPriorityScript(second)).toBe(true);
    if (!isPriorityScript(first) || !isPriorityScript(second)) throw new Error('expected priority scripts');
    first.targetPriorities[0].selector = { type: 'target_priority', value: 'any' };
    expect(second.targetPriorities[0].selector).toEqual({ type: 'enemy_class', value: 'support' });
  });
});
