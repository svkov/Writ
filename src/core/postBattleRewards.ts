import type { EquipmentItem } from './equipment';
import type { BattleSummary } from './battleSummary';
import type { EntityBattleStats, LevelObjective, ObjectiveStatus } from './combatStats';
import type { CharacterDef } from './roster';

interface PostBattleLootResolution {
  autoGrantedItems: EquipmentItem[];
  choiceItems: EquipmentItem[];
}

export interface LevelRewardDefinition {
  levelId: number;
  xpReward: number;
  essenceReward: number;
  objectives: readonly LevelObjective[];
  automationUnlockLevelId?: number;
}

interface PostBattleProfileSnapshot {
  participantCharIds: readonly string[];
  automationUnlockedBefore: boolean;
}

interface PostBattleObjectiveRewardRow {
  id: string;
  description: string;
  status: ObjectiveStatus;
  xpBonus: number;
  essenceBonus: number;
  rewardText: string;
}

export interface PostBattleRewardPlan {
  outcome: BattleSummary['outcome'];
  runMode: BattleSummary['runMode'];
  levelId: number;
  battleLabel: string;
  elapsedSec: number;
  partyHp: BattleSummary['partyHp'];
  skipped: boolean;
  wonWithoutInput: boolean;
  replayAvailable: boolean;
  objectives: PostBattleObjectiveRewardRow[];
  rewards: {
    xp: number;
    xpBonus: number;
    xpTotal: number;
    essence: number;
    essenceBonus: number;
    essenceTotal: number;
  };
  loot: {
    autoGrantedItems: EquipmentItem[];
    choiceItems: EquipmentItem[];
    defaultChoiceItemId: string | null;
  };
  profile: PostBattleProfileSnapshot;
  unlocks: {
    automationUnlockLevelId: number | null;
  };
  stats: EntityBattleStats[];
}

interface RewardLevelUpSummary {
  characterId: string;
  characterName: string;
  newLevel: number;
  hpGain: number;
  atkGain: number;
  defGain: number;
  text: string;
}

export interface RewardApplicationResult {
  xpAwarded: number;
  essenceAwarded: number;
  autoGrantedLootItems: EquipmentItem[];
  selectedLootItemId: string | null;
  levelUps: RewardLevelUpSummary[];
  automationUnlocked: boolean;
  unlockedChars: CharacterDef[];
}

export interface RewardApplicationAdapter {
  addEssence(amount: number): void;
  addXp(charId: string, amount: number): boolean;
  levelUp(charId: string): { newLevel: number; hpGain: number; atkGain: number; defGain: number } | null;
  getCharacterDef(charId: string): CharacterDef | null;
  unlockAutomation(): boolean;
  getToUnlock(levelId: number): CharacterDef[];
  unlockCharacter(charId: string): void;
  addItem(itemId: string): boolean;
}

export interface RewardSummaryViewModel {
  outcome: BattleSummary['outcome'];
  battleLabel: string;
  elapsedSec: number;
  partyHp: BattleSummary['partyHp'];
  primaryLabel: string;
  summaryLines: string[];
  stats: EntityBattleStats[];
  replayAvailable: boolean;
  celebration?: {
    title: string;
    body: string;
  };
  rewards: {
    xpLine: string;
    essenceLine: string;
  };
  growth: {
    hasEntries: boolean;
    emptyText: string;
    automationUnlockedText: string | null;
    levelUpLines: string[];
    unlockedCharLines: string[];
  };
  loot: {
    mode: 'none' | 'auto_granted' | 'choice';
    grantedItems: EquipmentItem[];
    choiceItems: EquipmentItem[];
    selectedItemId: string | null;
    emptyText: string;
    choiceHint: string;
  };
  objectives: {
    rows: PostBattleObjectiveRewardRow[];
    emptyText: string;
  };
  nextStep: {
    label: string;
    description: string;
    ctaText: string;
  };
}

interface RewardSummaryFlow {
  primaryLabel: string;
  summaryLines: readonly string[];
  nextStep?: {
    label: string;
    description: string;
  };
  celebration?: {
    title: string;
    body: string;
  };
}

export function resolvePostBattleLoot(items: EquipmentItem[]): PostBattleLootResolution {
  if (items.length <= 1) {
    return {
      autoGrantedItems: [...items],
      choiceItems: [],
    };
  }

  return {
    autoGrantedItems: [],
    choiceItems: [...items],
  };
}

function objectiveStatusById(summary: BattleSummary): Map<string, ObjectiveStatus> {
  return new Map(summary.objectives.map(objective => [objective.id, objective.status]));
}

function formatObjectiveReward(xpBonus: number, essenceBonus: number): string {
  const rewardBits: string[] = [];
  if (xpBonus > 0) rewardBits.push(`+${xpBonus} XP`);
  if (essenceBonus > 0) rewardBits.push(`+${essenceBonus} эсс.`);
  return rewardBits.join(' · ') || '—';
}

function formatLevelUpText(levelUp: Omit<RewardLevelUpSummary, 'text'>): string {
  return `Ур. ${levelUp.newLevel} · +${levelUp.hpGain} Здоровье · +${levelUp.atkGain} Урон · +${levelUp.defGain} Защита · +1 очко скиллов`;
}

function formatUnlockText(def: CharacterDef): string {
  return `${def.name} · ${def.passiveName}: ${def.passiveDesc}`;
}

export function buildPostBattleRewardPlan(input: {
  battleSummary: BattleSummary;
  levelReward: LevelRewardDefinition;
  profileSnapshot: PostBattleProfileSnapshot;
  lootCandidates?: readonly EquipmentItem[];
}): PostBattleRewardPlan {
  const { battleSummary, levelReward, profileSnapshot } = input;
  const lootResolution = resolvePostBattleLoot([...(input.lootCandidates ?? [])]);
  const statusById = objectiveStatusById(battleSummary);
  const objectives = levelReward.objectives.map((objective) => {
    const xpBonus = objective.reward.xpBonus ?? 0;
    const essenceBonus = objective.reward.essence ?? 0;
    return {
      id: objective.id,
      description: objective.description,
      status: statusById.get(objective.id) ?? (battleSummary.outcome === 'victory' ? 'pending' : 'failed'),
      xpBonus,
      essenceBonus,
      rewardText: formatObjectiveReward(xpBonus, essenceBonus),
    };
  });
  const completedObjectives = objectives.filter(objective => objective.status === 'completed');
  const xpBonus = battleSummary.outcome === 'victory'
    ? completedObjectives.reduce((sum, objective) => sum + objective.xpBonus, 0)
    : 0;
  const essenceBonus = battleSummary.outcome === 'victory'
    ? completedObjectives.reduce((sum, objective) => sum + objective.essenceBonus, 0)
    : 0;
  const xp = battleSummary.outcome === 'victory' ? levelReward.xpReward : 0;
  const essence = battleSummary.outcome === 'victory' ? levelReward.essenceReward : 0;

  return {
    outcome: battleSummary.outcome,
    runMode: battleSummary.runMode,
    levelId: battleSummary.levelId,
    battleLabel: battleSummary.battleLabel,
    elapsedSec: battleSummary.elapsedSec,
    partyHp: { ...battleSummary.partyHp },
    skipped: battleSummary.skipped,
    wonWithoutInput: battleSummary.wonWithoutInput,
    replayAvailable: battleSummary.replayAvailable,
    objectives,
    rewards: {
      xp,
      xpBonus,
      xpTotal: xp + xpBonus,
      essence,
      essenceBonus,
      essenceTotal: essence + essenceBonus,
    },
    loot: {
      autoGrantedItems: [...lootResolution.autoGrantedItems],
      choiceItems: [...lootResolution.choiceItems],
      defaultChoiceItemId: lootResolution.choiceItems[0]?.id ?? null,
    },
    profile: {
      participantCharIds: [...profileSnapshot.participantCharIds],
      automationUnlockedBefore: profileSnapshot.automationUnlockedBefore,
    },
    unlocks: {
      automationUnlockLevelId: levelReward.automationUnlockLevelId ?? null,
    },
    stats: battleSummary.entityStats.map(stat => ({ ...stat })),
  };
}

export function applyPostBattleRewardPlan(
  plan: PostBattleRewardPlan,
  adapter: RewardApplicationAdapter,
): RewardApplicationResult {
  if (plan.outcome !== 'victory') {
    return {
      xpAwarded: 0,
      essenceAwarded: 0,
      autoGrantedLootItems: [],
      selectedLootItemId: null,
      levelUps: [],
      automationUnlocked: false,
      unlockedChars: [],
    };
  }

  plan.loot.autoGrantedItems.forEach(item => adapter.addItem(item.id));
  adapter.addEssence(plan.rewards.essenceTotal);

  const leveledUpIds: string[] = [];
  for (const charId of plan.profile.participantCharIds) {
    if (adapter.addXp(charId, plan.rewards.xpTotal)) {
      leveledUpIds.push(charId);
    }
  }

  const levelUps = leveledUpIds.flatMap((charId): RewardLevelUpSummary[] => {
    const result = adapter.levelUp(charId);
    const charDef = adapter.getCharacterDef(charId);
    if (!result || !charDef) return [];
    const levelUp = {
      characterId: charId,
      characterName: charDef.name,
      newLevel: result.newLevel,
      hpGain: Math.round(result.hpGain * 10) / 10,
      atkGain: Math.round(result.atkGain * 10) / 10,
      defGain: Math.round(result.defGain * 10) / 10,
    };
    return [{ ...levelUp, text: formatLevelUpText(levelUp) }];
  });

  const automationUnlocked = plan.unlocks.automationUnlockLevelId === plan.levelId
    && adapter.unlockAutomation();
  const unlockedChars = adapter.getToUnlock(plan.levelId);
  unlockedChars.forEach(charDef => adapter.unlockCharacter(charDef.id));

  return {
    xpAwarded: plan.rewards.xpTotal,
    essenceAwarded: plan.rewards.essenceTotal,
    autoGrantedLootItems: [...plan.loot.autoGrantedItems],
    selectedLootItemId: null,
    levelUps,
    automationUnlocked,
    unlockedChars,
  };
}

export function buildRewardSummaryViewModel(
  plan: PostBattleRewardPlan,
  application: RewardApplicationResult,
  flow: RewardSummaryFlow,
): RewardSummaryViewModel {
  const hasGrowth = application.levelUps.length > 0
    || application.unlockedChars.length > 0
    || application.automationUnlocked;
  const lootMode = plan.loot.choiceItems.length > 0
    ? 'choice'
    : application.autoGrantedLootItems.length > 0
      ? 'auto_granted'
      : 'none';

  return {
    outcome: plan.outcome,
    battleLabel: plan.battleLabel,
    elapsedSec: plan.elapsedSec,
    partyHp: { ...plan.partyHp },
    primaryLabel: flow.primaryLabel,
    summaryLines: [...flow.summaryLines],
    stats: plan.stats.map(stat => ({ ...stat })),
    replayAvailable: plan.replayAvailable,
    celebration: flow.celebration ? { ...flow.celebration } : undefined,
    rewards: {
      xpLine: `XP: ${plan.rewards.xp}${plan.rewards.xpBonus > 0 ? ` (+${plan.rewards.xpBonus} за задачи)` : ''}`,
      essenceLine: `Эссенция: ${plan.rewards.essence}${plan.rewards.essenceBonus > 0 ? ` (+${plan.rewards.essenceBonus} за задачи)` : ''}`,
    },
    growth: {
      hasEntries: hasGrowth,
      emptyText: plan.outcome === 'victory'
        ? 'Новых уровней или открытий после боя не было.'
        : 'Сфокусируйся на задачах и трофеях, чтобы зайти в бой сильнее.',
      automationUnlockedText: application.automationUnlocked
        ? 'Автоматизация открыта: на следующем бою доступны скрипты и авто-режим.'
        : null,
      levelUpLines: application.levelUps.map(levelUp => `${levelUp.characterName}: ${levelUp.text}`),
      unlockedCharLines: application.unlockedChars.map(formatUnlockText),
    },
    loot: {
      mode: lootMode,
      grantedItems: [...application.autoGrantedLootItems],
      choiceItems: [...plan.loot.choiceItems],
      selectedItemId: plan.loot.defaultChoiceItemId,
      emptyText: 'В этом бою трофея не было.',
      choiceHint: 'Выбери трофей здесь. По умолчанию отмечен первый вариант.',
    },
    objectives: {
      rows: plan.objectives.map(objective => ({ ...objective })),
      emptyText: 'Дополнительных задач на этом уровне не было.',
    },
    nextStep: {
      label: flow.nextStep?.label ?? flow.primaryLabel,
      description: flow.nextStep?.description ?? (plan.outcome === 'victory'
        ? 'Награда уже на руках: возвращайся в цикл и выбирай следующий шаг.'
        : 'Разбери статистику, скорректируй план и попробуй ещё раз.'),
      ctaText: `Primary CTA: ${flow.primaryLabel}`,
    },
  };
}
