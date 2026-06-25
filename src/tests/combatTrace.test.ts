import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { calculateDamageTrace, calculateHealTrace } from '../core/combatTrace';
import { ecs } from '../core/ecs';
import { battleSystem } from '../core/battleSystem';
import { combatLog } from '../core/combatLog';
import {
  ActiveSkillsComponent,
  BattlePositionComponent,
  CharacterClassComponent,
  CharIdComponent,
  CooldownComponent,
  DamageAffinityComponent,
  FactionComponent,
  HealthComponent,
  NameComponent,
  PassiveStateComponent,
  SkillComponent,
  StatsComponent,
  StatusEffectsComponent,
  TargetComponent,
  TransformComponent,
} from '../core/components';
import { roster } from '../core/roster';

function makeUnit(opts: {
  name: string;
  side: 'player' | 'enemy';
  hp: number;
  atk: number;
  def: number;
  attackCooldown?: number;
  charId?: string;
}) {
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
  ecs.addComponent<StatsComponent>(entity, 'stats', {
    atk: opts.atk,
    def: opts.def,
    attackCooldown: opts.attackCooldown ?? 1,
  });
  ecs.addComponent<CooldownComponent>(entity, 'cooldown', {
    current: 0,
    max: opts.attackCooldown ?? 1,
  });
  ecs.addComponent<TargetComponent>(entity, 'target', { targetId: null });
  if (opts.charId) {
    ecs.addComponent<CharIdComponent>(entity, 'charId', { charId: opts.charId });
  }
  return entity;
}

beforeEach(() => {
  vi.spyOn(performance, 'now').mockReturnValue(0);
  ecs.reset();
  roster.reset();
  combatLog.clear();
  battleSystem.reset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('DamageCalculationTrace pure contract', () => {
  it('records defense -> modifiers -> cap -> shield -> final damage', () => {
    const trace = calculateDamageTrace({
      sourceEntityId: 'hero',
      targetEntityId: 'enemy',
      source: 'basic_attack',
      originalAmount: 60,
      defense: 20,
      modifiers: [
        { reason: 'marked', multiplier: 1.15 },
        { reason: 'rallied', multiplier: 1.1 },
      ],
      cap: 40,
      shieldCapacity: 12,
    });

    expect(trace.originalAmount).toBe(60);
    expect(trace.defense).toMatchObject({ defense: 20, amountBefore: 60, amountAfter: 50 });
    expect(trace.baseAmount).toBe(50);
    expect(trace.modifiers.map(step => step.reason)).toEqual(['marked', 'rallied']);
    expect(trace.modifiers.map(step => step.amountAfter)).toEqual([57, 63]);
    expect(trace.cap).toMatchObject({ cap: 40, amountBefore: 63, amountAfter: 40 });
    expect(trace.shield).toMatchObject({ absorbedAmount: 12, amountBefore: 40, amountAfter: 28 });
    expect(trace.finalAmount).toBe(28);
    expect(trace.appliedAmount).toBe(28);
    expect(trace.preventedAmount).toBe(45);
  });

  it('records heal clamp separately from original heal value', () => {
    const trace = calculateHealTrace({
      sourceEntityId: 'healer',
      targetEntityId: 'ally',
      source: 'skill',
      skillId: 'ally_heal',
      originalAmount: 30,
      currentHp: 85,
      maxHp: 100,
    });

    expect(trace.kind).toBe('heal');
    expect(trace.originalAmount).toBe(30);
    expect(trace.finalAmount).toBe(15);
    expect(trace.appliedAmount).toBe(15);
    expect(trace.preventedAmount).toBe(15);
  });
});

describe('BattleSystem DamageCalculationTrace integration', () => {
  it('names every runtime damage modifier reason without changing final HP', () => {
    expect(roster.addItem('hunter_sigil')).toBe(true);
    expect(roster.setEquipment('archer', 'relic', 'hunter_sigil')).toBe(true);

    const attacker = makeUnit({ name: 'Лира', side: 'player', hp: 100, atk: 40, def: 0, charId: 'archer' });
    const target = makeUnit({ name: 'Босс', side: 'enemy', hp: 200, atk: 0, def: 0 });
    ecs.addComponent<CharacterClassComponent>(attacker, 'characterClass', { characterClass: 'archer', attackType: 'ranged' });
    ecs.addComponent<DamageAffinityComponent>(target, 'damageAffinity', {
      vulnerableTo: 'ranged',
      multiplier: 1.6,
      fallbackMultiplier: 0.75,
    });
    ecs.addComponent<StatusEffectsComponent>(attacker, 'statusEffects', {
      effects: [
        { type: 'rallied', duration: 5 },
        { type: 'weakened', duration: 5 },
      ],
    });
    ecs.addComponent<StatusEffectsComponent>(target, 'statusEffects', {
      effects: [
        { type: 'marked', duration: 5 },
        { type: 'weakened', duration: 5 },
        { type: 'poison', duration: 5, power: 1 },
      ],
    });
    ecs.getComponent<TargetComponent>(attacker, 'target')!.targetId = target.id;

    expect(battleSystem.triggerBasicAttack(attacker.id)).toBe(true);

    const trace = battleSystem.getDamageCalculationTraces()[0];
    expect(trace.modifiers.map(step => step.reason)).toEqual([
      'marked',
      'rallied',
      'attacker_weakened',
      'target_weakened',
      'damage_affinity',
      'equipment_bonus',
    ]);
    expect(trace.finalAmount).toBe(87);
    expect(ecs.getComponent<HealthComponent>(target, 'health')!.current).toBe(113);
  });

  it('keeps cap and shield emitted damage equal to final trace amount', () => {
    roster.unlock('healer');
    expect(roster.addItem('scale_mail')).toBe(true);
    expect(roster.setEquipment('healer', 'armor', 'scale_mail')).toBe(true);

    const attacker = makeUnit({ name: 'Враг', side: 'enemy', hp: 100, atk: 60, def: 0 });
    const target = makeUnit({ name: 'Фрея', side: 'player', hp: 100, atk: 0, def: 0, charId: 'healer' });
    ecs.addComponent<StatusEffectsComponent>(target, 'statusEffects', {
      effects: [{ type: 'shield', duration: 5, power: 7 }],
    });
    ecs.getComponent<TargetComponent>(attacker, 'target')!.targetId = target.id;

    expect(battleSystem.triggerBasicAttack(attacker.id)).toBe(true);

    const trace = battleSystem.getDamageCalculationTraces()[0];
    expect(trace.cap).toMatchObject({ cap: 15, amountBefore: 60, amountAfter: 15 });
    expect(trace.shield).toMatchObject({ absorbedAmount: 7, amountBefore: 15, amountAfter: 8 });
    expect(trace.finalAmount).toBe(8);
    expect(trace.appliedAmount).toBe(8);
    expect(ecs.getComponent<HealthComponent>(target, 'health')!.current).toBe(92);
    expect(battleSystem.pendingEvents[battleSystem.pendingEvents.length - 1]?.amount).toBe(8);
  });

  it('traces SkillComponent heal clamp while preserving legacy emitted heal amount', () => {
    const healer = makeUnit({ name: 'Фрея', side: 'player', hp: 100, atk: 0, def: 0 });
    ecs.addComponent<SkillComponent>(healer, 'skill', {
      id: 'ally_heal',
      type: 'heal',
      value: 1,
      cooldown: 5,
      currentCd: 0,
      targetType: 'lowest_hp_ally',
    });
    const ally = makeUnit({ name: 'Лира', side: 'player', hp: 100, atk: 10, def: 0 });
    ecs.getComponent<HealthComponent>(ally, 'health')!.current = 90;

    expect(battleSystem.activateEntitySkill(healer.id)).toBe(true);

    const trace = battleSystem.getDamageCalculationTraces()[0];
    expect(trace.kind).toBe('heal');
    expect(trace.originalAmount).toBe(100);
    expect(trace.finalAmount).toBe(10);
    expect(trace.appliedAmount).toBe(100);
    expect(trace.preventedAmount).toBe(90);
    expect(ecs.getComponent<HealthComponent>(ally, 'health')!.current).toBe(100);
    expect(battleSystem.pendingEvents[battleSystem.pendingEvents.length - 1]?.amount).toBe(100);
  });

  it('traces burn and regeneration status ticks without shield/cap semantics', () => {
    const burning = makeUnit({ name: 'Цель', side: 'enemy', hp: 100, atk: 0, def: 0 });
    ecs.addComponent<StatusEffectsComponent>(burning, 'statusEffects', {
      effects: [
        { type: 'shield', duration: 5, power: 999 },
        { type: 'burn', duration: 5, power: 8 },
      ],
    });

    battleSystem.update(0.1, 0.1);

    const burnTrace = battleSystem.consumeDamageCalculationTraces()[0];
    expect(burnTrace).toMatchObject({
      kind: 'damage',
      source: 'status_tick',
      statusType: 'burn',
      originalAmount: 8,
      finalAmount: 8,
    });
    expect(burnTrace.defense).toBeUndefined();
    expect(burnTrace.cap).toBeUndefined();
    expect(burnTrace.shield).toBeUndefined();
    expect(ecs.getComponent<HealthComponent>(burning, 'health')!.current).toBe(92);
    expect(ecs.getComponent<StatusEffectsComponent>(burning, 'statusEffects')?.effects.some(effect => effect.type === 'shield')).toBe(true);

    ecs.reset();
    battleSystem.reset();
    const regenerating = makeUnit({ name: 'Союзник', side: 'player', hp: 100, atk: 0, def: 0 });
    ecs.getComponent<HealthComponent>(regenerating, 'health')!.current = 90;
    ecs.addComponent<StatusEffectsComponent>(regenerating, 'statusEffects', {
      effects: [{ type: 'regeneration', duration: 5, power: 6 }],
    });

    battleSystem.update(0.1, 0.1);

    const regenTrace = battleSystem.getDamageCalculationTraces()[0];
    expect(regenTrace).toMatchObject({
      kind: 'heal',
      source: 'status_tick',
      statusType: 'regeneration',
      originalAmount: 6,
      finalAmount: 6,
    });
    expect(ecs.getComponent<HealthComponent>(regenerating, 'health')!.current).toBe(96);
  });

  it('traces SkillComponent attack, active skills, counterattack and Kaios self-heal paths', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const caster = makeUnit({ name: 'Колдун', side: 'enemy', hp: 100, atk: 0, def: 0 });
    const paladin = makeUnit({ name: 'Эйтан', side: 'player', hp: 120, atk: 20, def: 0, charId: 'paladin' });
    ecs.addComponent<SkillComponent>(caster, 'skill', {
      id: 'bolt',
      type: 'attack',
      value: 10,
      cooldown: 5,
      currentCd: 0,
      targetType: 'enemy',
    });
    ecs.getComponent<TargetComponent>(caster, 'target')!.targetId = paladin.id;

    expect(battleSystem.activateEntitySkill(caster.id, 'script')).toBe(true);

    expect(battleSystem.getDamageCalculationTraces().map(trace => trace.source)).toEqual([
      'skill',
      'counterattack',
    ]);

    ecs.reset();
    battleSystem.reset();
    const archer = makeUnit({ name: 'Лира', side: 'player', hp: 100, atk: 20, def: 0 });
    ecs.addComponent<ActiveSkillsComponent>(archer, 'activeSkills', {
      skills: [
        { id: 'precise_shot', name: 'Точный выстрел', icon: '', cooldown: 8, currentCd: 0 },
        { id: 'volley', name: 'Залп', icon: '', cooldown: 12, currentCd: 0 },
        { id: 'shrapnel', name: 'Осколки', icon: '', cooldown: 10, currentCd: 0 },
        { id: 'firestorm', name: 'Огненный ливень', icon: '', cooldown: 10, currentCd: 0 },
        { id: 'blood_cleave', name: 'Кровавый разлом', icon: '', cooldown: 10, currentCd: 0 },
      ],
    });
    const enemyA = makeUnit({ name: 'A', side: 'enemy', hp: 500, atk: 0, def: 0 });
    makeUnit({ name: 'B', side: 'enemy', hp: 500, atk: 0, def: 5 });
    ecs.getComponent<TargetComponent>(archer, 'target')!.targetId = enemyA.id;

    for (const index of [0, 1, 2, 3, 4]) {
      ecs.getComponent<ActiveSkillsComponent>(archer, 'activeSkills')!.skills[index].currentCd = 0;
      expect(battleSystem.activateSkill(archer.id, index, 'script')).toBe(true);
    }

    expect(battleSystem.getDamageCalculationTraces().map(trace => trace.skillId)).toEqual([
      'precise_shot',
      'volley',
      'volley',
      'shrapnel',
      'firestorm',
      'firestorm',
      'blood_cleave',
    ]);

    ecs.reset();
    battleSystem.reset();
    const kaios = makeUnit({ name: 'Кайос', side: 'player', hp: 100, atk: 20, def: 0, charId: 'kaios' });
    ecs.getComponent<HealthComponent>(kaios, 'health')!.current = 20;
    ecs.addComponent<PassiveStateComponent>(kaios, 'passiveState', { consecutiveHits: 0, lastTargetId: null });
    ecs.addComponent<BattlePositionComponent>(kaios, 'battlePosition', { row: 'front' });
    const victim = makeUnit({ name: 'Манекен', side: 'enemy', hp: 100, atk: 0, def: 0 });
    ecs.getComponent<TargetComponent>(kaios, 'target')!.targetId = victim.id;

    expect(battleSystem.triggerBasicAttack(kaios.id, 'script')).toBe(true);

    expect(battleSystem.getDamageCalculationTraces().map(trace => trace.kind)).toEqual(['damage', 'heal']);
    expect(battleSystem.getDamageCalculationTraces()[1]).toMatchObject({
      source: 'basic_attack',
      skillId: 'basic_attack',
    });
  });

  it('traces equipment self-heal-on-skill-use and kill-heal callers', () => {
    roster.unlock('healer');
    expect(roster.addItem('sage_cloak')).toBe(true);
    expect(roster.setEquipment('healer', 'armor', 'sage_cloak')).toBe(true);

    const healer = makeUnit({ name: 'Фрея', side: 'player', hp: 100, atk: 0, def: 0, charId: 'healer' });
    ecs.getComponent<HealthComponent>(healer, 'health')!.current = 50;
    ecs.addComponent<SkillComponent>(healer, 'skill', {
      id: 'ally_heal',
      type: 'heal',
      value: 0.2,
      cooldown: 4,
      currentCd: 0,
      targetType: 'lowest_hp_ally',
    });

    expect(battleSystem.activateEntitySkill(healer.id, 'script')).toBe(true);

    expect(battleSystem.getDamageCalculationTraces()).toEqual([
      expect.objectContaining({
        kind: 'heal',
        source: 'equipment',
        sourceEntityId: healer.id,
        targetEntityId: healer.id,
        originalAmount: 5,
        finalAmount: 5,
      }),
    ]);

    ecs.reset();
    roster.reset();
    battleSystem.reset();
    expect(roster.addItem('bloodstone')).toBe(true);
    expect(roster.setEquipment('archer', 'relic', 'bloodstone')).toBe(true);
    const archer = makeUnit({ name: 'Лира', side: 'player', hp: 100, atk: 100, def: 0, charId: 'archer' });
    ecs.getComponent<HealthComponent>(archer, 'health')!.current = 50;
    const target = makeUnit({ name: 'Цель', side: 'enemy', hp: 1, atk: 0, def: 0 });
    ecs.getComponent<TargetComponent>(archer, 'target')!.targetId = target.id;

    expect(battleSystem.triggerBasicAttack(archer.id, 'script')).toBe(true);

    expect(battleSystem.getDamageCalculationTraces().map(trace => trace.source)).toEqual([
      'basic_attack',
      'equipment',
    ]);
    expect(battleSystem.getDamageCalculationTraces()[1]).toMatchObject({
      kind: 'heal',
      originalAmount: 10,
      finalAmount: 10,
    });
  });
});
