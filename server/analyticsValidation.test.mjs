import { describe, expect, it } from 'vitest';
import {
  MAX_ANALYTICS_EVENT_BYTES,
  validateAnalyticsEventPayload,
} from './analyticsValidation.mjs';

function makeBattleCompleted(overrides = {}) {
  return {
    type: 'battle_completed',
    anonId: 'anon-test',
    sessionId: 'session-test',
    ts: 123,
    version: '1.2.3',
    runMode: 'story',
    levelId: 4,
    nodeId: 'main-4',
    battleLabel: 'Крепость',
    outcome: 'victory',
    elapsedSec: 22,
    skipped: false,
    partyHpCurrent: 80,
    partyHpMax: 100,
    partyHpPct: 0.8,
    manualInputUsed: false,
    wonWithoutInput: true,
    objectiveStatuses: [{ id: 'no_losses', status: 'completed' }],
    entityStats: [{
      slot: 0,
      damageDealt: 30,
      damageReceived: 4,
      healingDone: 0,
      scriptFirings: 2,
      scriptSilences: 0,
    }],
    combatTraceSummary: {
      traceCount: 1,
      damageTraceCount: 1,
      healTraceCount: 0,
      damageApplied: 30,
      healingApplied: 0,
      preventedAmount: 5,
      shieldAbsorbed: 0,
      cappedCount: 0,
    },
    partySnapshot: {
      participants: [{ charId: 'archer', level: 2 }],
      ownedRecruitIds: ['zara'],
      branchDepths: { archer: { accuracy: 2 } },
      branchAscension: {},
    },
    scriptSnapshot: {
      characters: [{
        charId: 'archer',
        activePresetHash: '4f2a',
        scriptHash: '7b91',
        version: 3,
        ruleCount: 1,
        enabledRuleCount: 1,
        targetPriorityCount: 0,
        enabledTargetPriorityCount: 0,
        conditionFeatureCounts: { 'current_enemy.exists.none': 1 },
        actionFeatureCounts: { 'attack.none': 1 },
      }],
    },
    ...overrides,
  };
}

describe('analytics receiver validation', () => {
  it('accepts existing funnel event records', () => {
    expect(validateAnalyticsEventPayload({
      type: 'editor_opened',
      anonId: 'anon-test',
      ts: 123,
    })).toBe(true);
  });

  it('accepts compact battle_completed records under the receiver body limit', () => {
    const payload = makeBattleCompleted();
    const raw = JSON.stringify(payload);

    expect(Buffer.byteLength(raw, 'utf8')).toBeLessThan(MAX_ANALYTICS_EVENT_BYTES);
    expect(validateAnalyticsEventPayload(payload, raw)).toBe(true);
  });

  it('rejects malformed or oversized battle_completed records', () => {
    expect(validateAnalyticsEventPayload(makeBattleCompleted({ outcome: 'draw' }))).toBe(false);
    expect(validateAnalyticsEventPayload(makeBattleCompleted({
      entityStats: [{
        slot: 0,
        entityId: 'runtime-id',
        displayName: 'Лира',
        damageDealt: 30,
        damageReceived: 4,
        healingDone: 0,
        scriptFirings: 2,
        scriptSilences: 0,
      }],
    }))).toBe(false);
    expect(validateAnalyticsEventPayload(
      makeBattleCompleted(),
      'x'.repeat(MAX_ANALYTICS_EVENT_BYTES + 1),
    )).toBe(false);
  });
});
