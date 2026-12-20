import type { StatusEffect } from './components';

type DamageCalculationKind = 'damage' | 'heal';

export type DamageCalculationSource =
  | 'basic_attack'
  | 'skill'
  | 'active_skill'
  | 'status_tick'
  | 'equipment'
  | 'counterattack';

type DamageModifierReason =
  | 'marked'
  | 'rallied'
  | 'attacker_weakened'
  | 'target_weakened'
  | 'damage_affinity'
  | 'backstab'
  | 'parry'
  | 'guard_aura'
  | 'equipment_bonus';

export interface DamageModifierInput {
  reason: DamageModifierReason;
  multiplier: number;
  sourceId?: string;
}

interface DamageModifierTrace extends DamageModifierInput {
  runningMultiplierBefore: number;
  runningMultiplierAfter: number;
  amountBefore: number;
  amountAfter: number;
}

interface DamageDefenseTrace {
  defense: number;
  amountBefore: number;
  amountAfter: number;
  preventedAmount: number;
}

interface DamageCapTrace {
  cap: number;
  amountBefore: number;
  amountAfter: number;
  preventedAmount: number;
}

interface DamageShieldTrace {
  capacityBefore: number | null;
  capacityAfter: number | null;
  amountBefore: number;
  absorbedAmount: number;
  amountAfter: number;
  consumed: boolean;
}

export interface DamageCalculationTrace {
  kind: DamageCalculationKind;
  sourceEntityId: string;
  targetEntityId: string;
  source: DamageCalculationSource;
  skillId?: string;
  statusType?: StatusEffect;
  originalAmount: number;
  baseAmount: number;
  defense?: DamageDefenseTrace;
  modifiers: DamageModifierTrace[];
  cap?: DamageCapTrace;
  shield?: DamageShieldTrace;
  finalAmount: number;
  appliedAmount: number;
  preventedAmount: number;
}

interface DamageTraceInput {
  sourceEntityId: string;
  targetEntityId: string;
  source: DamageCalculationSource;
  skillId?: string;
  statusType?: StatusEffect;
  originalAmount: number;
  defense?: number;
  modifiers?: DamageModifierInput[];
  cap?: number;
  shieldCapacity?: number | null;
  appliedAmount?: number;
}

interface HealTraceInput {
  sourceEntityId: string;
  targetEntityId: string;
  source: DamageCalculationSource;
  skillId?: string;
  statusType?: StatusEffect;
  originalAmount: number;
  currentHp: number;
  maxHp: number;
  appliedAmount?: number;
}

export function calculateDamageTrace(input: DamageTraceInput): DamageCalculationTrace {
  const originalAmount = input.originalAmount;
  const afterDefense = input.defense === undefined
    ? originalAmount
    : Math.floor((originalAmount * 100) / (100 + input.defense));

  const defense = input.defense === undefined
    ? undefined
    : {
        defense: input.defense,
        amountBefore: originalAmount,
        amountAfter: afterDefense,
        preventedAmount: Math.max(0, originalAmount - afterDefense),
      };

  let preventedAmount = defense?.preventedAmount ?? 0;
  const modifiers: DamageModifierTrace[] = [];
  let runningMultiplier = 1;
  let modifiedAmount = afterDefense;

  for (const modifier of input.modifiers ?? []) {
    const beforeMultiplier = runningMultiplier;
    runningMultiplier *= modifier.multiplier;
    const amountAfter = Math.floor(afterDefense * runningMultiplier);
    modifiers.push({
      ...modifier,
      runningMultiplierBefore: beforeMultiplier,
      runningMultiplierAfter: runningMultiplier,
      amountBefore: modifiedAmount,
      amountAfter,
    });
    if (amountAfter < modifiedAmount) preventedAmount += modifiedAmount - amountAfter;
    modifiedAmount = amountAfter;
  }

  let cappedAmount = modifiedAmount;
  const cap = input.cap !== undefined && input.cap > 0 && cappedAmount > input.cap
    ? {
        cap: input.cap,
        amountBefore: cappedAmount,
        amountAfter: input.cap,
        preventedAmount: cappedAmount - input.cap,
      }
    : undefined;
  if (cap) {
    cappedAmount = cap.amountAfter;
    preventedAmount += cap.preventedAmount;
  }

  let finalAmount = cappedAmount;
  let shield: DamageShieldTrace | undefined;
  if (input.shieldCapacity !== undefined) {
    const absorbedAmount = Math.min(cappedAmount, input.shieldCapacity ?? cappedAmount);
    const capacityAfter = input.shieldCapacity === null
      ? null
      : Math.max(0, input.shieldCapacity - absorbedAmount);
    shield = {
      capacityBefore: input.shieldCapacity,
      capacityAfter,
      amountBefore: cappedAmount,
      absorbedAmount,
      amountAfter: cappedAmount - absorbedAmount,
      consumed: input.shieldCapacity === null || (capacityAfter ?? 0) <= 0,
    };
    finalAmount = shield.amountAfter;
    preventedAmount += absorbedAmount;
  }

  return {
    kind: 'damage',
    sourceEntityId: input.sourceEntityId,
    targetEntityId: input.targetEntityId,
    source: input.source,
    skillId: input.skillId,
    statusType: input.statusType,
    originalAmount,
    baseAmount: afterDefense,
    defense,
    modifiers,
    cap,
    shield,
    finalAmount,
    appliedAmount: input.appliedAmount ?? finalAmount,
    preventedAmount,
  };
}

export function calculateHealTrace(input: HealTraceInput): DamageCalculationTrace {
  const missingHp = Math.max(0, input.maxHp - input.currentHp);
  const finalAmount = Math.min(input.originalAmount, missingHp);
  return {
    kind: 'heal',
    sourceEntityId: input.sourceEntityId,
    targetEntityId: input.targetEntityId,
    source: input.source,
    skillId: input.skillId,
    statusType: input.statusType,
    originalAmount: input.originalAmount,
    baseAmount: input.originalAmount,
    modifiers: [],
    finalAmount,
    appliedAmount: input.appliedAmount ?? finalAmount,
    preventedAmount: Math.max(0, input.originalAmount - finalAmount),
  };
}
