import { archetype } from './forging';
import { is3D } from '../editionMode';
import { ActionTimers, castSeconds, meleeSeconds } from './actionTiming';
// Система боя: расчет урона, кулдаунов и навыков

import { ecs, Entity } from './ecs';
import {
  StatsComponent,
  HealthComponent,
  CooldownComponent,
  TargetComponent,
  NameComponent,
  SkillComponent,
  FactionComponent,
  HitFlashComponent,
  TransformComponent,
  ActiveSkillsComponent,
  CharIdComponent,
  PassiveStateComponent,
  StatusEffectsComponent,
  StatusEffect,
  CoverGuardComponent,
  CharacterClassComponent,
  DamageAffinityComponent,
  BossPhaseComponent,
  SummonUnitConfig,
  BattlePositionComponent,
} from './components';
import { scriptEngine, ScriptAction, getRuleLabel, getSkillDisplayName } from './scriptEngine';
import { combatLog } from './combatLog';
import { combatStats } from './combatStats';
import {
  calculateDamageTrace,
  calculateHealTrace,
  DamageCalculationSource,
  DamageCalculationTrace,
  DamageModifierInput,
} from './combatTrace';
import { isNodeUnlocked, isUnlocked, SKILL_UNLOCK_KEYS } from './skillTree';
import { roster } from './roster';
import type { EquipmentItem } from './equipment';
import { replayRecorder } from './replayRecorder';
import { text, textf } from '../content/texts';
import { fieldOrderLabel } from '../content/fieldOrders';
import { TacticalField, backstab, fieldCountdown, fieldUnit, fieldThreats, isGuarded, parriesShot, type Threat } from './tacticalField';

export interface DamageEvent {
  targetId: string;
  x: number;
  y: number;
  amount: number;
  faction: 'player' | 'enemy'; // фракция получателя урона/лечения
  type: 'damage' | 'heal';
}

export interface AnimationEvent {
  closeIn?: boolean;
  impacts?: DamageEvent[];
  targetIds?: string[];
  targetId?: string;
  entityId: string;
  state: 'attack' | 'spell';
}

export interface BattleEndUnitState {
  side: 'player' | 'enemy';
  summoned?: boolean;
}

export interface BattleSimulationResult {
  outcome: 'victory' | 'defeat' | 'timeout';
  elapsedSec: number;
  ticks: number;
}

export interface BattleResultFlags {
  manualInputUsed: boolean;
  wonWithoutInput: boolean;
}

export function hasLivingPlayerHeroes(units: BattleEndUnitState[]): boolean {
  return units.some(unit => unit.side === 'player' && !unit.summoned);
}

export class BattleSystem {
  private lastTick: number = 0;
  public tickRate: number = 0.1; // 0.1с тик логики (10Hz)
  public pendingEvents: DamageEvent[] = [];
  public pendingAnimations: AnimationEvent[] = [];
  public pendingShieldImpacts: string[] = [];
  private damageCalculationTraces: DamageCalculationTrace[] = [];
  public onVictory?: () => void;
  public onDefeat?: () => void;
  public onAllyDefeated?: () => void;
  private actions = new ActionTimers();
  private resultDelay = 0;
  private field?: TacticalField;
  private fieldElapsed = 0;

  constructor(private readonly animatedActions = is3D) {}

  actionRemaining(id: string) {
    const motion = this.field && fieldUnit(id)?.motion;
    if (motion && motion.kind !== 'strike') return Math.max(this.actions.fraction(id), motion.left / motion.seconds);
    return this.actions.fraction(id);
  }
  private resolvedOutcome: 'victory' | 'defeat' | null = null;
  private manualInputUsed = false;
  private wonWithoutInput = false;
  private battleActive = false;

  reset() {
    if (this.field) {
      for (const entity of ecs.getEntities()) ecs.removeComponent(entity, 'fieldUnit');
      this.field = undefined;
    }
    this.lastTick = performance.now() / 1000;
    this.pendingEvents = [];
    this.pendingAnimations = [];
    this.pendingShieldImpacts = [];
    this.damageCalculationTraces = [];
    this.onVictory = undefined;
    this.onDefeat = undefined;
    this.actions.clear();
    this.resultDelay = 0;
    this.resolvedOutcome = null;
    this.manualInputUsed = false;
    this.wonWithoutInput = false;
    this.battleActive = false;
    combatStats.reset();
    scriptEngine.clearAll();
  }

  beginBattle() {
    this.field = TacticalField.start();
    this.fieldElapsed = 0;
    this.resolvedOutcome = null;
    this.battleActive = true;
    this.manualInputUsed = false;
    this.wonWithoutInput = false;
  }

  recordManualInput() {
    if (!this.battleActive || this.resolvedOutcome) return;
    this.manualInputUsed = true;
  }

  get interruptCooldown() {
    return this.field?.interruptCooldown ?? 0;
  }

  moveFighter(id: string, x: number, y: number) {
    return this.battleActive && !!this.field?.move(id, x, y);
  }

  interruptCast(casterId: string, hero?: string) {
    const caster = ecs.getEntity(casterId);
    if (!this.field || !this.battleActive || this.interruptCooldown || !caster || !fieldUnit(casterId)?.threat) return false;
    if (!hero) this.recordManualInput();
    this.field.interruptCooldown = 9;
    this.stopCast(caster, hero ?? 'Отряд');
    return true;
  }

  private stopCast(caster: Entity, source: string) {
    const unit = fieldUnit(caster.id);
    if (!unit?.threat) return;
    const skill = ecs.getComponent<SkillComponent>(caster, 'skill');
    if (skill) skill.currentCd = skill.cooldown;
    combatLog.add('skill', `${source} · прервано заклинание «${unit.threat.name}»`);
    unit.threat = undefined;
  }

  getBattleResultFlags(): BattleResultFlags {
    return {
      manualInputUsed: this.manualInputUsed,
      wonWithoutInput: this.wonWithoutInput,
    };
  }

  getDamageCalculationTraces(): DamageCalculationTrace[] {
    return this.damageCalculationTraces.map(trace => ({
      ...trace,
      defense: trace.defense ? { ...trace.defense } : undefined,
      modifiers: trace.modifiers.map(modifier => ({ ...modifier })),
      cap: trace.cap ? { ...trace.cap } : undefined,
      shield: trace.shield ? { ...trace.shield } : undefined,
    }));
  }

  consumeDamageCalculationTraces(): DamageCalculationTrace[] {
    const traces = this.getDamageCalculationTraces();
    this.damageCalculationTraces = [];
    return traces;
  }

  update(deltaTime: number, currentTime: number) {
    if (this.resolvedOutcome) {
      this.advanceResult(deltaTime);
      return;
    }
    // Field orders and warning deadlines use game time, including at 8× and in a skipped fight.
    if (this.field) {
      while (deltaTime > 1e-8 && !this.resolvedOutcome) {
        const step = Math.min(deltaTime, this.tickRate - this.fieldElapsed);
        this.advanceTimers(step);
        deltaTime -= step;
        this.fieldElapsed += step;
        if (this.fieldElapsed >= this.tickRate - 1e-8) {
          this.fieldElapsed = 0;
          if (!this.resolvedOutcome) this.processActions();
        }
      }
      return;
    }
    this.advanceTimers(deltaTime);

    // Логика боя (срабатывает раз в тик)
    if (currentTime - this.lastTick >= this.tickRate) {
      this.lastTick = currentTime;
      this.processActions();
    }
  }

  simulateToEnd(maxTicks = 2400, maxSeconds = 240): BattleSimulationResult {
    if (this.resolvedOutcome) {
      this.advanceResult(Infinity);
      return { outcome: this.resolvedOutcome, elapsedSec: 0, ticks: 0 };
    }
    let elapsedSec = 0;
    let ticks = 0;

    while (!this.resolvedOutcome && ticks < maxTicks && elapsedSec < maxSeconds) {
      if (this.field) this.update(this.tickRate, 0);
      else {
        this.advanceTimers(this.tickRate);
        this.processActions();
      }
      elapsedSec += this.tickRate;
      ticks += 1;
    }

    if (this.resolvedOutcome) {
      this.advanceResult(Infinity);
      return { outcome: this.resolvedOutcome, elapsedSec, ticks };
    }

    return { outcome: 'timeout', elapsedSec, ticks };
  }

  forceDefeat() {
    if (this.resolvedOutcome) return;
    this.resolvedOutcome = 'defeat';
    this.battleActive = false;
    this.wonWithoutInput = false;
    combatStats.finish(false);
    this.onDefeat?.();
  }

  private advanceTimers(deltaTime: number) {
    const remaining = (value: number) => this.field
      ? fieldCountdown(value, deltaTime) : Math.max(0, value - deltaTime);
    this.actions.advance(deltaTime);
    this.field?.advance(deltaTime, id => this.actions.fraction(id) > 0);
    combatStats.tick(deltaTime);
    const entities = ecs.getEntities();
    for (const entity of entities) {
      const cd = ecs.getComponent<CooldownComponent>(entity, 'cooldown');
      if (cd && cd.current > 0) {
        cd.current = remaining(cd.current);
      }

      const skill = ecs.getComponent<SkillComponent>(entity, 'skill');
      if (skill && skill.currentCd > 0) {
        skill.currentCd = remaining(skill.currentCd);
      }

      const activeSkills = ecs.getComponent<ActiveSkillsComponent>(entity, 'activeSkills');
      if (activeSkills) {
        for (const s of activeSkills.skills) {
          if (s.currentCd > 0) {
            s.currentCd = remaining(s.currentCd);
          }
        }
      }

      const statusEffects = ecs.getComponent<StatusEffectsComponent>(entity, 'statusEffects');
      if (statusEffects) {
        for (const eff of statusEffects.effects) {
          eff.duration = remaining(eff.duration);
        }
        statusEffects.effects = statusEffects.effects.filter(e => e.duration > 0);
      }
    }
    if (this.field) {
      for (const threat of fieldThreats()) {
        const caster = ecs.getEntity(threat.casterId);
        if (!caster || this.resolvedOutcome) break;
        if (this.hasStatus(caster, 'stun')) {
          this.stopCast(caster, 'Оглушение');
          continue;
        }
        threat.remaining = remaining(threat.remaining);
        if (!threat.remaining) this.resolveCast(caster, threat);
      }
    }
  }

  private livingAlly(actor: Entity, charId: string) {
    const side = ecs.getComponent<FactionComponent>(actor, 'faction')?.side;
    return ecs.getEntities().find(e => e.id !== actor.id &&
      ecs.getComponent<CharIdComponent>(e, 'charId')?.charId === charId &&
      ecs.getComponent<FactionComponent>(e, 'faction')?.side === side &&
      (ecs.getComponent<HealthComponent>(e, 'health')?.current ?? 0) > 0);
  }

  private resolveCast(caster: Entity, threat: Threat) {
    const unit = fieldUnit(caster.id);
    const skill = ecs.getComponent<SkillComponent>(caster, 'skill');
    if (!unit || !skill || !this.field) return;
    unit.threat = undefined;
    threat.remaining = 0;
    skill.currentCd = skill.cooldown;
    this.beginMotion(caster, 'spell');
    this.recordSkillEvent(caster, skill.id);
    combatStats.recordSkillUse(skill.id, 'enemy');
    this.resolveWave(caster, skill, threat);
    if (threat.echo && !this.resolvedOutcome) {
      const partner = ecs.getEntity(threat.echo.allyId);
      if (partner && (ecs.getComponent<HealthComponent>(partner, 'health')?.current ?? 0) > 0) {
        this.resolveWave(partner, skill, threat, threat.echo.power);
      }
    }
  }

  private resolveWave(caster: Entity, skill: SkillComponent, threat: Threat, echoPower?: number) {
    const unit = fieldUnit(caster.id);
    if (!unit || !this.field) return;
    const actor = ecs.getComponent<NameComponent>(caster, 'name')?.name ?? text('battle.log.fallback.actor');
    const hits = new Map<Entity, number>();
    const defeated: Entity[] = [];
    let caught = false;
    for (const hero of ecs.getEntities()) {
      const pos = fieldUnit(hero.id);
      const hp = ecs.getComponent<HealthComponent>(hero, 'health');
      if (!pos?.player || !hp || hp.current <= 0) continue;
      if (!echoPower && Math.hypot(pos.x - threat.x, pos.z - threat.z) > threat.radius) continue;
      caught = true;
      const trace = this.createDamageTrace(caster, hero, {
        source: 'skill', skillId: skill.id, originalAmount: echoPower ?? skill.value,
        defense: ecs.getComponent<StatsComponent>(hero, 'stats')?.def,
      });
      const damage = trace.appliedAmount;
      if (!damage) continue;
      hp.current = Math.max(0, hp.current - damage);
      hits.set(hero, damage);
      this.emitDamage(hero, damage, 'damage');
      combatStats.recordDamageDealt(caster.id, damage);
      combatStats.recordDamageReceived(hero.id, damage);
      if (!hp.current) defeated.push(hero);
      else if (!echoPower) {
        if (skill.appliesStatus) this.applyStatus(hero, skill.appliesStatus);
        this.field.displace(hero.id, unit, threat.displacement);
      }
    }
    if (!echoPower && skill.windup) {
      const { restorePerHit, staggerOnMiss } = skill.windup;
      if (restorePerHit && hits.size) {
        this.healEntity(caster, hits.size * restorePerHit, { source: 'skill', skillId: skill.id });
      }
      if (staggerOnMiss && !caught) {
        this.applyStatus(caster, { type: 'stun', duration: staggerOnMiss });
        combatLog.add('skill', `${actor} промахивается и теряет равновесие на ${staggerOnMiss} с`);
      }
    }
    const echoLabel = threat.echo?.warning ? 'Удар по всему отряду' : 'Разряд маяка по всему отряду';
    if (caught) this.logAreaDamage(actor, echoPower ? echoLabel : threat.name, hits);
    else combatLog.add('skill', `${actor} · «${threat.name}» · отряд уклонился`);
    for (const dead of defeated) this.onEntityDefeated(dead, caster);
  }

  private processActions() {
    const entities = ecs.getEntities();

    // Периодический урон/лечение
    const dotDefeated: Entity[] = [];
    for (const entity of entities) {
      const health = ecs.getComponent<HealthComponent>(entity, 'health');
      if (!health || health.current <= 0) continue;
      const statusEffects = ecs.getComponent<StatusEffectsComponent>(entity, 'statusEffects');
      if (!statusEffects) continue;
      const name = ecs.getComponent<NameComponent>(entity, 'name')?.name ?? '?';
      for (const eff of statusEffects.effects) {
        if (eff.type === 'regeneration') {
          const heal = Math.max(0, Math.floor(eff.power ?? 1));
          if (heal <= 0 || health.current >= health.max) continue;
          const trace = this.createHealTrace(entity, entity, heal, {
            source: 'status_tick',
            statusType: eff.type,
          });
          health.current += trace.finalAmount;
          this.emitDamage(entity, trace.appliedAmount, 'heal');
          continue;
        }
        if (eff.type !== 'burn' && eff.type !== 'poison') continue;
        const dmg = eff.power ?? (eff.type === 'burn' ? 8 : 5);
        const trace = this.createDamageTrace(entity, entity, {
          source: 'status_tick',
          statusType: eff.type,
          originalAmount: dmg,
          includeModifiers: false,
          includeCap: false,
          includeShield: false,
        });
        health.current = Math.max(0, health.current - trace.finalAmount);
        const icon = eff.type === 'burn' ? '🔥' : '☠️';
        console.log(`${icon} [${name}] получает ${trace.appliedAmount} от ${eff.type}`);
        this.emitDamage(entity, trace.appliedAmount, 'damage');
        if (health.current <= 0) { dotDefeated.push(entity); break; }
      }
    }
    for (const dead of dotDefeated) this.onEntityDefeated(dead);

    for (const entity of entities) {
      const health = ecs.getComponent<HealthComponent>(entity, 'health');
      if (!health || health.current <= 0) continue;
      if (this.field && fieldUnit(entity.id)?.threat) continue;
      this.updateBossPhase(entity);
      if (this.actionRemaining(entity.id)) continue;

      // Пропускаем оглушённые сущности
      const statusEffects = ecs.getComponent<StatusEffectsComponent>(entity, 'statusEffects');
      if (statusEffects?.effects.some(e => e.type === 'stun')) continue;

      const name = ecs.getComponent<NameComponent>(entity, 'name')?.name || 'Unknown';
      const faction = ecs.getComponent<FactionComponent>(entity, 'faction');

      // Если у бойца есть правила скрипта и скрипт запущен — он полностью управляется им;
      // если правил нет (или скрипт остановлен) — используется автономное поведение (skill / базовая атака)
      const entityScript = scriptEngine.getEntityRules(entity.id);
      if (faction?.side === 'player' && scriptEngine.isRunning() && entityScript.rules.length > 0) {
        const action = scriptEngine.evaluateScript(entity.id);
        if (action) {
          this.executeScriptAction(entity, action, name, faction);
        } else if (!this.field?.hold(entity.id) && entityScript.rules.some(r => r.enabled && r.action.type === 'maneuver') &&
          !entityScript.rules.some(r => r.enabled && r.action.type !== 'maneuver' && r.action.type !== 'switch_target')) {
          this.processBasicAttack(entity, name, faction);
        }
        continue;
      }

      // Игровые герои (с charId) пассивны, если ими не управляет скрипт:
      // в ручном режиме (скрипт остановлен) или в авто-режиме без правил.
      // charId отличает реальных игровых персонажей от тестовых сущностей и врагов.
      const charId = ecs.getComponent<CharIdComponent>(entity, 'charId');
      if (faction?.side === 'player' && charId) {
        continue;
      }

      const skill = ecs.getComponent<SkillComponent>(entity, 'skill');

      // Приоритет: если есть навык и он готов, используем его
      if (skill && skill.currentCd <= 0) {
        this.useSkill(entity, skill, name, faction);
        continue;
      }

      this.processBasicAttack(entity, name, faction);
    }

    scriptEngine.clearAttackedThisTick();
  }

  private executeScriptAction(
    entity: Entity,
    action: ScriptAction,
    entityName: string,
    faction: FactionComponent | undefined
  ) {
    this.recordRuleFired(entity, action.ruleId);
    const targetComp = ecs.getComponent<TargetComponent>(entity, 'target');
    const savedTargetId = targetComp?.targetId ?? null;
    const overrideTarget = action.targetId && action.targetId !== savedTargetId
      ? action.targetId
      : null;
    if (targetComp && overrideTarget) targetComp.targetId = overrideTarget;
    try {
      switch (action.type) {
        case 'maneuver': {
          if (action.param?.type !== 'maneuver' || !this.field) break;
          const { value, allyCharId } = action.param;
          if (value === 'interrupt') {
            const casterId = action.targetId ?? fieldThreats()[0]?.casterId;
            if (casterId) this.interruptCast(casterId, entityName);
          } else if (this.field.maneuver(entity.id, value, allyCharId)) {
            combatLog.add('script', `${entityName} · ${fieldOrderLabel(value, allyCharId)}`);
          }
          break;
        }
        case 'attack':
          this.processBasicAttack(entity, entityName, faction);
          break;

        case 'use_skill': {
          const skillId = action.param?.type === 'skill_id' ? action.param.value : null;
          if (!skillId) { console.warn('[script] use_skill: skill_id param is missing'); break; }
          const activeSkills = ecs.getComponent<ActiveSkillsComponent>(entity, 'activeSkills');
          if (activeSkills) {
            const idx = activeSkills.skills.findIndex(s => s.id === skillId);
            if (idx !== -1) this.activateSkill(entity.id, idx, 'script');
            else {
              const skill = ecs.getComponent<SkillComponent>(entity, 'skill');
              if (skill?.id === skillId && skill.currentCd <= 0) this.useSkill(entity, skill, entityName, faction);
            }
          } else {
            const skill = ecs.getComponent<SkillComponent>(entity, 'skill');
            if (skill?.id === skillId && skill.currentCd <= 0) this.useSkill(entity, skill, entityName, faction);
          }
          break;
        }

        case 'wait':
        case 'switch_target':
          break;
      }
    } finally {
      if (targetComp && overrideTarget) targetComp.targetId = savedTargetId;
    }
  }

  private useSkill(
    caster: Entity,
    skill: SkillComponent,
    casterName: string,
    faction: FactionComponent | undefined
  ) {
    if (skill.type === 'attack') {
      const targetComp = ecs.getComponent<TargetComponent>(caster, 'target');
      const targetSide = faction?.side === 'player' ? 'enemy' : 'player';
      const target = targetComp && targetSide ? this.acquireTarget(caster, targetComp, targetSide) : null;
      if (!targetComp || !target) {
        skill.currentCd = skill.cooldown;
        return;
      }

      if (this.field && skill.windup && faction?.side === 'enemy') {
        const unit = fieldUnit(caster.id);
        const pos = skill.windup.centeredOnCaster ? unit : fieldUnit(target.id);
        if (!unit || !pos || unit.threat) return;
        const { seconds, radius, displacement = 0, echo } = skill.windup;
        const partner = echo && this.livingAlly(caster, echo.allyCharId);
        const name = this.getEntitySkillDisplayName(caster, skill.id);
        unit.threat = {
          casterId: caster.id, name, x: pos.x, z: pos.z, radius,
          remaining: seconds, duration: seconds, displacement,
          echo: partner && echo ? { allyId: partner.id, power: echo.power, warning: echo.warning } : undefined,
        };
        combatLog.add('skill', `${casterName} готовит «${name}» · ${seconds.toLocaleString('ru-RU')} с`);
        if (partner) combatLog.add('skill', echo?.warning ?? 'Ветролов заряжает маяк · прерви «Око бури» или победи Ветролова');
        return;
      }

      const actualTarget = this.resolveGuardedTarget(target);
      const targetHealth = ecs.getComponent<HealthComponent>(actualTarget, 'health');
      const targetStats = ecs.getComponent<StatsComponent>(actualTarget, 'stats');
      const targetName = ecs.getComponent<NameComponent>(actualTarget, 'name')?.name || 'Unknown';
      const skillName = this.getEntitySkillDisplayName(caster, skill.id);

      if (targetHealth && targetStats) {
        const trace = this.createDamageTrace(caster, actualTarget, {
          source: 'skill',
          skillId: skill.id,
          originalAmount: skill.value,
          defense: targetStats.def,
        });
        const damage = trace.appliedAmount;
        const motion = this.beginMotion(caster, 'spell', actualTarget);
        this.recordSkillEvent(caster, skill.id, actualTarget);

        if (damage > 0) {
          targetHealth.current = Math.max(0, targetHealth.current - damage);
          console.log(`✨ [${casterName}] использует ${skillName} → [${targetName}]: ${damage} урона`);
          combatLog.add('skill', textf('battle.log.skillDamage', {
            actor: casterName,
            skill: skillName,
            target: targetName,
            amount: damage,
          }));
          this.emitDamage(actualTarget, damage, 'damage', motion);
          combatStats.recordDamageDealt(caster.id, damage);
          combatStats.recordDamageReceived(actualTarget.id, damage);
          this.applyOnHitEquipmentEffects(caster, actualTarget, damage);
          this.applyCharacterSkillEffects(caster, skill.id, actualTarget, damage);
        }

        skill.currentCd = skill.cooldown;
        this.applySkillUseEquipmentEffects(caster);

        if (skill.appliesStatus && damage > 0 && targetHealth.current > 0) {
          this.applyStatus(actualTarget, skill.appliesStatus);
          const statusName = skill.appliesStatus.type;
          console.log(`💫 [${casterName}] накладывает ${statusName} на [${targetName}]`);
        }

        combatStats.recordSkillUse(skill.id, faction?.side ?? 'enemy');
        if (targetHealth.current <= 0) {
          this.onEntityDefeated(actualTarget, caster);
        } else {
          this.tryPaladinCounterAttack(actualTarget, caster);
        }
      }
    } else if (skill.type === 'heal') {
      // Ищем союзника с наименьшим HP
      let healTarget: Entity | null = null;
      let minHpPercent = 1.0;

      for (const e of ecs.getEntities()) {
        const eFaction = ecs.getComponent<FactionComponent>(e, 'faction');
        const eHealth = ecs.getComponent<HealthComponent>(e, 'health');
        if (!eFaction || !eHealth) continue;
        if (eFaction.side !== faction?.side) continue;
        if (e.id === caster.id) continue; // Не лечим себя (если нужен self-heal, поменяем)

        const hpPercent = eHealth.current / eHealth.max;
        if (hpPercent < minHpPercent && hpPercent < 1.0) {
          minHpPercent = hpPercent;
          healTarget = e;
        }
      }

      const motion = this.beginMotion(caster, 'spell', healTarget);
      if (healTarget) {
        const targetHealth = ecs.getComponent<HealthComponent>(healTarget, 'health');
        const targetName = ecs.getComponent<NameComponent>(healTarget, 'name')?.name || 'Unknown';

        if (targetHealth) {
          const requestedHeal = Math.floor(skill.value * targetHealth.max);
          const trace = this.createHealTrace(caster, healTarget, requestedHeal, {
            source: 'skill',
            skillId: skill.id,
            appliedAmount: requestedHeal,
          });
          targetHealth.current = Math.min(targetHealth.max, targetHealth.current + trace.finalAmount);

          console.log(`💚 [${casterName}] лечит [${targetName}]: +${trace.appliedAmount} HP`);
          combatLog.add('skill', textf('battle.log.heal', {
            actor: casterName,
            target: targetName,
            amount: trace.appliedAmount,
          }));
          this.recordSkillEvent(caster, skill.id, healTarget);
          this.emitDamage(healTarget, trace.appliedAmount, 'heal', motion);
          combatStats.recordHeal(faction?.side ?? 'enemy');
          combatStats.recordHealingDone(caster.id, trace.appliedAmount);
          if (this.hasSkillUnlock(caster, SKILL_UNLOCK_KEYS.healerRegenerationCondition)) {
            this.applyStatus(healTarget, { type: 'regeneration', duration: 3, power: 1 });
          }
        }
      } else {
        console.log(`⚠️ [${casterName}] хотел лечить, но все союзники здоровы`);
      }

      skill.currentCd = skill.cooldown;
      this.recordSkillEvent(caster, skill.id);
      this.applySkillUseEquipmentEffects(caster);
      combatStats.recordSkillUse(skill.id, faction?.side ?? 'enemy');
    } else if (skill.type === 'taunt') {
      // Все атакующие враги переключаются на кастера
      for (const e of ecs.getEntities()) {
        const f = ecs.getComponent<FactionComponent>(e, 'faction');
        if (f?.side !== 'enemy') continue;
        const enemySkill = ecs.getComponent<SkillComponent>(e, 'skill');
        if (enemySkill?.type === 'heal') continue; // лекарей не перенаправляем
        const tc = ecs.getComponent<TargetComponent>(e, 'target');
        if (tc) tc.targetId = caster.id;
      }
      console.log(`🛡️ [${casterName}] Провокация! Враги переключились на него`);
      combatLog.add('skill', textf('battle.log.skillNamed', {
        actor: casterName,
        skill: text('battle.log.skill.taunt'),
      }));
      this.recordSkillEvent(caster, skill.id);
      if (this.hasSkillUnlock(caster, SKILL_UNLOCK_KEYS.paladinRalliedCondition)) {
        for (const ally of ecs.getEntities()) {
          const allyFaction = ecs.getComponent<FactionComponent>(ally, 'faction');
          const allyHealth = ecs.getComponent<HealthComponent>(ally, 'health');
          if (allyFaction?.side !== faction?.side || !allyHealth || allyHealth.current <= 0 || ally.id === caster.id) continue;
          this.applyStatus(ally, { type: 'rallied', duration: 6 });
        }
      }
      this.beginMotion(caster, 'spell');
      skill.currentCd = skill.cooldown;
      this.applySkillUseEquipmentEffects(caster);
      combatStats.recordSkillUse(skill.id, faction?.side ?? 'enemy');
    } else if (skill.type === 'buff') {
      const targets = this.resolveSkillTargets(caster, skill, faction, true);
      if (targets.length === 0 || !skill.appliesStatus) return;

      targets.forEach(target => this.applyStatus(target, skill.appliesStatus!));
      const targetNames = targets
        .map(target => ecs.getComponent<NameComponent>(target, 'name')?.name ?? text('battle.log.fallback.target'))
        .join(', ');
      combatLog.add('skill', textf('battle.log.skillTarget', {
        actor: casterName,
        skill: this.getEntitySkillDisplayName(caster, skill.id),
        target: targetNames,
      }));
      this.recordSkillEvent(caster, skill.id, targets[0]);
      this.beginMotion(caster, 'spell');
      skill.currentCd = skill.cooldown;
      this.applySkillUseEquipmentEffects(caster);
      combatStats.recordSkillUse(skill.id, faction?.side ?? 'enemy');
    } else if (skill.type === 'summon') {
      if (!skill.summon) return;
      const summonCount = ecs.getEntities().filter(entity =>
        ecs.getComponent<FactionComponent>(entity, 'faction')?.side === faction?.side &&
        ecs.getComponent<NameComponent>(entity, 'name')?.name === skill.summon?.template.name,
      ).length;
      if (summonCount >= skill.summon.limit) return;

      const summoned = this.createSummonedUnit(caster, skill.summon.template);
      const targetName = ecs.getComponent<NameComponent>(summoned, 'name')?.name ?? text('battle.log.fallback.summon');
      combatLog.add('skill', textf('battle.log.skillTarget', {
        actor: casterName,
        skill: this.getEntitySkillDisplayName(caster, skill.id),
        target: targetName,
      }));
      this.recordSkillEvent(caster, skill.id, summoned);
      this.beginMotion(caster, 'spell');
      skill.currentCd = skill.cooldown;
      this.applySkillUseEquipmentEffects(caster);
      combatStats.recordSkillUse(skill.id, faction?.side ?? 'enemy');
    }
  }

  private createDamageTrace(
    sourceEntity: Entity,
    target: Entity,
    input: {
      source: DamageCalculationSource;
      originalAmount: number;
      defense?: number;
      skillId?: string;
      statusType?: StatusEffect;
      includeModifiers?: boolean;
      includeCap?: boolean;
      includeShield?: boolean;
    },
  ): DamageCalculationTrace {
    const trace = calculateDamageTrace({
      sourceEntityId: sourceEntity.id,
      targetEntityId: target.id,
      source: input.source,
      skillId: input.skillId,
      statusType: input.statusType,
      originalAmount: input.originalAmount,
      defense: input.defense,
      modifiers: input.includeModifiers === false ? [] : this.getDamageModifiers(sourceEntity, target),
      cap: input.includeCap === false ? undefined : this.getIncomingDamageCap(target),
      shieldCapacity: input.includeShield === false ? undefined : this.getShieldCapacity(target),
    });
    this.applyShieldTrace(sourceEntity, target, trace);
    if (trace.modifiers.some(m => m.reason === 'parry')) {
      combatLog.add('attack', 'Дуэлянт отбил стрелу · отойди дальше');
    }
    if (this.field && trace.appliedAmount > 0) {
      for (const modifier of trace.modifiers) {
        if (modifier.reason !== 'guard_aura' && modifier.reason !== 'backstab') continue;
        const name = ecs.getComponent<NameComponent>(target, 'name')?.name ?? text('battle.log.fallback.target');
        if (modifier.reason === 'guard_aura') {
          combatLog.add('skill', `${name} · защита Эйтана · −35% урона`);
        } else {
          const actor = ecs.getComponent<NameComponent>(sourceEntity, 'name')?.name ?? text('battle.log.fallback.actor');
          combatLog.add('attack', `${actor} → ${name} · удар в спину · +30% урона`);
        }
      }
    }
    this.damageCalculationTraces.push(trace);
    return trace;
  }

  private createHealTrace(
    sourceEntity: Entity,
    target: Entity,
    originalAmount: number,
    input: {
      source: DamageCalculationSource;
      skillId?: string;
      statusType?: StatusEffect;
      appliedAmount?: number;
    },
  ): DamageCalculationTrace {
    const health = ecs.getComponent<HealthComponent>(target, 'health');
    const trace = calculateHealTrace({
      sourceEntityId: sourceEntity.id,
      targetEntityId: target.id,
      source: input.source,
      skillId: input.skillId,
      statusType: input.statusType,
      originalAmount,
      currentHp: health?.current ?? 0,
      maxHp: health?.max ?? 0,
      appliedAmount: input.appliedAmount,
    });
    this.damageCalculationTraces.push(trace);
    return trace;
  }

  private getShieldCapacity(target: Entity): number | null | undefined {
    const statusEffects = ecs.getComponent<StatusEffectsComponent>(target, 'statusEffects');
    if (!statusEffects) return undefined;
    const shield = statusEffects.effects.find(e => e.type === 'shield');
    if (!shield) return undefined;
    return shield.power ?? null;
  }

  private applyShieldTrace(source: Entity, target: Entity, trace: DamageCalculationTrace) {
    const shieldTrace = trace.shield;
    if (!shieldTrace || shieldTrace.absorbedAmount <= 0) return;
    const statusEffects = ecs.getComponent<StatusEffectsComponent>(target, 'statusEffects');
    const shield = statusEffects?.effects.find(e => e.type === 'shield');
    if (!statusEffects || !shield) return;

    this.pendingShieldImpacts.push(target.id);
    combatLog.add(trace.source === 'basic_attack' ? 'attack' : 'skill', textf('battle.log.absorbed', {
      actor: ecs.getComponent<NameComponent>(source, 'name')?.name ?? text('battle.log.fallback.actor'),
      target: ecs.getComponent<NameComponent>(target, 'name')?.name ?? text('battle.log.fallback.target'),
      amount: shieldTrace.absorbedAmount,
    }));
    if (shieldTrace.consumed) {
      shield.power = 0;
      statusEffects.effects = statusEffects.effects.filter(e => e !== shield);
      const name = ecs.getComponent<NameComponent>(target, 'name')?.name ?? '?';
      console.log(`🛡️ [${name}] щит разрушен`);
    } else {
      shield.power = shieldTrace.capacityAfter ?? 0;
    }
  }

  private updateBossPhase(entity: Entity) {
    const phase = ecs.getComponent<BossPhaseComponent>(entity, 'bossPhase');
    const health = ecs.getComponent<HealthComponent>(entity, 'health');
    if (!phase || !health || health.max <= 0) return;

    const hpRatio = health.current / health.max;
    let nextIndex = phase.currentPhaseIndex;
    for (let i = 0; i < phase.phases.length; i++) {
      if (hpRatio <= phase.phases[i].thresholdHpRatio) {
        nextIndex = i;
      }
    }
    if (nextIndex === phase.currentPhaseIndex) return;

    phase.currentPhaseIndex = nextIndex;
    const nextPhase = phase.phases[nextIndex];
    const skill = ecs.getComponent<SkillComponent>(entity, 'skill');
    if (skill) {
      skill.id = nextPhase.skill.id;
      skill.type = nextPhase.skill.type;
      skill.value = nextPhase.skill.value;
      skill.cooldown = nextPhase.skill.cooldown;
      skill.targetType = nextPhase.skill.targetType;
      skill.tags = nextPhase.skill.tags ? [...nextPhase.skill.tags] : undefined;
      skill.appliesStatus = nextPhase.skill.appliesStatus ? { ...nextPhase.skill.appliesStatus } : undefined;
      skill.windup = nextPhase.skill.windup;
      skill.summon = nextPhase.skill.summon ? {
        ...nextPhase.skill.summon,
        template: { ...nextPhase.skill.summon.template },
      } : undefined;
      skill.currentCd = 0;
    }

    const affinity = ecs.getComponent<DamageAffinityComponent>(entity, 'damageAffinity');
    if (affinity) {
      affinity.vulnerableTo = nextPhase.vulnerableTo;
      affinity.multiplier = nextPhase.vulnerabilityMultiplier;
      affinity.fallbackMultiplier = nextPhase.fallbackMultiplier;
    }

    const classComp = ecs.getComponent<CharacterClassComponent>(entity, 'characterClass');
    if (classComp) classComp.attackType = nextPhase.attackType;
    nextPhase.grantStatuses?.forEach(status => this.applyStatus(entity, status));
    if (nextPhase.freezeLink) {
      const { allyCharId, seconds } = nextPhase.freezeLink;
      const linked = this.livingAlly(entity, allyCharId);
      const victims = linked
        ? ecs.getEntities().filter(e => ecs.getComponent<FactionComponent>(e, 'faction')?.side === 'player')
        : [entity];
      for (const victim of victims) this.applyStatus(victim, { type: 'stun', duration: seconds });
      const source = linked && ecs.getComponent<NameComponent>(linked, 'name')?.name;
      const boss = ecs.getComponent<NameComponent>(entity, 'name')?.name;
      combatLog.add('skill', linked
        ? `${source} сковывает отряд льдом на ${seconds} с`
        : `Связь разорвана · ${boss} во льду на ${seconds} с`);
    }

    const name = ecs.getComponent<NameComponent>(entity, 'name')?.name ?? 'Босс';
    combatLog.add('skill', textf('battle.log.phaseChange', {
      actor: name,
      phase: nextPhase.label,
    }));
  }

  private resolveSkillTargets(
    caster: Entity,
    skill: SkillComponent,
    faction: FactionComponent | undefined,
    skipExistingStatus = false,
  ): Entity[] {
    const side = faction?.side;
    if (!side) return [];

    if (skill.targetType === 'self') {
      if (skipExistingStatus && skill.appliesStatus && this.hasStatus(caster, skill.appliesStatus.type)) return [];
      return [caster];
    }
    if (skill.targetType === 'lowest_hp_ally') {
      const target = this.findLowestHpAlly(caster, true, skipExistingStatus && skill.appliesStatus?.type === 'shield');
      return target ? [target] : [];
    }

    return ecs.getEntities().filter(entity => {
      const entityFaction = ecs.getComponent<FactionComponent>(entity, 'faction')?.side;
      const health = ecs.getComponent<HealthComponent>(entity, 'health');
      if (entityFaction !== side || !health || health.current <= 0) return false;
      if (skill.targetType === 'ally' && entity.id === caster.id) return false;
      if (skill.targetType !== 'all_allies' && skill.targetType !== 'ally') return false;
      if (skipExistingStatus && skill.appliesStatus && this.hasStatus(entity, skill.appliesStatus.type)) return false;
      return true;
    });
  }

  private hasStatus(entity: Entity, status: StatusEffect): boolean {
    return ecs.getComponent<StatusEffectsComponent>(entity, 'statusEffects')?.effects.some(effect => effect.type === status) ?? false;
  }

  private createSummonedUnit(caster: Entity, template: SummonUnitConfig): Entity {
    const transform = ecs.getComponent<TransformComponent>(caster, 'transform');
    const position = ecs.getComponent<BattlePositionComponent>(caster, 'battlePosition');
    const faction = ecs.getComponent<FactionComponent>(caster, 'faction')?.side ?? 'enemy';
    const summoned = ecs.createEntity();
    const baseX = transform?.x ?? 0;
    const baseY = transform?.y ?? 0;
    const offsetX = faction === 'player' ? 100 : -100;

    ecs.addComponent<TransformComponent>(summoned, 'transform', {
      x: baseX + offsetX,
      y: baseY + 20,
      width: template.width ?? 86,
      height: template.height ?? 86,
      color: template.color,
    });
    ecs.addComponent<StatsComponent>(summoned, 'stats', {
      atk: template.atk,
      def: template.def,
      attackCooldown: template.attackCooldown,
    });
    ecs.addComponent<HealthComponent>(summoned, 'health', { current: template.hp, max: template.hp });
    ecs.addComponent<CooldownComponent>(summoned, 'cooldown', { current: 0, max: template.attackCooldown });
    ecs.addComponent<NameComponent>(summoned, 'name', { name: template.name });
    ecs.addComponent<FactionComponent>(summoned, 'faction', { side: faction });
    ecs.addComponent<BattlePositionComponent>(summoned, 'battlePosition', {
      row: position?.row ?? 'front',
      summoned: true,
    });
    ecs.addComponent<TargetComponent>(summoned, 'target', { targetId: null });
    if (template.characterClass) {
      ecs.addComponent<CharacterClassComponent>(summoned, 'characterClass', {
        characterClass: template.characterClass,
        attackType: template.attackType,
      });
    }
    this.field?.spawn(summoned);
    this.assignPreferredTarget(summoned.id);
    replayRecorder.registerParticipants([{
      entityId: summoned.id,
      name: template.name,
      side: faction,
      maxHp: template.hp,
      charId: template.charId,
    }]);
    return summoned;
  }

  private applyCharacterSkillEffects(caster: Entity, skillId: string, target: Entity, damage: number) {
    if (damage <= 0) return;
    const casterHealth = ecs.getComponent<HealthComponent>(caster, 'health');
    const charId = ecs.getComponent<CharIdComponent>(caster, 'charId')?.charId;
    if (charId && archetype(charId) === 'kaios' && casterHealth) {
      const hpRatio = casterHealth.current / casterHealth.max;
      if (skillId === 'frenzy_strike' || skillId === 'blood_cleave' || hpRatio <= 0.35) {
        this.healEntity(caster, Math.max(4, Math.floor(damage * 0.25)), {
          source: skillId === 'basic_attack' ? 'basic_attack' : 'skill',
          sourceEntity: caster,
          skillId,
        });
      }
    }

    if (skillId === 'weakening_hex') {
      this.applyStatus(target, { type: 'weakened', duration: 5, power: 1 });
    }
  }

  private hasSkillUnlock(entity: Entity, key: string): boolean {
    const charId = ecs.getComponent<CharIdComponent>(entity, 'charId')?.charId;
    return !!charId && isUnlocked(charId, key);
  }

  private getEquipmentItems(entity: Entity): EquipmentItem[] {
    const charId = ecs.getComponent<CharIdComponent>(entity, 'charId')?.charId;
    return charId ? roster.getEquippedItems(charId) : [];
  }

  private getIncomingDamageCap(target: Entity): number | undefined {
    const caps = this.getEquipmentItems(target)
      .map(item => item.maxIncomingDamage)
      .filter((cap): cap is number => typeof cap === 'number' && cap > 0);
    return caps.length > 0 ? Math.min(...caps) : undefined;
  }

  private healEntity(
    entity: Entity,
    amount: number,
    traceSource: {
      source: DamageCalculationSource;
      sourceEntity?: Entity;
      skillId?: string;
      statusType?: StatusEffect;
    } = { source: 'equipment' },
  ) {
    if (amount <= 0) return;
    const health = ecs.getComponent<HealthComponent>(entity, 'health');
    if (!health || health.current <= 0) return;
    const trace = this.createHealTrace(traceSource.sourceEntity ?? entity, entity, amount, {
      source: traceSource.source,
      skillId: traceSource.skillId,
      statusType: traceSource.statusType,
    });
    if (trace.finalAmount <= 0) return;
    health.current += trace.finalAmount;
    this.emitDamage(entity, trace.appliedAmount, 'heal');
  }

  private applyOnHitEquipmentEffects(attacker: Entity, target: Entity, damage: number) {
    if (damage <= 0) return;
    const targetHealth = ecs.getComponent<HealthComponent>(target, 'health');
    if (!targetHealth || targetHealth.current <= 0) return;
    for (const item of this.getEquipmentItems(attacker)) {
      if (item.onHitStatus) {
        this.applyStatus(target, item.onHitStatus);
      }
    }
  }

  private applySkillUseEquipmentEffects(entity: Entity) {
    for (const item of this.getEquipmentItems(entity)) {
      const healAmount = item.relicEffect?.selfHealOnSkillUse;
      if (healAmount) this.healEntity(entity, healAmount, { source: 'equipment', sourceEntity: entity });
    }
  }

  private applyKillEquipmentEffects(entity: Entity | undefined) {
    if (!entity) return;
    for (const item of this.getEquipmentItems(entity)) {
      const healAmount = item.relicEffect?.killHeal;
      if (healAmount) this.healEntity(entity, healAmount, { source: 'equipment', sourceEntity: entity });
    }
  }

  private getDamageModifiers(attacker: Entity, target: Entity): DamageModifierInput[] {
    const modifiers: DamageModifierInput[] = [];
    const attackerFaction = ecs.getComponent<FactionComponent>(attacker, 'faction')?.side;
    const targetFaction = ecs.getComponent<FactionComponent>(target, 'faction')?.side;
    const attackerAttackType = ecs.getComponent<CharacterClassComponent>(attacker, 'characterClass')?.attackType;
    const attackerEffects = ecs.getComponent<StatusEffectsComponent>(attacker, 'statusEffects');
    const targetEffects = ecs.getComponent<StatusEffectsComponent>(target, 'statusEffects');
    const affinity = ecs.getComponent<DamageAffinityComponent>(target, 'damageAffinity');
    if (this.field && attackerFaction === 'enemy' && isGuarded(target.id)) {
      modifiers.push({ reason: 'guard_aura', multiplier: 0.65 });
    }
    if (this.field && backstab(attacker.id, target.id)) {
      modifiers.push({ reason: 'backstab', multiplier: 1.3 });
    }
    if (this.field && attackerAttackType === 'ranged' && ecs.hasComponent(target, 'parryCloseShots') &&
        parriesShot(attacker.id, target.id)) {
      modifiers.push({ reason: 'parry', multiplier: 0.1 });
    }

    if (
      attackerFaction === 'player' &&
      targetFaction === 'enemy' &&
      targetEffects?.effects.some(effect => effect.type === 'marked')
    ) {
      modifiers.push({ reason: 'marked', multiplier: 1.15 });
    }

    if (attackerEffects?.effects.some(effect => effect.type === 'rallied')) {
      modifiers.push({ reason: 'rallied', multiplier: 1.1 });
    }

    if (attackerEffects?.effects.some(effect => effect.type === 'weakened')) {
      modifiers.push({ reason: 'attacker_weakened', multiplier: 0.85 });
    }

    if (targetEffects?.effects.some(effect => effect.type === 'weakened')) {
      modifiers.push({ reason: 'target_weakened', multiplier: 1.15 });
    }

    if (affinity && attackerAttackType) {
      modifiers.push({
        reason: 'damage_affinity',
        multiplier: affinity.vulnerableTo === attackerAttackType
        ? affinity.multiplier
        : (affinity.fallbackMultiplier ?? 1),
      });
    }

    for (const item of this.getEquipmentItems(attacker)) {
      const bonus = item.relicEffect?.bonusDamageVsStatuses;
      if (
        bonus &&
        targetEffects?.effects.some(effect => bonus.statuses.includes(effect.type))
      ) {
        modifiers.push({ reason: 'equipment_bonus', multiplier: bonus.multiplier, sourceId: item.id });
      }
    }

    return modifiers;
  }

  private resolveGuardedTarget(target: Entity): Entity {
    const cover = ecs.getComponent<CoverGuardComponent>(target, 'coverGuard');
    if (!cover) return target;

    const guardian = ecs.getEntity(cover.guardedById);
    const guardianHealth = guardian ? ecs.getComponent<HealthComponent>(guardian, 'health') : null;
    if (!guardian || !guardianHealth || guardianHealth.current <= 0 || guardian.id === target.id) {
      ecs.removeComponent(target, 'coverGuard');
      return target;
    }

    ecs.removeComponent(target, 'coverGuard');
    const targetName = ecs.getComponent<NameComponent>(target, 'name')?.name ?? 'Союзник';
    const guardianName = ecs.getComponent<NameComponent>(guardian, 'name')?.name ?? 'Эйтан';
    combatLog.add('skill', textf('battle.log.cover', {
      actor: guardianName,
      target: targetName,
    }));
    return guardian;
  }

  private applyStatus(target: Entity, status: { type: StatusEffect; duration: number; power?: number }) {
    let statusEffects = ecs.getComponent<StatusEffectsComponent>(target, 'statusEffects');
    if (!statusEffects) {
      ecs.addComponent<StatusEffectsComponent>(target, 'statusEffects', { effects: [] });
      statusEffects = ecs.getComponent<StatusEffectsComponent>(target, 'statusEffects')!;
    }
    statusEffects.effects = statusEffects.effects.filter(e => e.type !== status.type);
    statusEffects.effects.push({ type: status.type, duration: status.duration, power: status.power });
    if (status.type === 'stun' && this.field) this.stopCast(target, 'Оглушение');
  }

  private beginMotion(source: Entity, state: AnimationEvent['state'], target?: Entity | null) {
    const animation: AnimationEvent = { entityId: source.id, state, targetId: target?.id };
    if (this.animatedActions || this.field) {
      const kind = ecs.getComponent<CharacterClassComponent>(source, 'characterClass');
      const actor = ecs.getComponent<CharIdComponent>(source, 'charId')?.charId;
      // The boss may change damage affinity between phases while still carrying a sword.
      animation.closeIn = !!target && (kind?.attackType === 'melee' || actor === 'chapter2_boss');
      if (animation.closeIn && target) this.field?.approach(source.id, target.id);
      this.actions.start(source.id, animation.closeIn ? meleeSeconds : castSeconds);
    }
    this.pendingAnimations.push(animation);
    return animation;
  }

  private emitDamage(target: Entity, amount: number, type: 'damage' | 'heal', animation?: AnimationEvent) {
    const transform = ecs.getComponent<TransformComponent>(target, 'transform');
    const faction = ecs.getComponent<FactionComponent>(target, 'faction')?.side ?? 'enemy';
    if (transform) {
      const event: DamageEvent = {
        targetId: target.id,
        x: transform.x + transform.width / 2,
        y: transform.y,
        amount,
        faction,
        type,
      };
      this.pendingEvents.push(event);
      // A volley, damage over time and healing can all land on one unit in one tick.
      if (animation) (animation.impacts ??= []).push(event);
    }
    if (type === 'damage') {
      ecs.addComponent<HitFlashComponent>(target, 'hitFlash', { timeLeft: 0.15 });
      scriptEngine.markAttacked(target.id);
    }
    const health = ecs.getComponent<HealthComponent>(target, 'health');
    if (health) {
      replayRecorder.record({
        type: 'hp_change',
        who: target.id,
        hp: health.current,
        maxHp: health.max,
        delta: amount,
        change: type,
      });
    }
  }

  private recordAttackEvent(attacker: Entity, target: Entity, damage: number) {
    if (damage <= 0) return;
    replayRecorder.record({
      type: 'attack',
      from: attacker.id,
      to: target.id,
      dmg: damage,
    });
  }

  private recordSkillEvent(caster: Entity, skillId: string, target?: Entity) {
    replayRecorder.record({
      type: 'skill',
      who: caster.id,
      skill: skillId,
      target: target?.id,
    });
  }

  private recordRuleFired(entity: Entity, ruleId: string) {
    const charId = ecs.getComponent<CharIdComponent>(entity, 'charId')?.charId;
    if (!charId) return;
    const rule = scriptEngine.getEntityRules(entity.id).rules.find(candidate => candidate.id === ruleId);
    replayRecorder.record({
      type: 'rule_fired',
      charId,
      ruleId,
      ruleLabel: rule ? getRuleLabel(rule, charId) : ruleId,
    });
  }

  private processBasicAttack(
    attacker: Entity,
    attackerName: string,
    faction: FactionComponent | undefined
  ) {
    const stats = ecs.getComponent<StatsComponent>(attacker, 'stats');
    const cd = ecs.getComponent<CooldownComponent>(attacker, 'cooldown');
    const targetComp = ecs.getComponent<TargetComponent>(attacker, 'target');

    const targetSide = faction?.side === 'player' ? 'enemy' : 'player';
    const target = stats && cd && targetComp && targetSide
      ? this.acquireTarget(attacker, targetComp, targetSide)
      : null;

    if (!stats || !cd || !targetComp || !target) return;

    if (cd.current <= 0) {
      const actualTarget = this.resolveGuardedTarget(target);
      const targetHealth = ecs.getComponent<HealthComponent>(actualTarget, 'health');
      const targetStats = ecs.getComponent<StatsComponent>(actualTarget, 'stats');
      const targetName = ecs.getComponent<NameComponent>(actualTarget, 'name')?.name || 'Unknown';

      if (targetHealth && targetStats) {
        // Пассивка Лиры: Накопленный импульс — +5% урона за каждый удар по одной цели, макс. +25%
        const attackerCharId = ecs.getComponent<CharIdComponent>(attacker, 'charId')?.charId;
        const passiveState = ecs.getComponent<PassiveStateComponent>(attacker, 'passiveState');
        let damageMultiplier = 1.0;
        if (attackerCharId === 'archer' && passiveState) {
          if (passiveState.lastTargetId !== targetComp.targetId) {
            passiveState.consecutiveHits = 0;
            passiveState.lastTargetId = targetComp.targetId;
          }
          // Вычисляем множитель со следующим стаком, но инкрементируем только при реальном уроне
          const pendingHits = Math.min(5, passiveState.consecutiveHits + 1);
          damageMultiplier = 1 + pendingHits * 0.05;
        }

        const trace = this.createDamageTrace(attacker, actualTarget, {
          source: 'basic_attack',
          originalAmount: stats.atk * damageMultiplier,
          defense: targetStats.def,
        });
        const damage = trace.appliedAmount;
        const motion = this.beginMotion(attacker, 'attack', actualTarget);

        if (damage > 0) {
          if (attackerCharId === 'archer' && passiveState) {
            passiveState.consecutiveHits = Math.min(5, passiveState.consecutiveHits + 1);
            if (passiveState.consecutiveHits > 0) {
              console.log(`✨ Импульс Лиры: x${damageMultiplier.toFixed(2)} (${passiveState.consecutiveHits} стак)`);
            }
          }
          targetHealth.current = Math.max(0, targetHealth.current - damage);
          console.log(`⚔️ [${attackerName}] атакует [${targetName}]: ${damage} урона. (HP: ${targetHealth.current}/${targetHealth.max})`);
          combatLog.add('attack', textf('battle.log.damage', {
            actor: attackerName,
            target: targetName,
            amount: damage,
          }));
          this.recordAttackEvent(attacker, actualTarget, damage);
          this.emitDamage(actualTarget, damage, 'damage', motion);
          combatStats.recordDamageDealt(attacker.id, damage);
          combatStats.recordDamageReceived(actualTarget.id, damage);
          this.applyOnHitEquipmentEffects(attacker, actualTarget, damage);
          this.applyCharacterSkillEffects(attacker, 'basic_attack', actualTarget, damage);
        }

        cd.current = stats.attackCooldown;

        if (targetHealth.current <= 0) {
          this.onEntityDefeated(actualTarget, attacker);
        } else {
          this.tryPaladinCounterAttack(actualTarget, attacker);
        }
      }
    }
  }

  private tryPaladinCounterAttack(paladin: Entity, attacker: Entity) {
    const charId = ecs.getComponent<CharIdComponent>(paladin, 'charId')?.charId;
    const paladinFaction = ecs.getComponent<FactionComponent>(paladin, 'faction');
    if (charId !== 'paladin' || paladinFaction?.side !== 'player') return;
    if (this.field?.hold(paladin.id, attacker.id)) return;
    if (Math.random() >= 0.15) return;

    const paladinStats = ecs.getComponent<StatsComponent>(paladin, 'stats');
    const attackerStats = ecs.getComponent<StatsComponent>(attacker, 'stats');
    const attackerHealth = ecs.getComponent<HealthComponent>(attacker, 'health');
    if (!paladinStats || !attackerStats || !attackerHealth || attackerHealth.current <= 0) return;

    const trace = this.createDamageTrace(paladin, attacker, {
      source: 'counterattack',
      originalAmount: paladinStats.atk,
      defense: attackerStats.def,
    });
    const finalCounterDmg = trace.appliedAmount;
    attackerHealth.current = Math.max(0, attackerHealth.current - finalCounterDmg);
    const paladinName = ecs.getComponent<NameComponent>(paladin, 'name')?.name ?? 'Эйтан';
    const attackerName = ecs.getComponent<NameComponent>(attacker, 'name')?.name ?? 'Враг';
    if (finalCounterDmg > 0) {
      combatLog.add('skill', textf('battle.log.skillDamage', {
        actor: paladinName, skill: text('hero.paladin.passive.name'), target: attackerName, amount: finalCounterDmg,
      }));
    }
    console.log(`🛡️ [${paladinName}] Контрудар → [${attackerName}]: ${finalCounterDmg} урона`);
    this.recordAttackEvent(paladin, attacker, finalCounterDmg);
    // A passive riposte must not interrupt a skill or an ongoing charge.
    const counter = this.actionRemaining(paladin.id) ? undefined : this.beginMotion(paladin, 'attack', attacker);
    this.emitDamage(attacker, finalCounterDmg, 'damage', counter);
    this.applyOnHitEquipmentEffects(paladin, attacker, finalCounterDmg);
    if (attackerHealth.current <= 0) this.onEntityDefeated(attacker, paladin);
  }

  private logAreaDamage(actor: string, skill: string, damage: Map<Entity, number>) {
    if (!damage.size) {
      combatLog.add('skill', textf('battle.log.skillNamed', { actor, skill }));
      return;
    }
    const target = Array.from(damage, ([entity, amount]) => {
      const name = ecs.getComponent<NameComponent>(entity, 'name')?.name ?? text('battle.log.fallback.target');
      return `${name} −${amount.toLocaleString('ru-RU')}`;
    }).join(', ');
    combatLog.add('skill', textf('battle.log.skillTarget', { actor, skill, target }));
  }

  private onEntityDefeated(entity: Entity, killer?: Entity) {
    const name = ecs.getComponent<NameComponent>(entity, 'name')?.name || 'Unknown';
    const faction = ecs.getComponent<FactionComponent>(entity, 'faction');
    const charId = ecs.getComponent<CharIdComponent>(entity, 'charId')?.charId;
    combatStats.recordDefeat(name, faction?.side ?? 'enemy');
    if (faction?.side === 'player') this.onAllyDefeated?.();
    console.log(`💀 [${name}] повержен!`);
    combatLog.add('death', textf('battle.log.death', { target: name }));
    replayRecorder.record({ type: 'death', who: entity.id });
    this.applyKillEquipmentEffects(killer);

    if (charId === 'swamp_shaman') {
      for (const ally of ecs.getEntities()) {
        if (ecs.getComponent<FactionComponent>(ally, 'faction')?.side !== faction?.side) continue;
        const statusEffects = ecs.getComponent<StatusEffectsComponent>(ally, 'statusEffects');
        if (!statusEffects) continue;
        statusEffects.effects = statusEffects.effects.filter(effect => effect.type !== 'rallied');
      }
    }

    // Переключаем цели у всех, кто целился в этого врага, на нового врага
    for (const e of ecs.getEntities()) {
      const tc = ecs.getComponent<TargetComponent>(e, 'target');
      if (!tc || tc.targetId !== entity.id) continue;

      const eFaction = ecs.getComponent<FactionComponent>(e, 'faction');
      const targetSide = eFaction?.side === 'player' ? 'enemy' : 'player';
      const newTarget = targetSide ? this.findPreferredTarget(e, targetSide, entity.id) : null;
      tc.targetId = newTarget?.id ?? null;

      if (newTarget) {
        const newName = ecs.getComponent<NameComponent>(newTarget, 'name')?.name;
        const eName = ecs.getComponent<NameComponent>(e, 'name')?.name;
        console.log(`🎯 [${eName}] автоматически переключился на [${newName}]`);
      }
    }

    ecs.removeEntity(entity.id);
    this.checkBattleEnd();
  }

  public triggerBasicAttack(entityId: string, source: 'manual' | 'script' = 'manual'): boolean {
    if (this.resolvedOutcome || this.actionRemaining(entityId)) return false;
    if (source === 'manual') this.recordManualInput();
    const entity = ecs.getEntity(entityId);
    if (!entity) return false;
    const se = ecs.getComponent<StatusEffectsComponent>(entity, 'statusEffects');
    if (se?.effects.some(e => e.type === 'stun')) return false;
    const name = ecs.getComponent<NameComponent>(entity, 'name')?.name ?? 'Игрок';
    const faction = ecs.getComponent<FactionComponent>(entity, 'faction');
    this.processBasicAttack(entity, name, faction);
    return true;
  }

  public assignPreferredTarget(entityId: string): string | null {
    const entity = ecs.getEntity(entityId);
    if (!entity) return null;
    const targetComp = ecs.getComponent<TargetComponent>(entity, 'target');
    const targetSide = this.getOpposingSide(entity);
    if (!targetComp || !targetSide) return null;
    const target = this.findPreferredTarget(entity, targetSide);
    targetComp.targetId = target?.id ?? null;
    return target?.id ?? null;
  }

  activateEntitySkill(entityId: string, source: 'manual' | 'script' = 'manual'): boolean {
    if (this.resolvedOutcome || this.actionRemaining(entityId)) return false;
    if (source === 'manual') this.recordManualInput();
    const entity = ecs.getEntity(entityId);
    if (!entity) return false;
    if (this.animatedActions && this.hasStatus(entity, 'stun')) return false;
    const skill = ecs.getComponent<SkillComponent>(entity, 'skill');
    if (!skill) return false;
    if (skill.currentCd > 0) {
      console.log(`⏳ [${this.getEntitySkillDisplayName(entity, skill.id)}] ещё на кулдауне: ${skill.currentCd.toFixed(1)}с`);
      return false;
    }
    const name = ecs.getComponent<NameComponent>(entity, 'name')?.name ?? 'Unknown';
    const faction = ecs.getComponent<FactionComponent>(entity, 'faction');
    this.useSkill(entity, skill, name, faction);
    return true;
  }

  activateSkill(playerId: string, skillIndex: number, source: 'manual' | 'script' = 'manual'): boolean {
    if (this.resolvedOutcome || this.actionRemaining(playerId)) return false;
    if (source === 'manual') this.recordManualInput();
    const player = ecs.getEntity(playerId);
    if (!player) return false;

    const se = ecs.getComponent<StatusEffectsComponent>(player, 'statusEffects');
    if (se?.effects.some(e => e.type === 'stun')) return false;

    const activeSkills = ecs.getComponent<ActiveSkillsComponent>(player, 'activeSkills');
    if (!activeSkills || !activeSkills.skills[skillIndex]) return false;

    const skill = activeSkills.skills[skillIndex];
    if (skill.currentCd > 0) {
      console.log(`⏳ [${skill.name}] ещё на кулдауне: ${skill.currentCd.toFixed(1)}с`);
      return false;
    }

    const stats = ecs.getComponent<StatsComponent>(player, 'stats');
    if (!stats) return false;

    const playerName = ecs.getComponent<NameComponent>(player, 'name')?.name || 'Игрок';

    if (skill.id === 'precise_shot') {
      const targetComp = ecs.getComponent<TargetComponent>(player, 'target');
      if (!targetComp?.targetId) {
        console.log(`⚠️ [${skill.name}]: нет цели`);
        return false;
      }
      const target = ecs.getEntity(targetComp.targetId);
      if (!target) return false;

      const actualTarget = this.resolveGuardedTarget(target);
      const targetHealth = ecs.getComponent<HealthComponent>(actualTarget, 'health');
      const targetStats = ecs.getComponent<StatsComponent>(actualTarget, 'stats');
      if (!targetHealth || !targetStats) return false;

      const targetName = ecs.getComponent<NameComponent>(actualTarget, 'name')?.name || 'Unknown';
      const trace = this.createDamageTrace(player, actualTarget, {
        source: 'active_skill',
        skillId: skill.id,
        originalAmount: 2.5 * stats.atk,
        defense: targetStats.def,
      });
      const damage = trace.appliedAmount;
      const motion = this.beginMotion(player, 'spell', actualTarget);
      this.recordSkillEvent(player, skill.id, actualTarget);
      if (damage > 0) {
        targetHealth.current = Math.max(0, targetHealth.current - damage);
        console.log(`🎯 [${playerName}] Точный выстрел → [${targetName}]: ${damage} урона`);
        combatLog.add('skill', textf('battle.log.skillDamage', {
          actor: playerName,
          skill: text('battle.log.skill.preciseShot'),
          target: targetName,
          amount: damage,
        }));
        this.emitDamage(actualTarget, damage, 'damage', motion);
        combatStats.recordDamageDealt(player.id, damage);
        combatStats.recordDamageReceived(actualTarget.id, damage);
        this.applyOnHitEquipmentEffects(player, actualTarget, damage);
      }
      skill.currentCd = skill.cooldown;
      this.applySkillUseEquipmentEffects(player);
      combatStats.recordSkillUse(skill.id, 'player');
      if (targetHealth.current <= 0) this.onEntityDefeated(actualTarget, player);
      return true;

    } else if (skill.id === 'volley') {
      const enemies = ecs.getEntities().filter(e => {
        const f = ecs.getComponent<FactionComponent>(e, 'faction');
        const h = ecs.getComponent<HealthComponent>(e, 'health');
        return f?.side === 'enemy' && h && h.current > 0;
      });

      if (enemies.length === 0) {
        console.log(`⚠️ [${skill.name}]: нет врагов`);
        return false;
      }

      const hits = new Map<Entity, number>();
      this.recordSkillEvent(player, skill.id);
      const motion = this.beginMotion(player, 'spell');
      motion.targetIds = [];
      const toDefeat = new Map<string, Entity>();
      for (const enemy of enemies) {
        const actualTarget = this.resolveGuardedTarget(enemy);
        const actualTargetHealth = ecs.getComponent<HealthComponent>(actualTarget, 'health');
        const actualTargetStats = ecs.getComponent<StatsComponent>(actualTarget, 'stats');
        const actualTargetName = ecs.getComponent<NameComponent>(actualTarget, 'name')?.name || 'Unknown';
        if (!actualTargetHealth || !actualTargetStats) continue;

        const trace = this.createDamageTrace(player, actualTarget, {
          source: 'active_skill',
          skillId: skill.id,
          originalAmount: 0.8 * stats.atk,
          defense: actualTargetStats.def,
        });
        motion.targetIds.push(actualTarget.id);
        const damage = trace.appliedAmount;
        if (damage > 0) {
          actualTargetHealth.current = Math.max(0, actualTargetHealth.current - damage);
          hits.set(actualTarget, (hits.get(actualTarget) ?? 0) + damage);
          console.log(`💥 [${playerName}] Залп → [${actualTargetName}]: ${damage} урона`);
          this.emitDamage(actualTarget, damage, 'damage', motion);
          combatStats.recordDamageDealt(player.id, damage);
          combatStats.recordDamageReceived(actualTarget.id, damage);
          this.applyOnHitEquipmentEffects(player, actualTarget, damage);
        }
        if (actualTargetHealth.current <= 0) toDefeat.set(actualTarget.id, actualTarget);
      }
      this.logAreaDamage(playerName, text('battle.log.skill.volley'), hits);
      skill.currentCd = skill.cooldown;
      this.applySkillUseEquipmentEffects(player);
      combatStats.recordSkillUse(skill.id, 'player');
      for (const dead of toDefeat.values()) this.onEntityDefeated(dead, player);
      return true;
    } else if (skill.id === 'mark') {
      const targetComp = ecs.getComponent<TargetComponent>(player, 'target');
      if (!targetComp?.targetId) return false;
      const target = ecs.getEntity(targetComp.targetId);
      const targetHealth = target ? ecs.getComponent<HealthComponent>(target, 'health') : null;
      if (!target || !targetHealth || targetHealth.current <= 0) return false;

      this.applyStatus(target, { type: 'marked', duration: 6 });
      combatLog.add('skill', textf('battle.log.skillTarget', {
        actor: playerName, skill: text('status.marked.label'),
        target: ecs.getComponent<NameComponent>(target, 'name')?.name ?? text('battle.log.fallback.target'),
      }));
      this.recordSkillEvent(player, skill.id, target);
      this.beginMotion(player, 'spell');
      skill.currentCd = skill.cooldown;
      this.applySkillUseEquipmentEffects(player);
      combatStats.recordSkillUse(skill.id, 'player');
      return true;
    } else if (skill.id === 'shrapnel') {
      const enemies = ecs.getEntities().filter(entity => {
        const faction = ecs.getComponent<FactionComponent>(entity, 'faction');
        const health = ecs.getComponent<HealthComponent>(entity, 'health');
        return faction?.side === 'enemy' && !!health && health.current > 0;
      });
      if (enemies.length === 0) return false;

      const target = enemies.reduce((best, candidate) => {
        const bestDef = ecs.getComponent<StatsComponent>(best, 'stats')?.def ?? -Infinity;
        const candidateDef = ecs.getComponent<StatsComponent>(candidate, 'stats')?.def ?? -Infinity;
        return candidateDef > bestDef ? candidate : best;
      });

      const targetComp = ecs.getComponent<TargetComponent>(player, 'target');
      if (targetComp) targetComp.targetId = target.id;

      const actualTarget = this.resolveGuardedTarget(target);
      const targetHealth = ecs.getComponent<HealthComponent>(actualTarget, 'health');
      const targetStats = ecs.getComponent<StatsComponent>(actualTarget, 'stats');
      if (!targetHealth || !targetStats) return false;

      const targetName = ecs.getComponent<NameComponent>(actualTarget, 'name')?.name || 'Unknown';
      const trace = this.createDamageTrace(player, actualTarget, {
        source: 'active_skill',
        skillId: skill.id,
        originalAmount: 1.2 * stats.atk,
        defense: targetStats.def,
      });
      const damage = trace.appliedAmount;
      const motion = this.beginMotion(player, 'spell', actualTarget);
      this.recordSkillEvent(player, skill.id, actualTarget);
      if (damage > 0) {
        targetHealth.current = Math.max(0, targetHealth.current - damage);
        combatLog.add('skill', textf('battle.log.skillDamage', {
          actor: playerName,
          skill: text('battle.log.skill.shrapnel'),
          target: targetName,
          amount: damage,
        }));
        this.emitDamage(actualTarget, damage, 'damage', motion);
        combatStats.recordDamageDealt(player.id, damage);
        combatStats.recordDamageReceived(actualTarget.id, damage);
        this.applyOnHitEquipmentEffects(player, actualTarget, damage);
      }

      skill.currentCd = skill.cooldown;
      this.applySkillUseEquipmentEffects(player);
      combatStats.recordSkillUse(skill.id, 'player');
      if (targetHealth.current <= 0) this.onEntityDefeated(actualTarget, player);
      return true;
    } else if (skill.id === 'piercing_shot') {
      const targetComp = ecs.getComponent<TargetComponent>(player, 'target');
      if (!targetComp?.targetId) return false;
      const target = ecs.getEntity(targetComp.targetId);
      if (!target) return false;
      const actualTarget = this.resolveGuardedTarget(target);
      const targetHealth = ecs.getComponent<HealthComponent>(actualTarget, 'health');
      const targetStats = ecs.getComponent<StatsComponent>(actualTarget, 'stats');
      if (!targetHealth || !targetStats || targetHealth.current <= 0) return false;

      const charId = ecs.getComponent<CharIdComponent>(player, 'charId')?.charId ?? '';
      const hasCapstone = isNodeUnlocked(charId, 'archer_accuracy_5');
      const wounded = targetHealth.current / targetHealth.max <= 0.35;
      const trace = this.createDamageTrace(player, actualTarget, {
        source: 'active_skill',
        skillId: skill.id,
        originalAmount: (hasCapstone && wounded ? 1.65 : 1.35) * stats.atk,
        defense: Math.max(0, targetStats.def * 0.5),
      });
      const damage = trace.appliedAmount;
      const motion = this.beginMotion(player, 'spell', actualTarget);
      this.recordSkillEvent(player, skill.id, actualTarget);
      if (damage > 0) {
        targetHealth.current = Math.max(0, targetHealth.current - damage);
        const targetName = ecs.getComponent<NameComponent>(actualTarget, 'name')?.name || 'Unknown';
        combatLog.add('skill', textf('battle.log.skillDamage', {
          actor: playerName,
          skill: text('battle.log.skill.piercingShot'),
          target: targetName,
          amount: damage,
        }));
        this.emitDamage(actualTarget, damage, 'damage', motion);
        combatStats.recordDamageDealt(player.id, damage);
        combatStats.recordDamageReceived(actualTarget.id, damage);
        this.applyOnHitEquipmentEffects(player, actualTarget, damage);
      }

      skill.currentCd = skill.cooldown;
      this.applySkillUseEquipmentEffects(player);
      combatStats.recordSkillUse(skill.id, 'player');
      if (targetHealth.current <= 0) this.onEntityDefeated(actualTarget, player);
      return true;
    } else if (skill.id === 'pinning_shot') {
      const targetComp = ecs.getComponent<TargetComponent>(player, 'target');
      if (!targetComp?.targetId) return false;
      const target = ecs.getEntity(targetComp.targetId);
      if (!target) return false;
      const actualTarget = this.resolveGuardedTarget(target);
      const targetHealth = ecs.getComponent<HealthComponent>(actualTarget, 'health');
      const targetStats = ecs.getComponent<StatsComponent>(actualTarget, 'stats');
      if (!targetHealth || !targetStats || targetHealth.current <= 0) return false;

      const trace = this.createDamageTrace(player, actualTarget, {
        source: 'active_skill',
        skillId: skill.id,
        originalAmount: 0.8 * stats.atk,
        defense: targetStats.def,
      });
      const damage = trace.appliedAmount;
      const motion = this.beginMotion(player, 'spell', actualTarget);
      this.recordSkillEvent(player, skill.id, actualTarget);
      if (damage > 0) {
        targetHealth.current = Math.max(0, targetHealth.current - damage);
        const targetName = ecs.getComponent<NameComponent>(actualTarget, 'name')?.name || 'Unknown';
        combatLog.add('skill', textf('battle.log.skillDamage', {
          actor: playerName,
          skill: text('battle.log.skill.pinningShot'),
          target: targetName,
          amount: damage,
        }));
        this.emitDamage(actualTarget, damage, 'damage', motion);
        combatStats.recordDamageDealt(player.id, damage);
        combatStats.recordDamageReceived(actualTarget.id, damage);
        this.applyOnHitEquipmentEffects(player, actualTarget, damage);
      }
      this.applyStatus(actualTarget, { type: 'stun', duration: 1.5 });

      skill.currentCd = skill.cooldown;
      this.applySkillUseEquipmentEffects(player);
      combatStats.recordSkillUse(skill.id, 'player');
      if (targetHealth.current <= 0) this.onEntityDefeated(actualTarget, player);
      return true;
    } else if (skill.id === 'faith_shield') {
      const target = this.findLowestHpAlly(player, true, true);
      if (!target) return false;

      this.applyStatus(target, { type: 'shield', duration: 12 });
      const targetName = ecs.getComponent<NameComponent>(target, 'name')?.name || 'Unknown';
      combatLog.add('skill', textf('battle.log.shield', {
        actor: playerName,
        target: targetName,
      }));
      this.recordSkillEvent(player, skill.id, target);
      this.beginMotion(player, 'spell');
      skill.currentCd = skill.cooldown;
      this.applySkillUseEquipmentEffects(player);
      combatStats.recordSkillUse(skill.id, 'player');
      return true;
    } else if (skill.id === 'cover_ally') {
      const ally = this.findLowestHpAlly(player, false, false);
      if (!ally) return false;

      for (const entity of ecs.getEntities()) {
        const cover = ecs.getComponent<CoverGuardComponent>(entity, 'coverGuard');
        if (cover?.guardedById === player.id) ecs.removeComponent(entity, 'coverGuard');
      }
      ecs.addComponent<CoverGuardComponent>(ally, 'coverGuard', { guardedById: player.id });
      const allyName = ecs.getComponent<NameComponent>(ally, 'name')?.name || 'Unknown';
      combatLog.add('skill', textf('battle.log.coverReady', {
        actor: playerName,
        target: allyName,
      }));
      this.recordSkillEvent(player, skill.id, ally);
      this.beginMotion(player, 'spell');
      skill.currentCd = skill.cooldown;
      this.applySkillUseEquipmentEffects(player);
      combatStats.recordSkillUse(skill.id, 'player');
      return true;
    } else if (skill.id === 'firestorm') {
      const enemies = ecs.getEntities().filter(entity => {
        const faction = ecs.getComponent<FactionComponent>(entity, 'faction');
        const health = ecs.getComponent<HealthComponent>(entity, 'health');
        return faction?.side === 'enemy' && !!health && health.current > 0;
      });
      if (enemies.length === 0) return false;

      const hits = new Map<Entity, number>();
      const motion = this.beginMotion(player, 'spell');
      motion.targetIds = [];
      const toDefeat = new Map<string, Entity>();
      for (const enemy of enemies) {
        const actualTarget = this.resolveGuardedTarget(enemy);
        const targetHealth = ecs.getComponent<HealthComponent>(actualTarget, 'health');
        const targetStats = ecs.getComponent<StatsComponent>(actualTarget, 'stats');
        if (!targetHealth || !targetStats) continue;
        const charId = ecs.getComponent<CharIdComponent>(player, 'charId')?.charId ?? '';
        const hasCapstone = isNodeUnlocked(charId, 'zara_embers_5');
        const burning = this.hasStatus(actualTarget, 'burn');
        const trace = this.createDamageTrace(player, actualTarget, {
          source: 'active_skill',
          skillId: skill.id,
          originalAmount: (hasCapstone && burning ? 0.95 : 0.7) * stats.atk,
          defense: targetStats.def,
        });
        motion.targetIds.push(actualTarget.id);
        const damage = trace.appliedAmount;
        if (damage > 0) {
          targetHealth.current = Math.max(0, targetHealth.current - damage);
          hits.set(actualTarget, (hits.get(actualTarget) ?? 0) + damage);
          this.emitDamage(actualTarget, damage, 'damage', motion);
          combatStats.recordDamageDealt(player.id, damage);
          combatStats.recordDamageReceived(actualTarget.id, damage);
          this.applyOnHitEquipmentEffects(player, actualTarget, damage);
          this.applyStatus(actualTarget, { type: 'burn', duration: 3, power: 8 });
        }
        if (targetHealth.current <= 0) toDefeat.set(actualTarget.id, actualTarget);
      }
      this.logAreaDamage(playerName, text('battle.log.skill.firestorm'), hits);
      this.recordSkillEvent(player, skill.id);
      skill.currentCd = skill.cooldown;
      this.applySkillUseEquipmentEffects(player);
      combatStats.recordSkillUse(skill.id, 'player');
      for (const defeated of toDefeat.values()) this.onEntityDefeated(defeated, player);
      return true;
    } else if (skill.id === 'decay_bolt') {
      const targetComp = ecs.getComponent<TargetComponent>(player, 'target');
      if (!targetComp?.targetId) return false;
      const target = ecs.getEntity(targetComp.targetId);
      if (!target) return false;
      const actualTarget = this.resolveGuardedTarget(target);
      const targetHealth = ecs.getComponent<HealthComponent>(actualTarget, 'health');
      const targetStats = ecs.getComponent<StatsComponent>(actualTarget, 'stats');
      if (!targetHealth || !targetStats || targetHealth.current <= 0) return false;
      const trace = this.createDamageTrace(player, actualTarget, {
        source: 'active_skill',
        skillId: skill.id,
        originalAmount: 1.1 * stats.atk,
        defense: targetStats.def,
      });
      const damage = trace.appliedAmount;
      const motion = this.beginMotion(player, 'spell', actualTarget);
      this.recordSkillEvent(player, skill.id, actualTarget);
      if (damage > 0) {
        targetHealth.current = Math.max(0, targetHealth.current - damage);
        const targetName = ecs.getComponent<NameComponent>(actualTarget, 'name')?.name || 'Unknown';
        combatLog.add('skill', textf('battle.log.skillDamage', {
          actor: playerName,
          skill: text('battle.log.skill.decayBolt'),
          target: targetName,
          amount: damage,
        }));
        this.emitDamage(actualTarget, damage, 'damage', motion);
        combatStats.recordDamageDealt(player.id, damage);
        combatStats.recordDamageReceived(actualTarget.id, damage);
        this.applyOnHitEquipmentEffects(player, actualTarget, damage);
        this.applyStatus(actualTarget, { type: 'poison', duration: 5, power: 6 });
      }
      skill.currentCd = skill.cooldown;
      this.applySkillUseEquipmentEffects(player);
      combatStats.recordSkillUse(skill.id, 'player');
      if (targetHealth.current <= 0) this.onEntityDefeated(actualTarget, player);
      return true;
    } else if (skill.id === 'ash_bind') {
      const targetComp = ecs.getComponent<TargetComponent>(player, 'target');
      if (!targetComp?.targetId) return false;
      const target = ecs.getEntity(targetComp.targetId);
      if (!target) return false;
      const actualTarget = this.resolveGuardedTarget(target);
      const targetHealth = ecs.getComponent<HealthComponent>(actualTarget, 'health');
      const targetStats = ecs.getComponent<StatsComponent>(actualTarget, 'stats');
      if (!targetHealth || !targetStats || targetHealth.current <= 0) return false;
      const trace = this.createDamageTrace(player, actualTarget, {
        source: 'active_skill',
        skillId: skill.id,
        originalAmount: 0.65 * stats.atk,
        defense: targetStats.def,
      });
      const damage = trace.appliedAmount;
      const motion = this.beginMotion(player, 'spell', actualTarget);
      this.recordSkillEvent(player, skill.id, actualTarget);
      if (damage > 0) {
        targetHealth.current = Math.max(0, targetHealth.current - damage);
        const targetName = ecs.getComponent<NameComponent>(actualTarget, 'name')?.name || 'Unknown';
        combatLog.add('skill', textf('battle.log.skillDamage', {
          actor: playerName,
          skill: text('battle.log.skill.ashBind'),
          target: targetName,
          amount: damage,
        }));
        this.emitDamage(actualTarget, damage, 'damage', motion);
        combatStats.recordDamageDealt(player.id, damage);
        combatStats.recordDamageReceived(actualTarget.id, damage);
        this.applyOnHitEquipmentEffects(player, actualTarget, damage);
      }
      this.applyStatus(actualTarget, { type: 'stun', duration: 1.2 });
      skill.currentCd = skill.cooldown;
      this.applySkillUseEquipmentEffects(player);
      combatStats.recordSkillUse(skill.id, 'player');
      if (targetHealth.current <= 0) this.onEntityDefeated(actualTarget, player);
      return true;
    } else if (skill.id === 'blood_cleave') {
      const targetComp = ecs.getComponent<TargetComponent>(player, 'target');
      if (!targetComp?.targetId) return false;
      const target = ecs.getEntity(targetComp.targetId);
      if (!target) return false;
      const actualTarget = this.resolveGuardedTarget(target);
      const targetHealth = ecs.getComponent<HealthComponent>(actualTarget, 'health');
      const targetStats = ecs.getComponent<StatsComponent>(actualTarget, 'stats');
      if (!targetHealth || !targetStats) return false;
      const trace = this.createDamageTrace(player, actualTarget, {
        source: 'active_skill',
        skillId: skill.id,
        originalAmount: 1.5 * stats.atk,
        defense: targetStats.def,
      });
      const damage = trace.appliedAmount;
      const motion = this.beginMotion(player, 'spell', actualTarget);
      this.recordSkillEvent(player, skill.id, actualTarget);
      if (damage > 0) {
        targetHealth.current = Math.max(0, targetHealth.current - damage);
        this.emitDamage(actualTarget, damage, 'damage', motion);
        combatStats.recordDamageDealt(player.id, damage);
        combatStats.recordDamageReceived(actualTarget.id, damage);
        this.applyOnHitEquipmentEffects(player, actualTarget, damage);
        this.applyCharacterSkillEffects(player, skill.id, actualTarget, damage);
      }
      if (damage > 0) {
        combatLog.add('skill', textf('battle.log.skillDamage', {
          actor: playerName, skill: text('battle.log.skill.bloodCleave'), amount: damage,
          target: ecs.getComponent<NameComponent>(actualTarget, 'name')?.name ?? text('battle.log.fallback.target'),
        }));
      }
      skill.currentCd = skill.cooldown;
      this.applySkillUseEquipmentEffects(player);
      combatStats.recordSkillUse(skill.id, 'player');
      if (targetHealth.current <= 0) this.onEntityDefeated(actualTarget, player);
      return true;
    } else if (skill.id === 'frenzy_roar') {
      this.applyStatus(player, { type: 'rallied', duration: 5 });
      combatLog.add('skill', textf('battle.log.skillNamed', {
        actor: playerName,
        skill: text('battle.log.skill.frenzyRoar'),
      }));
      this.recordSkillEvent(player, skill.id, player);
      this.beginMotion(player, 'spell');
      skill.currentCd = skill.cooldown;
      this.applySkillUseEquipmentEffects(player);
      combatStats.recordSkillUse(skill.id, 'player');
      return true;
    } else if (skill.id === 'iron_gut') {
      this.applyStatus(player, { type: 'shield', duration: 8, power: Math.max(18, Math.floor(stats.def * 5)) });
      combatLog.add('skill', textf('battle.log.skillNamed', {
        actor: playerName,
        skill: text('battle.log.skill.ironGut'),
      }));
      this.recordSkillEvent(player, skill.id, player);
      this.beginMotion(player, 'spell');
      skill.currentCd = skill.cooldown;
      this.applySkillUseEquipmentEffects(player);
      combatStats.recordSkillUse(skill.id, 'player');
      return true;
    } else if (skill.id === 'weakening_hex') {
      const targetComp = ecs.getComponent<TargetComponent>(player, 'target');
      if (!targetComp?.targetId) return false;
      const target = ecs.getEntity(targetComp.targetId);
      const targetHealth = target ? ecs.getComponent<HealthComponent>(target, 'health') : null;
      if (!target || !targetHealth || targetHealth.current <= 0) return false;
      this.applyStatus(target, { type: 'weakened', duration: 5, power: 1 });
      combatLog.add('skill', textf('battle.log.skillTarget', {
        actor: playerName, skill: text('skill.weakening_hex.name'),
        target: ecs.getComponent<NameComponent>(target, 'name')?.name ?? text('battle.log.fallback.target'),
      }));
      this.recordSkillEvent(player, skill.id, target);
      this.beginMotion(player, 'spell');
      skill.currentCd = skill.cooldown;
      this.applySkillUseEquipmentEffects(player);
      combatStats.recordSkillUse(skill.id, 'player');
      return true;
    } else if (skill.id === 'bone_spikes') {
      const targetComp = ecs.getComponent<TargetComponent>(player, 'target');
      if (!targetComp?.targetId) return false;
      const target = ecs.getEntity(targetComp.targetId);
      if (!target) return false;
      const actualTarget = this.resolveGuardedTarget(target);
      const targetHealth = ecs.getComponent<HealthComponent>(actualTarget, 'health');
      const targetStats = ecs.getComponent<StatsComponent>(actualTarget, 'stats');
      if (!targetHealth || !targetStats || targetHealth.current <= 0) return false;
      const trace = this.createDamageTrace(player, actualTarget, {
        source: 'active_skill',
        skillId: skill.id,
        originalAmount: stats.atk,
        defense: targetStats.def,
      });
      const damage = trace.appliedAmount;
      const motion = this.beginMotion(player, 'spell', actualTarget);
      this.recordSkillEvent(player, skill.id, actualTarget);
      if (damage > 0) {
        targetHealth.current = Math.max(0, targetHealth.current - damage);
        const targetName = ecs.getComponent<NameComponent>(actualTarget, 'name')?.name || 'Unknown';
        combatLog.add('skill', textf('battle.log.skillDamage', {
          actor: playerName,
          skill: text('battle.log.skill.boneSpikes'),
          target: targetName,
          amount: damage,
        }));
        this.emitDamage(actualTarget, damage, 'damage', motion);
        combatStats.recordDamageDealt(player.id, damage);
        combatStats.recordDamageReceived(actualTarget.id, damage);
        this.applyOnHitEquipmentEffects(player, actualTarget, damage);
      }
      skill.currentCd = skill.cooldown;
      this.applySkillUseEquipmentEffects(player);
      combatStats.recordSkillUse(skill.id, 'player');
      if (targetHealth.current <= 0) this.onEntityDefeated(actualTarget, player);
      return true;
    } else if (skill.id === 'life_link') {
      const ally = this.findLowestHpAlly(player, false, true);
      if (!ally) return false;
      this.applyStatus(ally, { type: 'shield', duration: 10, power: Math.max(14, Math.floor(stats.def * 4)) });
      const allyName = ecs.getComponent<NameComponent>(ally, 'name')?.name || 'Unknown';
      combatLog.add('skill', textf('battle.log.skillTarget', {
        actor: playerName,
        skill: text('battle.log.skill.lifeLink'),
        target: allyName,
      }));
      this.recordSkillEvent(player, skill.id, ally);
      this.beginMotion(player, 'spell');
      skill.currentCd = skill.cooldown;
      this.applySkillUseEquipmentEffects(player);
      combatStats.recordSkillUse(skill.id, 'player');
      return true;
    }

    return false;
  }

  private findLowestHpAlly(caster: Entity, allowSelf: boolean, skipShielded: boolean): Entity | null {
    const faction = ecs.getComponent<FactionComponent>(caster, 'faction')?.side;
    if (!faction) return null;

    let best: Entity | null = null;
    let bestHpPercent = Infinity;
    for (const entity of ecs.getEntities()) {
      const entityFaction = ecs.getComponent<FactionComponent>(entity, 'faction');
      const health = ecs.getComponent<HealthComponent>(entity, 'health');
      if (entityFaction?.side !== faction || !health || health.current <= 0) continue;
      if (!allowSelf && entity.id === caster.id) continue;
      if (skipShielded && ecs.getComponent<StatusEffectsComponent>(entity, 'statusEffects')?.effects.some(effect => effect.type === 'shield')) {
        continue;
      }

      const hpPercent = health.current / health.max;
      if (hpPercent < bestHpPercent) {
        bestHpPercent = hpPercent;
        best = entity;
      }
    }

    if (!best && allowSelf) return caster;
    return best;
  }

  private getOpposingSide(entity: Entity): 'player' | 'enemy' | null {
    const side = ecs.getComponent<FactionComponent>(entity, 'faction')?.side;
    if (!side) return null;
    return side === 'player' ? 'enemy' : 'player';
  }

  private isSummonedUnit(entity: Entity): boolean {
    return ecs.getComponent<BattlePositionComponent>(entity, 'battlePosition')?.summoned ?? false;
  }

  private getEntitySkillDisplayName(entity: Entity, skillId: string): string {
    const charId = ecs.getComponent<CharIdComponent>(entity, 'charId')?.charId;
    return getSkillDisplayName(skillId, charId);
  }

  public getStatusEffects(entityId: string) {
    const entity = ecs.getEntity(entityId);
    const statusEffects = entity ? ecs.getComponent<StatusEffectsComponent>(entity, 'statusEffects') : null;
    return statusEffects?.effects.map(effect => ({ ...effect })) ?? [];
  }

  private acquireTarget(attacker: Entity, targetComp: TargetComponent, targetSide: 'player' | 'enemy'): Entity | null {
    const currentTarget = targetComp.targetId ? ecs.getEntity(targetComp.targetId) : null;
    const currentHealth = currentTarget ? ecs.getComponent<HealthComponent>(currentTarget, 'health') : null;
    if (currentTarget && currentHealth && currentHealth.current > 0) {
      return currentTarget;
    }

    const nextTarget = this.findPreferredTarget(attacker, targetSide);
    targetComp.targetId = nextTarget?.id ?? null;
    return nextTarget;
  }

  private findPreferredTarget(
    attacker: Entity,
    targetSide: 'player' | 'enemy',
    excludedEntityId?: string,
  ): Entity | null {
    const attackerY = ecs.getComponent<TransformComponent>(attacker, 'transform')?.y ?? 0;
    const candidates = ecs.getEntities().filter(entity => {
      if (entity.id === excludedEntityId) return false;
      const side = ecs.getComponent<FactionComponent>(entity, 'faction')?.side;
      const health = ecs.getComponent<HealthComponent>(entity, 'health');
      return side === targetSide && !!health && health.current > 0;
    });

    if (candidates.length === 0) return null;
    if (targetSide !== 'player') return candidates[0];

    const frontX = Math.max(
      ...candidates.map(entity => ecs.getComponent<TransformComponent>(entity, 'transform')?.x ?? -Infinity),
    );
    return candidates
      .filter(entity => (ecs.getComponent<TransformComponent>(entity, 'transform')?.x ?? -Infinity) === frontX)
      .sort((left, right) => {
        const leftY = ecs.getComponent<TransformComponent>(left, 'transform')?.y ?? 0;
        const rightY = ecs.getComponent<TransformComponent>(right, 'transform')?.y ?? 0;
        return Math.abs(leftY - attackerY) - Math.abs(rightY - attackerY);
      })[0] ?? candidates[0];
  }

  private advanceResult(seconds: number) {
    if (this.resultDelay <= 0) return;
    this.resultDelay = Math.max(0, this.resultDelay - seconds);
    if (!this.resultDelay) {
      if (this.resolvedOutcome === 'victory') this.onVictory?.();
      else this.onDefeat?.();
    }
  }

  private checkBattleEnd() {
    if (this.resolvedOutcome) return;
    const entities = ecs.getEntities();
    const players: BattleEndUnitState[] = entities.flatMap(entity => {
      const side = ecs.getComponent<FactionComponent>(entity, 'faction')?.side;
      if (!side) return [];
      return [{ side, summoned: this.isSummonedUnit(entity) }];
    });
    const enemies = entities.filter(e => ecs.getComponent<FactionComponent>(e, 'faction')?.side === 'enemy');

    if (!hasLivingPlayerHeroes(players)) {
      console.log('💀 ПОРАЖЕНИЕ: Все герои погибли.');
      this.resolvedOutcome = 'defeat';
      this.battleActive = false;
      this.wonWithoutInput = false;
      combatStats.finish(false);
    } else if (enemies.length === 0) {
      console.log('🎉 ПОБЕДА: Все враги повержены!');
      this.resolvedOutcome = 'victory';
      this.battleActive = false;
      this.wonWithoutInput = !this.manualInputUsed;
      combatStats.finish(true);
    }
    if (this.resolvedOutcome) {
      // Keep the last swing and its impact visible before replacing the stage.
      this.resultDelay = meleeSeconds;
      if (!this.animatedActions) this.advanceResult(Infinity);
    }
  }
}

export const battleSystem = new BattleSystem();
