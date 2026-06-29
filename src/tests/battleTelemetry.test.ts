import { describe, expect, it } from 'vitest';
import { buildBattleCompletedPayload } from '../analytics/battleTelemetry';
import { buildBattleSummary } from '../core/battleSummary';
import { calculateDamageTrace, calculateHealTrace } from '../core/combatTrace';

describe('battle telemetry payload', () => {
  it('serializes BattleSummary facts and redacts runtime ids, names and raw traces', () => {
    const summary = buildBattleSummary({
      outcome: 'victory',
      runMode: 'story',
      levelId: 7,
      nodeId: 'main-7',
      battleLabel: 'Старая крепость',
      elapsedSec: 31,
      partyHp: { current: 75, max: 100 },
      manualInputUsed: false,
      wonWithoutInput: true,
      objectives: [{ id: 'swift_win', status: 'completed' }],
      entityStats: [{
        entityId: 'runtime-hero-123',
        displayName: 'Лира',
        damageDealt: 42,
        damageReceived: 8,
        healingDone: 5,
        scriptFirings: 3,
        scriptSilences: 1,
      }],
      resultLabel: 'Победа',
      replayAvailable: true,
      calculationTraces: [
        calculateDamageTrace({
          sourceEntityId: 'runtime-hero-123',
          targetEntityId: 'runtime-enemy-456',
          source: 'active_skill',
          originalAmount: 50,
          defense: 25,
          cap: 30,
          shieldCapacity: 6,
        }),
        calculateHealTrace({
          sourceEntityId: 'runtime-healer-789',
          targetEntityId: 'runtime-hero-123',
          source: 'skill',
          originalAmount: 12,
          currentHp: 70,
          maxHp: 100,
        }),
      ],
    });

    const payload = buildBattleCompletedPayload(summary, {
      partySnapshot: {
        participants: [{ charId: 'archer', level: 4 }],
        ownedRecruitIds: ['zara'],
        branchDepths: { archer: { accuracy: 3 } },
        branchAscension: { archer: { accuracy: 1 } },
      },
      scriptSnapshot: {
        characters: [{
          charId: 'archer',
          activePresetHash: 'a1',
          scriptHash: 'b2',
          version: 3,
          ruleCount: 1,
          enabledRuleCount: 1,
          targetPriorityCount: 1,
          enabledTargetPriorityCount: 1,
          conditionFeatureCounts: { 'current_enemy.exists.none': 1 },
          actionFeatureCounts: { 'use_skill.skill_id': 1 },
        }],
      },
    });

    expect(payload).toMatchObject({
      type: 'battle_completed',
      runMode: 'story',
      levelId: 7,
      nodeId: 'main-7',
      outcome: 'victory',
      elapsedSec: 31,
      partyHpCurrent: 75,
      partyHpMax: 100,
      partyHpPct: 0.75,
      manualInputUsed: false,
      wonWithoutInput: true,
      objectiveStatuses: [{ id: 'swift_win', status: 'completed' }],
      entityStats: [{
        slot: 0,
        damageDealt: 42,
        damageReceived: 8,
        healingDone: 5,
        scriptFirings: 3,
        scriptSilences: 1,
      }],
      combatTraceSummary: {
        traceCount: 2,
        damageTraceCount: 1,
        healTraceCount: 1,
        damageApplied: 24,
        healingApplied: 12,
        shieldAbsorbed: 6,
        cappedCount: 1,
      },
    });
    const serialized = JSON.stringify(payload);
    expect(serialized).not.toContain('runtime-hero-123');
    expect(serialized).not.toContain('runtime-enemy-456');
    expect(serialized).not.toContain('runtime-healer-789');
    expect(serialized).not.toContain('Лира');
    expect(serialized).not.toContain('sourceEntityId');
    expect(serialized).not.toContain('targetEntityId');
  });
});
