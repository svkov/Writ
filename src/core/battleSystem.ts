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
} from './components';
import { scriptEngine, ScriptAction } from './scriptEngine';
import { combatLog } from './combatLog';
import { combatStats } from './combatStats';

export interface DamageEvent {
  x: number;
  y: number;
  amount: number;
  faction: 'player' | 'enemy'; // фракция получателя урона/лечения
  type: 'damage' | 'heal';
}

export interface AnimationEvent {
  entityId: string;
  state: 'attack' | 'spell';
}

export class BattleSystem {
  private lastTick: number = 0;
  public tickRate: number = 0.1; // 0.1с тик логики (10Hz)
  public pendingEvents: DamageEvent[] = [];
  public pendingAnimations: AnimationEvent[] = [];
  public onVictory?: () => void;
  public onDefeat?: () => void;
  public onAllyDefeated?: () => void;

  reset() {
    this.lastTick = performance.now() / 1000;
    this.pendingEvents = [];
    this.pendingAnimations = [];
    this.onVictory = undefined;
    this.onDefeat = undefined;
    combatStats.reset();
    scriptEngine.clearAll();
  }

  update(deltaTime: number, currentTime: number) {
    combatStats.tick(deltaTime);
    // Обновляем кулдауны
    const entities = ecs.getEntities();
    for (const entity of entities) {
      // Базовый кулдаун атаки
      const cd = ecs.getComponent<CooldownComponent>(entity, 'cooldown');
      if (cd && cd.current > 0) {
        cd.current = Math.max(0, cd.current - deltaTime);
      }

      // Кулдауны навыков врагов
      const skill = ecs.getComponent<SkillComponent>(entity, 'skill');
      if (skill && skill.currentCd > 0) {
        skill.currentCd = Math.max(0, skill.currentCd - deltaTime);
      }

      // Кулдауны активных скиллов игрока
      const activeSkills = ecs.getComponent<ActiveSkillsComponent>(entity, 'activeSkills');
      if (activeSkills) {
        for (const s of activeSkills.skills) {
          if (s.currentCd > 0) {
            s.currentCd = Math.max(0, s.currentCd - deltaTime);
          }
        }
      }

      // Тикаем длительность статус-эффектов
      const statusEffects = ecs.getComponent<StatusEffectsComponent>(entity, 'statusEffects');
      if (statusEffects) {
        for (const eff of statusEffects.effects) {
          eff.duration -= deltaTime;
        }
        statusEffects.effects = statusEffects.effects.filter(e => e.duration > 0);
      }
    }

    // Логика боя (срабатывает раз в тик)
    if (currentTime - this.lastTick >= this.tickRate) {
      this.lastTick = currentTime;
      this.processActions();
    }
  }

  private processActions() {
    const entities = ecs.getEntities();

    // DoT урон (burn / poison)
    const dotDefeated: Entity[] = [];
    for (const entity of entities) {
      const health = ecs.getComponent<HealthComponent>(entity, 'health');
      if (!health || health.current <= 0) continue;
      const statusEffects = ecs.getComponent<StatusEffectsComponent>(entity, 'statusEffects');
      if (!statusEffects) continue;
      const name = ecs.getComponent<NameComponent>(entity, 'name')?.name ?? '?';
      for (const eff of statusEffects.effects) {
        if (eff.type !== 'burn' && eff.type !== 'poison') continue;
        const dmg = eff.power ?? (eff.type === 'burn' ? 8 : 5);
        health.current = Math.max(0, health.current - dmg);
        const icon = eff.type === 'burn' ? '🔥' : '☠️';
        console.log(`${icon} [${name}] получает ${dmg} от ${eff.type}`);
        this.emitDamage(entity, dmg, 'damage');
        if (health.current <= 0) { dotDefeated.push(entity); break; }
      }
    }
    for (const dead of dotDefeated) this.onEntityDefeated(dead);

    for (const entity of entities) {
      const health = ecs.getComponent<HealthComponent>(entity, 'health');
      if (!health || health.current <= 0) continue;

      // Пропускаем оглушённые сущности
      const statusEffects = ecs.getComponent<StatusEffectsComponent>(entity, 'statusEffects');
      if (statusEffects?.effects.some(e => e.type === 'stun')) continue;

      const name = ecs.getComponent<NameComponent>(entity, 'name')?.name || 'Unknown';
      const faction = ecs.getComponent<FactionComponent>(entity, 'faction');

      // Если у бойца есть правила скрипта и скрипт запущен — он полностью управляется им;
      // если правил нет (или скрипт остановлен) — используется автономное поведение (skill / базовая атака)
      if (faction?.side === 'player' && scriptEngine.isRunning() && scriptEngine.getEntityRules(entity.id).length > 0) {
        const action = scriptEngine.evaluateScript(entity.id);
        if (action) {
          this.executeScriptAction(entity, action, name, faction);
        }
        continue;
      }

      // В ручном режиме (скрипт не запущен) все игровые герои пассивны.
      // charId отличает реальных игровых персонажей от тестовых сущностей.
      const charId = ecs.getComponent<CharIdComponent>(entity, 'charId');
      if (faction?.side === 'player' && charId && !scriptEngine.isRunning()) {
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
    switch (action.type) {
      case 'attack':
        this.processBasicAttack(entity, entityName, faction);
        break;

      case 'use_skill': {
        const skillId = action.param?.type === 'skill_id' ? action.param.value : null;
        if (!skillId) { console.warn('[script] use_skill: skill_id param is missing'); break; }
        const activeSkills = ecs.getComponent<ActiveSkillsComponent>(entity, 'activeSkills');
        if (activeSkills) {
          const idx = activeSkills.skills.findIndex(s => s.id === skillId);
          if (idx !== -1) this.activateSkill(entity.id, idx);
        } else {
          // Лекарь/Паладин: skill компонент
          const skill = ecs.getComponent<SkillComponent>(entity, 'skill');
          if (skill?.id === skillId && skill.currentCd <= 0) this.useSkill(entity, skill, entityName, faction);
        }
        break;
      }

      case 'wait':
      case 'switch_target':
        break;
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
      if (!targetComp || !targetComp.targetId) {
        skill.currentCd = skill.cooldown;
        return;
      }

      const target = ecs.getEntity(targetComp.targetId);
      if (!target) {
        targetComp.targetId = null;
        skill.currentCd = skill.cooldown;
        return;
      }

      const targetHealth = ecs.getComponent<HealthComponent>(target, 'health');
      const targetStats = ecs.getComponent<StatsComponent>(target, 'stats');
      const targetName = ecs.getComponent<NameComponent>(target, 'name')?.name || 'Unknown';

      if (targetHealth && targetStats) {
        let damage = Math.floor((skill.value * 100) / (100 + targetStats.def));
        damage = this.applyShieldAbsorb(target, damage);

        if (damage > 0) {
          targetHealth.current = Math.max(0, targetHealth.current - damage);
          console.log(`✨ [${casterName}] использует ${skill.id} → [${targetName}]: ${damage} урона`);
          combatLog.add('skill', `${casterName} → ${targetName}: ${damage} (${skill.id})`);
          this.emitDamage(target, damage, 'damage');
          combatStats.recordDamageDealt(caster.id, damage);
          combatStats.recordDamageReceived(target.id, damage);
        }

        this.pendingAnimations.push({ entityId: caster.id, state: 'spell' });
        skill.currentCd = skill.cooldown;

        if (skill.appliesStatus && damage > 0 && targetHealth.current > 0) {
          this.applyStatus(target, skill.appliesStatus);
          const statusName = skill.appliesStatus.type;
          console.log(`💫 [${casterName}] накладывает ${statusName} на [${targetName}]`);
        }

        combatStats.recordSkillUse(skill.id, faction?.side ?? 'enemy');
        if (targetHealth.current <= 0) {
          this.onEntityDefeated(target);
        } else {
          this.tryPaladinCounterAttack(target, caster);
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

      if (healTarget) {
        const targetHealth = ecs.getComponent<HealthComponent>(healTarget, 'health');
        const targetName = ecs.getComponent<NameComponent>(healTarget, 'name')?.name || 'Unknown';

        if (targetHealth) {
          const actualHeal = Math.floor(skill.value * targetHealth.max);
          targetHealth.current = Math.min(targetHealth.max, targetHealth.current + actualHeal);

          console.log(`💚 [${casterName}] лечит [${targetName}]: +${actualHeal} HP`);
          combatLog.add('skill', `${casterName} лечит ${targetName}: +${actualHeal} HP`);
          this.emitDamage(healTarget, actualHeal, 'heal');
          combatStats.recordHeal(faction?.side ?? 'enemy');
          combatStats.recordHealingDone(caster.id, actualHeal);
        }
      } else {
        console.log(`⚠️ [${casterName}] хотел лечить, но все союзники здоровы`);
      }

      this.pendingAnimations.push({ entityId: caster.id, state: 'spell' });
      skill.currentCd = skill.cooldown;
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
      combatLog.add('skill', `${casterName}: Провокация`);
      this.pendingAnimations.push({ entityId: caster.id, state: 'spell' });
      skill.currentCd = skill.cooldown;
      combatStats.recordSkillUse(skill.id, faction?.side ?? 'enemy');
    }
  }

  private applyShieldAbsorb(target: Entity, damage: number): number {
    const statusEffects = ecs.getComponent<StatusEffectsComponent>(target, 'statusEffects');
    if (!statusEffects) return damage;
    const shield = statusEffects.effects.find(e => e.type === 'shield');
    if (!shield) return damage;
    const absorb = Math.min(damage, shield.power ?? damage);
    shield.power = (shield.power ?? damage) - absorb;
    if ((shield.power ?? 0) <= 0) {
      statusEffects.effects = statusEffects.effects.filter(e => e !== shield);
      const name = ecs.getComponent<NameComponent>(target, 'name')?.name ?? '?';
      console.log(`🛡️ [${name}] щит разрушен`);
    }
    return damage - absorb;
  }

  private applyStatus(target: Entity, status: { type: StatusEffect; duration: number; power?: number }) {
    let statusEffects = ecs.getComponent<StatusEffectsComponent>(target, 'statusEffects');
    if (!statusEffects) {
      ecs.addComponent<StatusEffectsComponent>(target, 'statusEffects', { effects: [] });
      statusEffects = ecs.getComponent<StatusEffectsComponent>(target, 'statusEffects')!;
    }
    statusEffects.effects = statusEffects.effects.filter(e => e.type !== status.type);
    statusEffects.effects.push({ type: status.type, duration: status.duration, power: status.power });
  }

  private emitDamage(target: Entity, amount: number, type: 'damage' | 'heal') {
    const transform = ecs.getComponent<TransformComponent>(target, 'transform');
    const faction = ecs.getComponent<FactionComponent>(target, 'faction')?.side ?? 'enemy';
    if (transform) {
      this.pendingEvents.push({
        x: transform.x + transform.width / 2,
        y: transform.y,
        amount,
        faction,
        type,
      });
    }
    if (type === 'damage') {
      ecs.addComponent<HitFlashComponent>(target, 'hitFlash', { timeLeft: 0.15 });
      scriptEngine.markAttacked(target.id);
    }
  }

  private processBasicAttack(
    attacker: Entity,
    attackerName: string,
    _faction: FactionComponent | undefined
  ) {
    const stats = ecs.getComponent<StatsComponent>(attacker, 'stats');
    const cd = ecs.getComponent<CooldownComponent>(attacker, 'cooldown');
    const targetComp = ecs.getComponent<TargetComponent>(attacker, 'target');

    if (!stats || !cd || !targetComp || !targetComp.targetId) return;

    if (cd.current <= 0) {
      const target = ecs.getEntity(targetComp.targetId);
      if (!target) {
        targetComp.targetId = null;
        return;
      }

      const targetHealth = ecs.getComponent<HealthComponent>(target, 'health');
      const targetStats = ecs.getComponent<StatsComponent>(target, 'stats');
      const targetName = ecs.getComponent<NameComponent>(target, 'name')?.name || 'Unknown';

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

        let damage = Math.floor(stats.atk * damageMultiplier * 100 / (100 + targetStats.def));
        damage = this.applyShieldAbsorb(target, damage);

        if (damage > 0) {
          if (attackerCharId === 'archer' && passiveState) {
            passiveState.consecutiveHits = Math.min(5, passiveState.consecutiveHits + 1);
            if (passiveState.consecutiveHits > 0) {
              console.log(`✨ Импульс Лиры: x${damageMultiplier.toFixed(2)} (${passiveState.consecutiveHits} стак)`);
            }
          }
          targetHealth.current = Math.max(0, targetHealth.current - damage);
          console.log(`⚔️ [${attackerName}] атакует [${targetName}]: ${damage} урона. (HP: ${targetHealth.current}/${targetHealth.max})`);
          combatLog.add('attack', `${attackerName} → ${targetName}: ${damage} урона`);
          this.emitDamage(target, damage, 'damage');
          combatStats.recordDamageDealt(attacker.id, damage);
          combatStats.recordDamageReceived(target.id, damage);
        }

        this.pendingAnimations.push({ entityId: attacker.id, state: 'attack' });
        cd.current = stats.attackCooldown;

        if (targetHealth.current <= 0) {
          this.onEntityDefeated(target);
        } else {
          this.tryPaladinCounterAttack(target, attacker);
        }
      }
    }
  }

  private tryPaladinCounterAttack(paladin: Entity, attacker: Entity) {
    const charId = ecs.getComponent<CharIdComponent>(paladin, 'charId')?.charId;
    const paladinFaction = ecs.getComponent<FactionComponent>(paladin, 'faction');
    if (charId !== 'paladin' || paladinFaction?.side !== 'player') return;
    if (Math.random() >= 0.15) return;

    const paladinStats = ecs.getComponent<StatsComponent>(paladin, 'stats');
    const attackerStats = ecs.getComponent<StatsComponent>(attacker, 'stats');
    const attackerHealth = ecs.getComponent<HealthComponent>(attacker, 'health');
    if (!paladinStats || !attackerStats || !attackerHealth || attackerHealth.current <= 0) return;

    const counterDmg = Math.floor(paladinStats.atk * 100 / (100 + attackerStats.def));
    attackerHealth.current = Math.max(0, attackerHealth.current - counterDmg);
    const paladinName = ecs.getComponent<NameComponent>(paladin, 'name')?.name ?? 'Эйтан';
    const attackerName = ecs.getComponent<NameComponent>(attacker, 'name')?.name ?? 'Враг';
    console.log(`🛡️ [${paladinName}] Контрудар → [${attackerName}]: ${counterDmg} урона`);
    this.emitDamage(attacker, counterDmg, 'damage');
    if (attackerHealth.current <= 0) this.onEntityDefeated(attacker);
  }

  private onEntityDefeated(entity: Entity) {
    const name = ecs.getComponent<NameComponent>(entity, 'name')?.name || 'Unknown';
    const faction = ecs.getComponent<FactionComponent>(entity, 'faction');
    combatStats.recordDefeat(name, faction?.side ?? 'enemy');
    if (faction?.side === 'player') this.onAllyDefeated?.();
    console.log(`💀 [${name}] повержен!`);
    combatLog.add('death', `${name} погиб`);

    // Переключаем цели у всех, кто целился в этого врага, на нового врага
    for (const e of ecs.getEntities()) {
      const tc = ecs.getComponent<TargetComponent>(e, 'target');
      if (!tc || tc.targetId !== entity.id) continue;

      const eFaction = ecs.getComponent<FactionComponent>(e, 'faction');
      const targetSide = eFaction?.side === 'player' ? 'enemy' : 'player';
      const newTarget = ecs.getEntities().find(
        x => x.id !== entity.id && ecs.getComponent<FactionComponent>(x, 'faction')?.side === targetSide
      );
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

  public triggerBasicAttack(entityId: string): boolean {
    const entity = ecs.getEntity(entityId);
    if (!entity) return false;
    const se = ecs.getComponent<StatusEffectsComponent>(entity, 'statusEffects');
    if (se?.effects.some(e => e.type === 'stun')) return false;
    const name = ecs.getComponent<NameComponent>(entity, 'name')?.name ?? 'Игрок';
    const faction = ecs.getComponent<FactionComponent>(entity, 'faction');
    this.processBasicAttack(entity, name, faction);
    return true;
  }

  activateEntitySkill(entityId: string): boolean {
    const entity = ecs.getEntity(entityId);
    if (!entity) return false;
    const skill = ecs.getComponent<SkillComponent>(entity, 'skill');
    if (!skill) return false;
    if (skill.currentCd > 0) {
      console.log(`⏳ [${skill.id}] ещё на кулдауне: ${skill.currentCd.toFixed(1)}с`);
      return false;
    }
    const name = ecs.getComponent<NameComponent>(entity, 'name')?.name ?? 'Unknown';
    const faction = ecs.getComponent<FactionComponent>(entity, 'faction');
    this.useSkill(entity, skill, name, faction);
    return true;
  }

  activateSkill(playerId: string, skillIndex: number): boolean {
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

      const targetHealth = ecs.getComponent<HealthComponent>(target, 'health');
      const targetStats = ecs.getComponent<StatsComponent>(target, 'stats');
      if (!targetHealth || !targetStats) return false;

      const targetName = ecs.getComponent<NameComponent>(target, 'name')?.name || 'Unknown';
      let damage = Math.floor(2.5 * stats.atk * 100 / (100 + targetStats.def));
      damage = this.applyShieldAbsorb(target, damage);
      if (damage > 0) {
        targetHealth.current = Math.max(0, targetHealth.current - damage);
        console.log(`🎯 [${playerName}] Точный выстрел → [${targetName}]: ${damage} урона`);
        combatLog.add('skill', `${playerName} Точный выстрел → ${targetName}: ${damage} урона`);
        this.emitDamage(target, damage, 'damage');
      }
      this.pendingAnimations.push({ entityId: player.id, state: 'spell' });
      skill.currentCd = skill.cooldown;
      combatStats.recordSkillUse(skill.id, 'player');
      if (targetHealth.current <= 0) this.onEntityDefeated(target);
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

      combatLog.add('skill', `${playerName}: Залп`);
      const toDefeat: Entity[] = [];
      for (const enemy of enemies) {
        const targetHealth = ecs.getComponent<HealthComponent>(enemy, 'health');
        const targetStats = ecs.getComponent<StatsComponent>(enemy, 'stats');
        const targetName = ecs.getComponent<NameComponent>(enemy, 'name')?.name || 'Unknown';
        if (!targetHealth || !targetStats) continue;

        let damage = Math.floor(0.8 * stats.atk * 100 / (100 + targetStats.def));
        damage = this.applyShieldAbsorb(enemy, damage);
        if (damage > 0) {
          targetHealth.current = Math.max(0, targetHealth.current - damage);
          console.log(`💥 [${playerName}] Залп → [${targetName}]: ${damage} урона`);
          this.emitDamage(enemy, damage, 'damage');
        }
        if (targetHealth.current <= 0) toDefeat.push(enemy);
      }
      this.pendingAnimations.push({ entityId: player.id, state: 'spell' });
      skill.currentCd = skill.cooldown;
      combatStats.recordSkillUse(skill.id, 'player');
      for (const dead of toDefeat) this.onEntityDefeated(dead);
      return true;
    }

    return false;
  }

  private checkBattleEnd() {
    const entities = ecs.getEntities();
    const players = entities.filter(e => ecs.getComponent<FactionComponent>(e, 'faction')?.side === 'player');
    const enemies = entities.filter(e => ecs.getComponent<FactionComponent>(e, 'faction')?.side === 'enemy');

    if (players.length === 0) {
      console.log('💀 ПОРАЖЕНИЕ: Все герои погибли.');
      combatStats.finish(false);
      this.onDefeat?.();
    } else if (enemies.length === 0) {
      console.log('🎉 ПОБЕДА: Все враги повержены!');
      combatStats.finish(true);
      this.onVictory?.();
    }
  }
}

export const battleSystem = new BattleSystem();
