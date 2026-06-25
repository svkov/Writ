import { battleSystem } from './battleSystem';
import type { HealthComponent } from './components';
import { combatStats, type EntityBattleStats, type ObjectiveStatus } from './combatStats';
import type { DamageCalculationTrace } from './combatTrace';
import { ecs } from './ecs';

type BattleSummaryOutcome = 'victory' | 'defeat';
type BattleSummaryRunMode = 'story' | 'sandbox' | 'endless';

interface BattleSummaryPartyHp {
  readonly current: number;
  readonly max: number;
}

interface BattleSummaryObjective {
  readonly id: string;
  readonly status: ObjectiveStatus;
}

export interface BattleSummary {
  readonly outcome: BattleSummaryOutcome;
  readonly runMode: BattleSummaryRunMode;
  readonly levelId: number;
  readonly nodeId: string;
  readonly battleLabel: string;
  readonly skipped: boolean;
  readonly elapsedSec: number;
  readonly partyHp: BattleSummaryPartyHp;
  readonly manualInputUsed: boolean;
  readonly wonWithoutInput: boolean;
  readonly objectives: readonly BattleSummaryObjective[];
  readonly entityStats: readonly EntityBattleStats[];
  readonly resultLabel: string;
  readonly replayAvailable: boolean;
  readonly calculationTraces: readonly DamageCalculationTrace[];
}

export interface BattleSummaryInput {
  readonly outcome: BattleSummaryOutcome;
  readonly runMode: BattleSummaryRunMode;
  readonly levelId: number;
  readonly nodeId?: string;
  readonly battleLabel: string;
  readonly skipped?: boolean;
  readonly elapsedSec: number;
  readonly partyHp: BattleSummaryPartyHp;
  readonly manualInputUsed: boolean;
  readonly wonWithoutInput: boolean;
  readonly objectives: readonly BattleSummaryObjective[];
  readonly entityStats: readonly EntityBattleStats[];
  readonly resultLabel: string;
  readonly replayAvailable: boolean;
  readonly calculationTraces: readonly DamageCalculationTrace[];
}

interface RuntimeBattleSummaryInput {
  readonly outcome: BattleSummaryOutcome;
  readonly runMode: BattleSummaryRunMode;
  readonly levelId: number;
  readonly nodeId?: string;
  readonly battleLabel: string;
  readonly skipped?: boolean;
  readonly elapsedSec: number;
  readonly heroEntityIds: readonly string[];
  readonly resultLabel: string;
  readonly replayAvailable: boolean;
}

function cloneEntityStats(stats: readonly EntityBattleStats[]): EntityBattleStats[] {
  return stats.map(stat => ({ ...stat }));
}

function cloneDamageCalculationTrace(trace: DamageCalculationTrace): DamageCalculationTrace {
  return {
    ...trace,
    defense: trace.defense ? { ...trace.defense } : undefined,
    modifiers: trace.modifiers.map(modifier => ({ ...modifier })),
    cap: trace.cap ? { ...trace.cap } : undefined,
    shield: trace.shield ? { ...trace.shield } : undefined,
  };
}

function deepFreeze<T>(value: T): T {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
  Object.freeze(value);
  Object.values(value as Record<string, unknown>).forEach(child => deepFreeze(child));
  return value;
}

function collectPartyHp(heroEntityIds: readonly string[]): BattleSummaryPartyHp {
  let current = 0;
  let max = 0;

  for (const entityId of heroEntityIds) {
    const entity = ecs.getEntity(entityId);
    if (!entity) continue;
    const hp = ecs.getComponent<HealthComponent>(entity, 'health');
    if (!hp) continue;
    current += hp.current;
    max += hp.max;
  }

  return { current, max };
}

export function buildBattleSummary(input: BattleSummaryInput): BattleSummary {
  const summary: BattleSummary = {
    outcome: input.outcome,
    runMode: input.runMode,
    levelId: input.levelId,
    nodeId: input.nodeId ?? '',
    battleLabel: input.battleLabel,
    skipped: input.skipped ?? false,
    elapsedSec: input.elapsedSec,
    partyHp: { ...input.partyHp },
    manualInputUsed: input.manualInputUsed,
    wonWithoutInput: input.wonWithoutInput,
    objectives: input.objectives.map(objective => ({ ...objective })),
    entityStats: cloneEntityStats(input.entityStats),
    resultLabel: input.resultLabel,
    replayAvailable: input.replayAvailable,
    calculationTraces: input.calculationTraces.map(cloneDamageCalculationTrace),
  };

  return deepFreeze(summary);
}

export function buildBattleSummaryFromRuntime(input: RuntimeBattleSummaryInput): BattleSummary {
  // Compatibility boundary for D5b: downstream result/replay/reward entrypoints
  // consume this immutable snapshot instead of reading runtime singletons.
  const flags = battleSystem.getBattleResultFlags();

  return buildBattleSummary({
    outcome: input.outcome,
    runMode: input.runMode,
    levelId: input.levelId,
    nodeId: input.nodeId,
    battleLabel: input.battleLabel,
    skipped: input.skipped,
    elapsedSec: input.elapsedSec,
    partyHp: collectPartyHp(input.heroEntityIds),
    manualInputUsed: flags.manualInputUsed,
    wonWithoutInput: flags.wonWithoutInput,
    objectives: combatStats.getStates().map(state => ({
      id: state.objective.id,
      status: state.status,
    })),
    entityStats: combatStats.getEntityBattleStats(),
    resultLabel: input.resultLabel,
    replayAvailable: input.replayAvailable,
    calculationTraces: battleSystem.getDamageCalculationTraces(),
  });
}
