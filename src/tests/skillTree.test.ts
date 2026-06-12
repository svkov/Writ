import { beforeEach, describe, expect, it } from 'vitest';
import { roster } from '../core/roster';
import {
  getNode,
  getUnlockHint,
  getUnlockedSkills,
  isUnlocked,
  SKILL_UNLOCK_KEYS,
} from '../core/skillTree';

describe('skillTree unlock helpers', () => {
  beforeEach(() => {
    roster.reset();
  });

  it('★-узлы несут метаданные разблокировок', () => {
    expect(getNode('archer_shadow_2')).toMatchObject({
      grantsSkill: { id: 'mark' },
      unlocksCondition: SKILL_UNLOCK_KEYS.archerMarkedCondition,
      appliesStatus: 'marked',
    });
    expect(getNode('healer_light_2')).toMatchObject({
      grantsSkill: { id: 'faith_shield' },
      unlocksCondition: SKILL_UNLOCK_KEYS.healerShieldCondition,
      appliesStatus: 'shield',
    });
  });

  it('isUnlocked и getUnlockedSkills отражают состояние персонажа', () => {
    const archer = roster.getState('archer');
    expect(archer).toBeTruthy();
    archer!.skillPoints = 2;

    expect(isUnlocked('archer', SKILL_UNLOCK_KEYS.archerMarkedCondition)).toBe(false);
    expect(getUnlockedSkills('archer')).toEqual([]);

    expect(roster.unlockSkillNode('archer', 'archer_shadow_1')).toBe(true);
    expect(roster.unlockSkillNode('archer', 'archer_shadow_2')).toBe(true);

    expect(isUnlocked('archer', SKILL_UNLOCK_KEYS.archerMarkedCondition)).toBe(true);
    expect(getUnlockedSkills('archer').map(skill => skill.id)).toContain('mark');
  });

  it('возвращает человекочитаемую подсказку для locked-опции', () => {
    expect(getUnlockHint('paladin', SKILL_UNLOCK_KEYS.paladinRalliedCondition))
      .toBe('Разблокируется: Командование ур.1');
  });
});
