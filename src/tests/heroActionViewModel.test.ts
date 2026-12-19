import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildHeroActionViewModel,
  buildHeroStartingActions,
} from '../core/heroActionViewModel';
import { roster } from '../core/roster';

beforeEach(() => {
  roster.reset();
});

describe('hero action view-model', () => {
  it('shows basic attack and base skills without technical ids', () => {
    const model = buildHeroActionViewModel('archer');

    expect(model.actions.map(action => action.name)).toEqual([
      'Обычная атака',
      'Точный выстрел',
      'Залп',
    ]);
    expect(model.actions.map(action => `${action.name} ${action.description}`).join(' ')).not.toContain('precise_shot');
  });

  it('shows recruit starting actions before purchase', () => {
    const actions = buildHeroStartingActions('zara');

    expect(actions.map(action => action.name)).toEqual([
      'Обычная атака',
      'Ядовитый болт',
    ]);
    expect(roster.getState('zara')?.unlocked).toBe(false);
  });

  it('includes tree-granted active skills after unlock', () => {
    const state = roster.getState('archer')!;
    state.skillPoints = 5;
    expect(roster.unlockSkillNode('archer', 'archer_volley_1')).toBe(true);
    expect(roster.unlockSkillNode('archer', 'archer_volley_2')).toBe(true);
    expect(roster.unlockSkillNode('archer', 'archer_shadow_1')).toBe(true);
    expect(roster.unlockSkillNode('archer', 'archer_shadow_2')).toBe(true);
    expect(roster.unlockSkillNode('archer', 'archer_shadow_3')).toBe(true);
    state.skillPoints += 1;
    expect(roster.unlockSkillNode('archer', 'archer_shadow_4')).toBe(true);

    const model = buildHeroActionViewModel('archer');

    expect(model.actions.map(action => action.name)).toContain('Осколки');
    expect(model.actions.map(action => action.name)).toContain('Прижать');
    expect(model.actions.map(action => action.name)).not.toContain('shrapnel');
    expect(model.actions.map(action => action.name)).not.toContain('pinning_shot');
  });

  it('renders passive attribute effects as attributes, not raw node ids', () => {
    const state = roster.getState('archer')!;
    state.skillPoints = 1;
    expect(roster.unlockSkillNode('archer', 'archer_accuracy_1')).toBe(true);

    const model = buildHeroActionViewModel('archer');
    const attributeEffects = model.passiveEffects.filter(effect => effect.kind === 'attribute');

    expect(attributeEffects.map(effect => effect.label)).toContain('+2 к урону');
    expect(attributeEffects.map(effect => effect.label).join(' ')).not.toContain('archer_accuracy_1');
  });
});
