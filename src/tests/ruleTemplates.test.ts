import { describe, expect, it } from 'vitest';
import { createBasicAttackScript, createFirstOrderAttackScript, createTemplateScript } from '../core/ruleTemplates';
import { isPriorityScript } from '../core/scriptEngine';

function idFactory() {
  let id = 0;
  return () => `test_${++id}`;
}

describe('rule templates', () => {
  it('создаёт базовый script без готового skill-rule preset', () => {
    const script = createBasicAttackScript(idFactory());
    expect(isPriorityScript(script)).toBe(true);
    expect(script.version).toBe(3);
    expect(script.rules).toHaveLength(1);
    expect(script.rules[0].action).toEqual({ type: 'attack', param: null });
    expect(script.rules[0].condition).toEqual({ subject: 'any_enemy', predicate: 'exists', param: null });
    expect(script.rules.some(rule => rule.action.type === 'use_skill')).toBe(false);
  });

  it('создаёт первый приказ как persisted v3 attack rule', () => {
    const script = createFirstOrderAttackScript(idFactory());
    expect(isPriorityScript(script)).toBe(true);
    if (!isPriorityScript(script)) throw new Error('expected priority script');
    expect(script.version).toBe(3);
    expect(script.targetPriorities).toEqual([
      expect.objectContaining({
        label: 'P1: любой враг',
        selector: { type: 'target_priority', value: 'any' },
      }),
    ]);
    expect(script.rules).toEqual([
      expect.objectContaining({
        label: 'Если враг жив -> атаковать',
        condition: { subject: 'any_enemy', predicate: 'exists', param: null },
        action: { type: 'attack', param: null },
      }),
    ]);
  });

  it('создаёт стартовый шаблон первого правила', () => {
    const script = createTemplateScript('starter_focus', 'archer', idFactory());
    expect(isPriorityScript(script)).toBe(true);
    expect(script).toEqual({
      version: 3,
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

  it('starter_focus: для healer использует её первый скилл (ally_heal), не precise_shot', () => {
    const script = createTemplateScript('starter_focus', 'healer', idFactory());
    expect(isPriorityScript(script)).toBe(true);
    if (!isPriorityScript(script)) throw new Error('expected priority script');
    const skillRule = script.rules.find(rule => rule.action.type === 'use_skill');
    expect(skillRule).toBeDefined();
    expect(skillRule!.action.param).toEqual({ type: 'skill_id', value: 'ally_heal' });
    expect(skillRule!.condition.param).toEqual({ type: 'skill_id', value: 'ally_heal' });
  });

  it('starter_focus: для paladin → taunt, для zara → ember_bolt, для kaios → frenzy_strike', () => {
    for (const [charId, expectedSkill] of [
      ['paladin', 'taunt'],
      ['zara', 'ember_bolt'],
      ['kaios', 'frenzy_strike'],
      ['grim', 'bone_guard'],
    ] as const) {
      const script = createTemplateScript('starter_focus', charId, idFactory());
      if (!isPriorityScript(script)) throw new Error(`expected priority script for ${charId}`);
      const skillRule = script.rules.find(rule => rule.action.type === 'use_skill');
      expect(skillRule!.action.param).toEqual({ type: 'skill_id', value: expectedSkill });
    }
  });

  it('starter_focus: для archer остаётся precise_shot (его первый скилл)', () => {
    const script = createTemplateScript('starter_focus', 'archer', idFactory());
    if (!isPriorityScript(script)) throw new Error('expected priority script for archer');
    const skillRule = script.rules.find(rule => rule.action.type === 'use_skill');
    expect(skillRule!.action.param).toEqual({ type: 'skill_id', value: 'precise_shot' });
  });

  it('starter_focus: для неизвестного героя fallback на precise_shot', () => {
    const script = createTemplateScript('starter_focus', 'unknown_hero', idFactory());
    if (!isPriorityScript(script)) throw new Error('expected priority script for unknown');
    const skillRule = script.rules.find(rule => rule.action.type === 'use_skill');
    expect(skillRule!.action.param).toEqual({ type: 'skill_id', value: 'precise_shot' });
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
