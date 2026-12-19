import { beforeEach, describe, expect, it } from 'vitest';
import { roster } from '../core/roster';
import {
  canUnlock,
  getBranchAscensionCost,
  getBranchAscensionStatus,
  describeSkillNode,
  getNode,
  getTree,
  getUnlockHint,
  getUnlockedSkills,
  isUnlocked,
  normalizeBranchAscension,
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
    expect(describeSkillNode(getNode('archer_accuracy_1')!)).toEqual(['+2 к урону']);

    const paladinGuard = describeSkillNode(getNode('paladin_guard_1')!);
    expect(paladinGuard).toContain('🛡️ Прикрыть: Перехватывает следующий удар по самому слабому союзнику');
    expect(paladinGuard).toContain('Новый приказ — применить «Прикрыть»');
    expect(paladinGuard.join(' ')).not.toMatch(/action:|condition:|cover_ally/);

    const archerMark = describeSkillNode(getNode('archer_shadow_2')!);
    expect(archerMark.join(' ')).not.toMatch(/marked|condition:/);
    expect(archerMark).toContain('Новое условие — цель помечена');

    const hex = describeSkillNode(getNode('grim_grave_3')!);
    expect(hex).toContain('Новый приказ — применить «Печать упадка»');
    expect(hex.join(' ')).not.toMatch(/action:|condition:|weakening_hex/);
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
      description: 'Игнорирует половину защиты. Наносит 165% урона при здоровье цели до 35% включительно, иначе 135%',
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

  it('normalizer сохраняет старые Chapter 2 узлы и сиротит чужие ids', () => {
    expect(normalizeUnlockedNodes('zara', [
      'zara_embers_1',
      'zara_embers_2',
      'old_zara_ember_cap',
      'kaios_rage_1',
    ])).toEqual({
      unlockedNodes: ['zara_embers_1', 'zara_embers_2'],
      orphanedUnlockedNodes: ['old_zara_ember_cap', 'kaios_rage_1'],
    });
  });

  it('задаёт Chapter 2 depth-5 каталоги для Зары, Кайоса и Грима', () => {
    expect(getNode('zara_control_5')).toMatchObject({
      depth: 5,
      prerequisiteId: 'zara_control_4',
    });
    expect(getNode('kaios_stalwart_5')).toMatchObject({
      depth: 5,
      prerequisiteId: 'kaios_stalwart_4',
    });
    expect(getNode('grim_bond_5')).toMatchObject({
      depth: 5,
      prerequisiteId: 'grim_bond_4',
    });
  });

  it('задаёт depth-5 progression для всех персонажей и веток', () => {
    for (const charId of ['archer', 'healer', 'paladin', 'zara', 'kaios', 'grim']) {
      const tree = getTree(charId);
      expect(tree, charId).toBeTruthy();
      for (const branch of tree!.branches) {
        const depths = branch.nodes.map(node => node.depth);
        expect(Math.max(...depths), `${charId}/${branch.id}`).toBe(5);
        expect(depths, `${charId}/${branch.id}`).toEqual([1, 2, 3, 4, 5]);
      }
    }
  });

  it('canUnlock блокирует пропуск depth 3/4 у Chapter 2 веток', () => {
    const zara = roster.getState('zara')!;
    zara.skillPoints = 5;
    expect(canUnlock(zara, 'zara_venom_5')).toBe(false);
    expect(roster.unlockSkillNode('zara', 'zara_venom_1')).toBe(true);
    expect(roster.unlockSkillNode('zara', 'zara_venom_2')).toBe(true);
    expect(canUnlock(zara, 'zara_venom_5')).toBe(false);
    expect(roster.unlockSkillNode('zara', 'zara_venom_3')).toBe(true);
    expect(roster.unlockSkillNode('zara', 'zara_venom_4')).toBe(true);
    expect(canUnlock(zara, 'zara_venom_5')).toBe(true);
  });

  it('Chapter 2 ★-узлы открывают documented active skill facts', () => {
    const zara = roster.getState('zara')!;
    zara.skillPoints = 5;
    roster.unlockSkillNode('zara', 'zara_venom_1');
    roster.unlockSkillNode('zara', 'zara_venom_2');
    expect(getUnlockedSkills('zara').map(skill => skill.id)).not.toContain('decay_bolt');
    roster.unlockSkillNode('zara', 'zara_venom_3');
    expect(getUnlockedSkills('zara').map(skill => skill.id)).toContain('decay_bolt');

    const grim = roster.getState('grim')!;
    grim.skillPoints = 4;
    roster.unlockSkillNode('grim', 'grim_bond_1');
    roster.unlockSkillNode('grim', 'grim_bond_2');
    expect(getUnlockedSkills('grim').map(skill => skill.id)).toContain('life_link');
  });

  it('Chapter 2 capstone меняет materialized skill fact without new runtime schema', () => {
    const kaios = roster.getState('kaios')!;
    kaios.skillPoints = 5;
    roster.unlockSkillNode('kaios', 'kaios_rage_1');
    roster.unlockSkillNode('kaios', 'kaios_rage_2');
    expect(getUnlockedSkills('kaios').find(skill => skill.id === 'blood_cleave')?.cooldown).toBe(9);

    roster.unlockSkillNode('kaios', 'kaios_rage_3');
    roster.unlockSkillNode('kaios', 'kaios_rage_4');
    roster.unlockSkillNode('kaios', 'kaios_rage_5');
    expect(getUnlockedSkills('kaios').find(skill => skill.id === 'blood_cleave')).toMatchObject({
      cooldown: 7,
      description: 'Наносит 150% урона, лечит Кайоса на четверть урона и восстанавливается на 2 с быстрее',
    });
  });

  it('Возвышение ветки доступно только после depth-5 capstone', () => {
    const archer = roster.getState('archer')!;
    archer.unlockedNodes = [
      'archer_accuracy_1',
      'archer_accuracy_2',
      'archer_accuracy_3',
      'archer_accuracy_4',
    ];

    expect(getBranchAscensionStatus(archer, 'accuracy', 500)).toMatchObject({
      step: 0,
      nextCost: 80,
      capstoneUnlocked: false,
      canPurchase: false,
      blockReason: 'capstone_locked',
    });

    archer.unlockedNodes.push('archer_accuracy_5');
    expect(getBranchAscensionStatus(archer, 'accuracy', 500)).toMatchObject({
      capstoneUnlocked: true,
      canPurchase: true,
      blockReason: null,
    });
  });

  it('Возвышение использует растущие цены и максимум 3 шага', () => {
    expect(getBranchAscensionCost(0)).toBe(80);
    expect(getBranchAscensionCost(1)).toBe(120);
    expect(getBranchAscensionCost(2)).toBe(180);
    expect(getBranchAscensionCost(3)).toBeNull();

    const archer = roster.getState('archer')!;
    archer.unlockedNodes = [
      'archer_accuracy_1',
      'archer_accuracy_2',
      'archer_accuracy_3',
      'archer_accuracy_4',
      'archer_accuracy_5',
    ];

    archer.branchAscension = { accuracy: 1 };
    expect(getBranchAscensionStatus(archer, 'accuracy', 500)).toMatchObject({
      step: 1,
      nextCost: 120,
      canPurchase: true,
    });

    archer.branchAscension = { accuracy: 3 };
    expect(getBranchAscensionStatus(archer, 'accuracy', 500)).toMatchObject({
      step: 3,
      nextCost: null,
      canPurchase: false,
      blockReason: 'maxed',
    });
  });

  it('Возвышение блокируется при нехватке Эссенции и нормализует старый профиль', () => {
    const archer = roster.getState('archer')!;
    archer.unlockedNodes = [
      'archer_accuracy_1',
      'archer_accuracy_2',
      'archer_accuracy_3',
      'archer_accuracy_4',
      'archer_accuracy_5',
    ];

    expect(getBranchAscensionStatus(archer, 'accuracy', 79)).toMatchObject({
      canPurchase: false,
      blockReason: 'insufficient_essence',
    });
    expect(normalizeBranchAscension('archer', {
      accuracy: 2,
      shadow: 99,
      volley: -1,
      unknown: 1,
    })).toEqual({
      accuracy: 2,
      shadow: 3,
    });
  });

  it('Возвышение описано для каждой ветки каждого героя', () => {
    for (const charId of ['archer', 'healer', 'paladin', 'zara', 'kaios', 'grim']) {
      const tree = getTree(charId)!;
      const state = roster.getState(charId)!;
      state.unlockedNodes = tree.branches.flatMap(branch => branch.nodes.map(node => node.id));

      for (const branch of tree.branches) {
        expect(getBranchAscensionStatus(state, branch.id, 500), `${charId}:${branch.id}`).toMatchObject({
          branchId: branch.id,
          capstoneUnlocked: true,
          nextCost: 80,
          canPurchase: true,
        });
      }
    }
  });
});
