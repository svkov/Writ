import { beforeEach, describe, expect, it } from 'vitest';
import { roster } from '../core/roster';
import {
  canUnlock,
  describeSkillNode,
  getNode,
  getUnlockHint,
  getUnlockedSkills,
  isUnlocked,
  normalizeUnlockedNodes,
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
    expect(getUnlockHint('archer', SKILL_UNLOCK_KEYS.archerEnemyHpBelow35Condition))
      .toBe('Разблокируется: Точность ур.4');
  });

  it('строит человекочитаемый payoff без дублей и tech-id', () => {
    expect(describeSkillNode(getNode('archer_accuracy_1')!)).toEqual(['+2 Урон']);

    const paladinGuard = describeSkillNode(getNode('paladin_guard_1')!);
    expect(paladinGuard).toContain('🛡️ Прикрыть: Перехватывает следующий удар по самому слабому союзнику');
    expect(paladinGuard).toContain('Открывает команду редактора: использовать «Прикрыть»');
    expect(paladinGuard.join(' ')).not.toMatch(/action:|condition:|cover_ally/);

    const archerMark = describeSkillNode(getNode('archer_shadow_2')!);
    expect(archerMark.join(' ')).not.toMatch(/marked|condition:/);
    expect(archerMark).toContain('Открывает условие редактора: цель помечена');
  });

  it('задаёт depth/cost/prerequisite для Лиры до глубины 5', () => {
    expect(getNode('archer_accuracy_5')).toMatchObject({
      depth: 5,
      cost: { skillPoints: 1 },
      prerequisiteId: 'archer_accuracy_4',
    });
    expect(getNode('archer_shadow_4')).toMatchObject({
      grantsSkill: { id: 'pinning_shot' },
      unlocksAction: SKILL_UNLOCK_KEYS.archerPinningShotAction,
      appliesStatus: 'stun',
    });
  });

  it('canUnlock требует предыдущий depth-node той же ветки', () => {
    const archer = roster.getState('archer')!;
    archer.skillPoints = 5;

    expect(canUnlock(archer, 'archer_accuracy_3')).toBe(false);
    expect(roster.unlockSkillNode('archer', 'archer_accuracy_1')).toBe(true);
    expect(canUnlock(archer, 'archer_accuracy_3')).toBe(false);
    expect(roster.unlockSkillNode('archer', 'archer_accuracy_2')).toBe(true);
    expect(canUnlock(archer, 'archer_accuracy_3')).toBe(true);
  });

  it('depth-5 capstone меняет материализуемый skill fact из каталога', () => {
    const archer = roster.getState('archer')!;
    archer.skillPoints = 5;
    roster.unlockSkillNode('archer', 'archer_accuracy_1');
    roster.unlockSkillNode('archer', 'archer_accuracy_2');
    roster.unlockSkillNode('archer', 'archer_accuracy_3');
    expect(getUnlockedSkills('archer').find(skill => skill.id === 'piercing_shot')?.cooldown).toBe(8);

    roster.unlockSkillNode('archer', 'archer_accuracy_4');
    roster.unlockSkillNode('archer', 'archer_accuracy_5');
    expect(getUnlockedSkills('archer').find(skill => skill.id === 'piercing_shot')).toMatchObject({
      cooldown: 6,
      description: 'Быстрее перезаряжается и сильнее бьёт раненые цели',
    });
  });

  it('normalizer сохраняет known ids и выносит unknown ids в orphanedUnlockedNodes', () => {
    expect(normalizeUnlockedNodes('archer', [
      'archer_accuracy_1',
      'old_archer_mystery',
      'archer_accuracy_1',
      'zara_embers_1',
    ])).toEqual({
      unlockedNodes: ['archer_accuracy_1'],
      orphanedUnlockedNodes: ['old_archer_mystery', 'zara_embers_1'],
    });
  });
});
