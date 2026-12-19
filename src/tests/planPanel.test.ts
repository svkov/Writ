import { describe, expect, it } from 'vitest';
import type { CharacterScript, Rule, TargetPriorityRule } from '../core/scriptEngine';
import { promoteTarget } from '../edition/planPanel';

const attack: Rule = {
  id: 'plan_1', enabled: true,
  condition: { subject: 'current_enemy', predicate: 'exists', param: null },
  action: { type: 'attack', param: null },
};
const guard: TargetPriorityRule = {
  id: 'guard', enabled: true, selector: { type: 'enemy_name', value: 'Страж' },
};
const fallback: TargetPriorityRule = {
  id: 'any', enabled: true, selector: { type: 'target_priority', value: 'any' },
};

describe('Быстрый выбор цели при подготовке', () => {
  it.each([2, 3] as const)('сохраняет версию %i, действия и остальные приоритеты', version => {
    const script = { version, targetPriorities: [guard, fallback], rules: [attack] } satisfies CharacterScript;
    const next = promoteTarget(script, 'Лекарь 2')!;
    expect(next.version).toBe(version);
    expect(next.rules).toEqual([attack]);
    expect(next.targetPriorities[0].id).not.toBe(attack.id);
    expect(next.targetPriorities[0].selector).toEqual({ type: 'enemy_name', value: 'Лекарь 2' });
    expect(next.targetPriorities.slice(1)).toEqual([guard, fallback]);
    expect(script.targetPriorities).toEqual([guard, fallback]);
    expect(promoteTarget(next, 'Лекарь 2')).toEqual(next);
  });

  it('поднимает существующий приоритет без дублей и сохраняет идентификатор', () => {
    const script: CharacterScript = {
      version: 3, rules: [attack],
      targetPriorities: [fallback, { ...guard, enabled: false }, { ...guard, id: 'copy' }],
    };
    expect(promoteTarget(script, 'Страж')?.targetPriorities).toEqual([guard, fallback]);
    expect(script.targetPriorities[1].enabled).toBe(false);
  });

  it('не удаляет условные смены цели даже в отключённых правилах', () => {
    const change: Rule = {
      ...attack, id: 'change', enabled: false,
      action: { type: 'switch_target', param: { type: 'enemy_class', value: 'support' } },
    };
    expect(promoteTarget([change, attack], 'Страж')).toBeNull();
    expect(promoteTarget({ version: 1, rules: [attack, change] }, 'Страж')).toBeNull();
    expect(promoteTarget([attack], 'Страж')?.version).toBe(2);
  });
});
