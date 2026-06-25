import { beforeEach, describe, expect, it } from 'vitest';
import { battleSystem } from '../core/battleSystem';
import {
  buildBattleSummary,
  buildBattleSummaryFromRuntime,
  type BattleSummaryInput,
} from '../core/battleSummary';
import type {
  CooldownComponent,
  FactionComponent,
  HealthComponent,
  NameComponent,
  StatsComponent,
  TargetComponent,
  TransformComponent,
} from '../core/components';
import { combatStats, type LevelObjective } from '../core/combatStats';
import type { DamageCalculationTrace } from '../core/combatTrace';
import { ecs, type Entity } from '../core/ecs';

function sampleTrace(): DamageCalculationTrace {
  return {
    kind: 'damage',
    sourceEntityId: 'hero-1',
    targetEntityId: 'enemy-1',
    source: 'basic_attack',
    originalAmount: 30,
    baseAmount: 25,
    defense: {
      defense: 20,
      amountBefore: 30,
      amountAfter: 25,
      preventedAmount: 5,
    },
    modifiers: [{
      reason: 'marked',
      multiplier: 1.25,
      runningMultiplierBefore: 1,
      runningMultiplierAfter: 1.25,
      amountBefore: 25,
      amountAfter: 31,
    }],
    cap: {
      cap: 20,
      amountBefore: 31,
      amountAfter: 20,
      preventedAmount: 11,
    },
    shield: {
      capacityBefore: 6,
      capacityAfter: 0,
      amountBefore: 20,
      absorbedAmount: 6,
      amountAfter: 14,
      consumed: true,
    },
    finalAmount: 14,
    appliedAmount: 14,
    preventedAmount: 22,
  };
}

function sampleInput(): BattleSummaryInput {
  return {
    outcome: 'victory',
    runMode: 'story',
    levelId: 4,
    nodeId: 'main-4',
    battleLabel: 'Финал главы',
    skipped: false,
    elapsedSec: 42,
    partyHp: { current: 95, max: 120 },
    manualInputUsed: false,
    wonWithoutInput: true,
    objectives: [{ id: 'no_deaths', status: 'completed' }],
    entityStats: [{
      entityId: 'hero-1',
      displayName: 'Лира',
      damageDealt: 31,
      damageReceived: 4,
      healingDone: 0,
      scriptFirings: 2,
      scriptSilences: 1,
    }],
    resultLabel: 'Победа',
    replayAvailable: true,
    calculationTraces: [sampleTrace()],
  };
}

function makeUnit(opts: {
  name: string;
  side: 'player' | 'enemy';
  hp: number;
  atk: number;
  def: number;
}): Entity {
  const entity = ecs.createEntity();
  ecs.addComponent<NameComponent>(entity, 'name', { name: opts.name });
  ecs.addComponent<FactionComponent>(entity, 'faction', { side: opts.side });
  ecs.addComponent<TransformComponent>(entity, 'transform', {
    x: opts.side === 'player' ? 60 : 520,
    y: 200,
    width: 100,
    height: 100,
    color: 0,
  });
  ecs.addComponent<HealthComponent>(entity, 'health', { current: opts.hp, max: opts.hp });
  ecs.addComponent<StatsComponent>(entity, 'stats', { atk: opts.atk, def: opts.def, attackCooldown: 1 });
  ecs.addComponent<CooldownComponent>(entity, 'cooldown', { current: 0, max: 1 });
  ecs.addComponent<TargetComponent>(entity, 'target', { targetId: null });
  return entity;
}

beforeEach(() => {
  ecs.reset();
  battleSystem.reset();
  combatStats.reset();
});

describe('BattleSummary contract', () => {
  it('returns an immutable clone of result facts and D5a traces', () => {
    const input = sampleInput();
    const summary = buildBattleSummary(input);

    (input.partyHp as { current: number }).current = 0;
    (input.objectives as BattleSummaryInput['objectives'][number][])[0] = { id: 'no_deaths', status: 'failed' };
    (input.entityStats as BattleSummaryInput['entityStats'][number][])[0].damageDealt = 0;
    (input.calculationTraces as DamageCalculationTrace[])[0].modifiers[0].amountAfter = 999;

    expect(summary).toMatchObject({
      outcome: 'victory',
      runMode: 'story',
      levelId: 4,
      nodeId: 'main-4',
      battleLabel: 'Финал главы',
      elapsedSec: 42,
      partyHp: { current: 95, max: 120 },
      manualInputUsed: false,
      wonWithoutInput: true,
      resultLabel: 'Победа',
      replayAvailable: true,
    });
    expect(summary.objectives).toEqual([{ id: 'no_deaths', status: 'completed' }]);
    expect(summary.entityStats[0].damageDealt).toBe(31);
    expect(summary.calculationTraces[0].modifiers[0].amountAfter).toBe(31);
    expect(Object.isFrozen(summary)).toBe(true);
    expect(Object.isFrozen(summary.objectives)).toBe(true);
    expect(Object.isFrozen(summary.objectives[0])).toBe(true);
    expect(Object.isFrozen(summary.calculationTraces[0].modifiers[0])).toBe(true);
  });

  it('snapshots victory flags, objective statuses, entity stats, party HP and traces from runtime', () => {
    const objective: LevelObjective = {
      id: 'no_deaths',
      description: 'Без потерь',
      reward: { xpBonus: 25 },
      criterion: { type: 'no_ally_deaths' },
    };
    combatStats.start([objective], ['archer']);
    const hero = makeUnit({ name: 'Лира', side: 'player', hp: 50, atk: 100, def: 0 });
    const enemy = makeUnit({ name: 'Манекен', side: 'enemy', hp: 10, atk: 0, def: 0 });
    ecs.getComponent<TargetComponent>(hero, 'target')!.targetId = enemy.id;
    combatStats.registerPartyEntity(hero.id, 'Лира');

    battleSystem.beginBattle();
    battleSystem.simulateToEnd(10, 5);

    const summary = buildBattleSummaryFromRuntime({
      outcome: 'victory',
      runMode: 'story',
      levelId: 1,
      nodeId: 'n1',
      battleLabel: 'Учебный бой',
      elapsedSec: 1,
      heroEntityIds: [hero.id],
      resultLabel: 'Победа',
      replayAvailable: true,
    });

    expect(summary.partyHp).toEqual({ current: 50, max: 50 });
    expect(summary.manualInputUsed).toBe(false);
    expect(summary.wonWithoutInput).toBe(true);
    expect(summary.objectives).toEqual([{ id: 'no_deaths', status: 'completed' }]);
    expect(summary.entityStats).toEqual([expect.objectContaining({
      entityId: hero.id,
      displayName: 'Лира',
      damageDealt: 100,
    })]);
    expect(summary.calculationTraces).toHaveLength(1);
    expect(summary.calculationTraces[0]).toMatchObject({
      sourceEntityId: hero.id,
      targetEntityId: enemy.id,
      source: 'basic_attack',
      finalAmount: 100,
      appliedAmount: 100,
    });
  });
});
