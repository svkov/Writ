import { describe, expect, it } from 'vitest';
import { buildBattleSummary, type BattleSummary } from '../core/battleSummary';
import { getEquipmentItem } from '../core/equipment';
import {
  applyPostBattleRewardPlan,
  buildPostBattleRewardPlan,
  buildRewardSummaryViewModel,
  resolvePostBattleLoot,
  type LevelRewardDefinition,
  type RewardApplicationAdapter,
} from '../core/postBattleRewards';
import { CHARACTER_DEFS, type CharacterDef } from '../core/roster';

function battleSummaryFixture(
  overrides: Partial<Pick<BattleSummary, 'outcome' | 'levelId' | 'objectives'>> = {},
): BattleSummary {
  const outcome = overrides.outcome ?? 'victory';
  return buildBattleSummary({
    outcome,
    runMode: 'story',
    levelId: overrides.levelId ?? 2,
    nodeId: 's2',
    battleLabel: 'Дорога разбойников',
    skipped: false,
    elapsedSec: 42,
    partyHp: { current: 170, max: 200 },
    manualInputUsed: true,
    wonWithoutInput: false,
    objectives: overrides.objectives ?? [
      { id: 'healer_first', status: 'completed' },
      { id: 'precise_twice', status: 'failed' },
    ],
    entityStats: [{
      entityId: 'hero-archer',
      displayName: 'Лира',
      damageDealt: 120,
      healingDone: 0,
      damageReceived: 18,
      scriptFirings: 0,
      scriptSilences: 0,
    }],
    resultLabel: outcome === 'victory' ? 'Победа' : 'Поражение',
    replayAvailable: true,
    calculationTraces: [],
  });
}

function levelRewardFixture(overrides: Partial<LevelRewardDefinition> = {}): LevelRewardDefinition {
  return {
    levelId: overrides.levelId ?? 2,
    xpReward: overrides.xpReward ?? 100,
    essenceReward: overrides.essenceReward ?? 14,
    objectives: overrides.objectives ?? [
      {
        id: 'healer_first',
        description: 'Убей Лекаря первым',
        reward: { xpBonus: 40, essence: 5 },
        criterion: { type: 'first_enemy_kill', enemyName: 'Лекарь' },
      },
      {
        id: 'precise_twice',
        description: 'Используй Точный выстрел 2 раза',
        reward: { xpBonus: 30 },
        criterion: { type: 'skill_uses', skillId: 'precise_shot', count: 2 },
      },
    ],
    automationUnlockLevelId: overrides.automationUnlockLevelId,
  };
}

function createAdapter(options: {
  levelUpIds?: string[];
  unlockedChars?: CharacterDef[];
  unlockAutomation?: boolean;
} = {}) {
  const addedItems: string[] = [];
  const xpAwards: Array<{ charId: string; amount: number }> = [];
  const essenceAwards: number[] = [];
  const levelUpIds = new Set(options.levelUpIds ?? []);
  const progress = new Map<string, { level: number; xp: number; xpToNext: number }>([
    ['archer', { level: 1, xp: 10, xpToNext: 100 }],
    ['healer', { level: 1, xp: 0, xpToNext: 100 }],
    ['paladin', { level: 1, xp: 0, xpToNext: 100 }],
  ]);
  const adapter: RewardApplicationAdapter = {
    addEssence: (amount) => { essenceAwards.push(amount); },
    addXp: (charId, amount) => {
      xpAwards.push({ charId, amount });
      const current = progress.get(charId) ?? { level: 1, xp: 0, xpToNext: 100 };
      progress.set(charId, { ...current, xp: current.xp + amount });
      return levelUpIds.has(charId);
    },
    levelUp: (charId) => levelUpIds.has(charId)
      ? (() => {
        const current = progress.get(charId) ?? { level: 1, xp: 100, xpToNext: 100 };
        progress.set(charId, { level: 2, xp: Math.max(0, current.xp - current.xpToNext), xpToNext: 282 });
        return { newLevel: 2, hpGain: 15, atkGain: 1.5, defGain: 0.5 };
      })()
      : null,
    getCharacterDef: (charId) => CHARACTER_DEFS.find(def => def.id === charId) ?? null,
    getCharacterProgress: (charId) => progress.get(charId) ?? null,
    unlockAutomation: () => options.unlockAutomation ?? false,
    getToUnlock: () => options.unlockedChars ?? [],
    unlockCharacter: (charId) => { addedItems.push(`unlock:${charId}`); },
    addItem: (itemId) => {
      addedItems.push(itemId);
      return true;
    },
  };
  return { adapter, addedItems, xpAwards, essenceAwards };
}

describe('resolvePostBattleLoot', () => {
  it('автоматически выдаёт безвыборный дроп', () => {
    const item = getEquipmentItem('hunter_bow');
    expect(item).toBeTruthy();

    const resolution = resolvePostBattleLoot([item!]);

    expect(resolution.autoGrantedItems.map((entry) => entry.id)).toEqual(['hunter_bow']);
    expect(resolution.choiceItems).toEqual([]);
  });

  it('оставляет экран выбора только когда есть реальный выбор', () => {
    const first = getEquipmentItem('hunter_bow');
    const second = getEquipmentItem('leather_jerkin');
    expect(first).toBeTruthy();
    expect(second).toBeTruthy();

    const resolution = resolvePostBattleLoot([first!, second!]);

    expect(resolution.autoGrantedItems).toEqual([]);
    expect(resolution.choiceItems.map((entry) => entry.id)).toEqual(['hunter_bow', 'leather_jerkin']);
  });

  it('первый предмет выбора является безопасным default для основного CTA', () => {
    const first = getEquipmentItem('hunter_bow');
    const second = getEquipmentItem('leather_jerkin');

    const resolution = resolvePostBattleLoot([first!, second!]);

    expect(resolution.choiceItems[0]?.id).toBe('hunter_bow');
  });
});

describe('RewardSummaryViewModel pipeline', () => {
  it('считает objective XP/essence bonus из BattleSummary objectives', () => {
    const plan = buildPostBattleRewardPlan({
      battleSummary: battleSummaryFixture(),
      levelReward: levelRewardFixture(),
      profileSnapshot: { participantCharIds: ['archer'], automationUnlockedBefore: false },
    });

    expect(plan).toMatchObject({
      outcome: 'victory',
      runMode: 'story',
      levelId: 2,
      battleLabel: 'Дорога разбойников',
      elapsedSec: 42,
      replayAvailable: true,
    });
    expect(plan.rewards).toMatchObject({
      xp: 100,
      xpBonus: 40,
      xpTotal: 140,
      essence: 14,
      essenceBonus: 5,
      essenceTotal: 19,
    });
    expect(plan.objectives.map(row => [row.id, row.status, row.rewardText])).toEqual([
      ['healer_first', 'completed', '+40 XP · +5 эсс.'],
      ['precise_twice', 'failed', '+30 XP'],
    ]);
  });

  it('auto-grant single loot проходит через plan/result/view-model', () => {
    const item = getEquipmentItem('hunter_bow')!;
    const { adapter, addedItems } = createAdapter();
    const plan = buildPostBattleRewardPlan({
      battleSummary: battleSummaryFixture(),
      levelReward: levelRewardFixture(),
      profileSnapshot: { participantCharIds: ['archer'], automationUnlockedBefore: false },
      lootCandidates: [item],
    });

    const result = applyPostBattleRewardPlan(plan, adapter);
    const viewModel = buildRewardSummaryViewModel(plan, result, {
      primaryLabel: 'К следующему бою',
      summaryLines: [],
    });

    expect(addedItems).toContain('hunter_bow');
    expect(result.autoGrantedLootItems.map(entry => entry.id)).toEqual(['hunter_bow']);
    expect(viewModel.loot.mode).toBe('auto_granted');
    expect(viewModel.loot.grantedItems.map(entry => entry.id)).toEqual(['hunter_bow']);
    expect(viewModel.slides.map(slide => slide.id)).toEqual(['growth', 'loot', 'summary']);
  });

  it('real loot choice keeps the first item as safe default', () => {
    const first = getEquipmentItem('hunter_bow')!;
    const second = getEquipmentItem('leather_jerkin')!;
    const { adapter, addedItems } = createAdapter();
    const plan = buildPostBattleRewardPlan({
      battleSummary: battleSummaryFixture(),
      levelReward: levelRewardFixture(),
      profileSnapshot: { participantCharIds: ['archer'], automationUnlockedBefore: false },
      lootCandidates: [first, second],
    });

    const result = applyPostBattleRewardPlan(plan, adapter);
    const viewModel = buildRewardSummaryViewModel(plan, result, {
      primaryLabel: 'К следующему бою',
      summaryLines: [],
    });

    expect(addedItems).not.toContain('hunter_bow');
    expect(result.autoGrantedLootItems).toEqual([]);
    expect(viewModel.loot.mode).toBe('choice');
    expect(viewModel.loot.selectedItemId).toBe('hunter_bow');
    expect(viewModel.loot.choiceItems.map(entry => entry.id)).toEqual(['hunter_bow', 'leather_jerkin']);
    expect(viewModel.slides.find(slide => slide.id === 'loot')?.critical).toBe(true);
  });

  it('level-up summary comes from RewardApplicationResult', () => {
    const { adapter } = createAdapter({ levelUpIds: ['archer'] });
    const plan = buildPostBattleRewardPlan({
      battleSummary: battleSummaryFixture(),
      levelReward: levelRewardFixture(),
      profileSnapshot: { participantCharIds: ['archer'], automationUnlockedBefore: false },
    });

    const result = applyPostBattleRewardPlan(plan, adapter);
    const viewModel = buildRewardSummaryViewModel(plan, result, {
      primaryLabel: 'В мастерскую',
      summaryLines: [],
    });

    expect(result.levelUps).toHaveLength(1);
    expect(viewModel.growth.levelUpLines).toEqual([
      'Лира: Ур. 2 · +15 к здоровью · +1.5 к урону · +0.5 к защите · +1 очко умений',
    ]);
    expect(viewModel.growth.partyRows).toEqual([expect.objectContaining({
      characterId: 'archer',
      characterName: 'Лира',
      xpAwarded: 140,
      levelBefore: 1,
      levelAfter: 2,
      xpBefore: 10,
      xpAfter: 50,
      xpToNextBefore: 100,
      xpToNextAfter: 282,
    })]);
  });

  it('automation and new-character unlock summary comes from RewardApplicationResult', () => {
    const healer = CHARACTER_DEFS.find(def => def.id === 'healer')!;
    const { adapter, addedItems } = createAdapter({
      unlockAutomation: true,
      unlockedChars: [healer],
    });
    const plan = buildPostBattleRewardPlan({
      battleSummary: battleSummaryFixture({ levelId: 4 }),
      levelReward: levelRewardFixture({ levelId: 4, automationUnlockLevelId: 4 }),
      profileSnapshot: { participantCharIds: ['archer'], automationUnlockedBefore: false },
    });

    const result = applyPostBattleRewardPlan(plan, adapter);
    const viewModel = buildRewardSummaryViewModel(plan, result, {
      primaryLabel: 'К следующему бою',
      summaryLines: [],
    });

    expect(result.automationUnlocked).toBe(true);
    expect(addedItems).toContain('unlock:healer');
    expect(viewModel.growth.automationUnlockedText).toContain('можно выбрать «По скриптам»');
    expect(viewModel.growth.unlockedCharLines[0]).toContain('Фрея');
  });

  it('defeat creates zero rewards and retry CTA without mutating profile', () => {
    const { adapter, addedItems, xpAwards, essenceAwards } = createAdapter({ levelUpIds: ['archer'] });
    const plan = buildPostBattleRewardPlan({
      battleSummary: battleSummaryFixture({
        outcome: 'defeat',
        objectives: [{ id: 'healer_first', status: 'failed' }],
      }),
      levelReward: levelRewardFixture(),
      profileSnapshot: { participantCharIds: ['archer'], automationUnlockedBefore: false },
      lootCandidates: [getEquipmentItem('hunter_bow')!],
    });

    const result = applyPostBattleRewardPlan(plan, adapter);
    const viewModel = buildRewardSummaryViewModel(plan, result, {
      primaryLabel: 'Попробовать снова',
      summaryLines: ['Подсказка: Убей Лекаря первым!'],
    });

    expect(plan.rewards).toMatchObject({ xpTotal: 0, essenceTotal: 0 });
    expect(result).toMatchObject({ xpAwarded: 0, essenceAwarded: 0, levelUps: [] });
    expect(addedItems).toEqual([]);
    expect(xpAwards).toEqual([]);
    expect(essenceAwards).toEqual([]);
    expect(viewModel.primaryLabel).toBe('Попробовать снова');
    expect(viewModel.loot.mode).toBe('none');
    expect(viewModel.rewards.xpLine).toBe('XP: 0');
    expect(viewModel.slides.map(slide => slide.id)).toEqual(['growth', 'summary']);
  });
});
