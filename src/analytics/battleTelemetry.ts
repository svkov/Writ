import type { BattleSummary } from '../core/battleSummary';
import type { PartyTelemetrySnapshot } from '../core/roster';
import type { ScriptTelemetrySnapshot } from '../core/scriptLibrary';

interface BattleCompletedEntityStats {
  readonly slot: number;
  readonly damageDealt: number;
  readonly damageReceived: number;
  readonly healingDone: number;
  readonly scriptFirings: number;
  readonly scriptSilences: number;
}

interface BattleCompletedCombatTraceSummary {
  readonly traceCount: number;
  readonly damageTraceCount: number;
  readonly healTraceCount: number;
  readonly damageApplied: number;
  readonly healingApplied: number;
  readonly preventedAmount: number;
  readonly shieldAbsorbed: number;
  readonly cappedCount: number;
}

export interface BattleCompletedPayload {
  readonly type: 'battle_completed';
  readonly runMode: BattleSummary['runMode'];
  readonly levelId: number;
  readonly nodeId: string;
  readonly battleLabel: string;
  readonly outcome: BattleSummary['outcome'];
  readonly elapsedSec: number;
  readonly skipped: boolean;
  readonly partyHpCurrent: number;
  readonly partyHpMax: number;
  readonly partyHpPct: number;
  readonly manualInputUsed: boolean;
  readonly wonWithoutInput: boolean;
  readonly objectiveStatuses: ReadonlyArray<{ readonly id: string; readonly status: string }>;
  readonly entityStats: readonly BattleCompletedEntityStats[];
  readonly combatTraceSummary: BattleCompletedCombatTraceSummary;
  readonly partySnapshot: PartyTelemetrySnapshot;
  readonly scriptSnapshot: ScriptTelemetrySnapshot;
}

interface BattleCompletedContext {
  readonly partySnapshot: PartyTelemetrySnapshot;
  readonly scriptSnapshot: ScriptTelemetrySnapshot;
}

function roundRatio(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function buildCombatTraceSummary(summary: BattleSummary): BattleCompletedCombatTraceSummary {
  let damageTraceCount = 0;
  let healTraceCount = 0;
  let damageApplied = 0;
  let healingApplied = 0;
  let preventedAmount = 0;
  let shieldAbsorbed = 0;
  let cappedCount = 0;

  for (const trace of summary.calculationTraces) {
    if (trace.kind === 'heal') {
      healTraceCount += 1;
      healingApplied += trace.appliedAmount;
    } else {
      damageTraceCount += 1;
      damageApplied += trace.appliedAmount;
    }
    preventedAmount += trace.preventedAmount;
    shieldAbsorbed += trace.shield?.absorbedAmount ?? 0;
    if (trace.cap) cappedCount += 1;
  }

  return {
    traceCount: summary.calculationTraces.length,
    damageTraceCount,
    healTraceCount,
    damageApplied,
    healingApplied,
    preventedAmount,
    shieldAbsorbed,
    cappedCount,
  };
}

export function buildBattleCompletedPayload(
  summary: BattleSummary,
  context: BattleCompletedContext,
): BattleCompletedPayload {
  return {
    type: 'battle_completed',
    runMode: summary.runMode,
    levelId: summary.levelId,
    nodeId: summary.nodeId,
    battleLabel: summary.battleLabel,
    outcome: summary.outcome,
    elapsedSec: summary.elapsedSec,
    skipped: summary.skipped,
    partyHpCurrent: summary.partyHp.current,
    partyHpMax: summary.partyHp.max,
    partyHpPct: summary.partyHp.max > 0 ? roundRatio(summary.partyHp.current / summary.partyHp.max) : 0,
    manualInputUsed: summary.manualInputUsed,
    wonWithoutInput: summary.wonWithoutInput,
    objectiveStatuses: summary.objectives.map(objective => ({
      id: objective.id,
      status: objective.status,
    })),
    entityStats: summary.entityStats.map((stat, index) => ({
      slot: index,
      damageDealt: stat.damageDealt,
      damageReceived: stat.damageReceived,
      healingDone: stat.healingDone,
      scriptFirings: stat.scriptFirings,
      scriptSilences: stat.scriptSilences,
    })),
    combatTraceSummary: buildCombatTraceSummary(summary),
    partySnapshot: context.partySnapshot,
    scriptSnapshot: context.scriptSnapshot,
  };
}
