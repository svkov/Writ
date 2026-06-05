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
  TransformComponent
} from './components';

export interface DamageEvent {
  x: number;
  y: number;
  amount: number;
  faction: 'player' | 'enemy'; // фракция получателя урона/лечения
  type: 'damage' | 'heal';
}

export class BattleSystem {
  private lastTick: number = 0;
  public tickRate: number = 0.1; // 0.1с тик логики (10Hz)
  public pendingEvents: DamageEvent[] = [];

  update(deltaTime: number, currentTime: number) {
    // Обновляем кулдауны
    const entities = ecs.getEntities();
    for (const entity of entities) {
      // Базовый кулдаун атаки
      const cd = ecs.getComponent<CooldownComponent>(entity, 'cooldown');
      if (cd && cd.current > 0) {
        cd.current = Math.max(0, cd.current - deltaTime);
      }

      // Кулдауны навыков
      const skill = ecs.getComponent<SkillComponent>(entity, 'skill');
      if (skill && skill.currentCd > 0) {
        skill.currentCd = Math.max(0, skill.currentCd - deltaTime);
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

    for (const entity of entities) {
      const health = ecs.getComponent<HealthComponent>(entity, 'health');
      if (!health || health.current <= 0) continue;

      const name = ecs.getComponent<NameComponent>(entity, 'name')?.name || 'Unknown';
      const faction = ecs.getComponent<FactionComponent>(entity, 'faction');
      const skill = ecs.getComponent<SkillComponent>(entity, 'skill');

      // Приоритет: если есть навык и он готов, используем его
      if (skill && skill.currentCd <= 0) {
        this.useSkill(entity, skill, name, faction);
        continue;
      }

      // Иначе используем базовую атаку
      this.processBasicAttack(entity, name, faction);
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
        const damage = Math.floor((skill.value * 100) / (100 + targetStats.def));
        targetHealth.current = Math.max(0, targetHealth.current - damage);

        console.log(`✨ [${casterName}] использует ${skill.id} → [${targetName}]: ${damage} урона`);
        this.emitDamage(target, damage, 'damage');

        skill.currentCd = skill.cooldown;

        if (targetHealth.current <= 0) {
          this.onEntityDefeated(target);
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
          this.emitDamage(healTarget, actualHeal, 'heal');
        }
      } else {
        console.log(`⚠️ [${casterName}] хотел лечить, но все союзники здоровы`);
      }

      skill.currentCd = skill.cooldown;
    }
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
    }
  }

  private processBasicAttack(
    attacker: Entity,
    attackerName: string,
    faction: FactionComponent | undefined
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
        const damage = Math.floor((stats.atk * 100) / (100 + targetStats.def));
        targetHealth.current = Math.max(0, targetHealth.current - damage);

        console.log(`⚔️ [${attackerName}] атакует [${targetName}]: ${damage} урона. (HP: ${targetHealth.current}/${targetHealth.max})`);
        this.emitDamage(target, damage, 'damage');

        cd.current = stats.attackCooldown;

        if (targetHealth.current <= 0) {
          this.onEntityDefeated(target);
        }
      }
    }
  }

  private onEntityDefeated(entity: Entity) {
    const name = ecs.getComponent<NameComponent>(entity, 'name')?.name || 'Unknown';
    console.log(`💀 [${name}] повержен!`);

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

  private checkBattleEnd() {
    const entities = ecs.getEntities();
    const players = entities.filter(e => ecs.getComponent<FactionComponent>(e, 'faction')?.side === 'player');
    const enemies = entities.filter(e => ecs.getComponent<FactionComponent>(e, 'faction')?.side === 'enemy');

    if (players.length === 0 && enemies.length === 0) {
      console.log('🏁 БОЙ ОКОНЧЕН: Никто не выжил.');
    } else if (players.length === 0) {
      console.log('💀 ПОРАЖЕНИЕ: Все герои погибли.');
    } else if (enemies.length === 0) {
      console.log('🎉 ПОБЕДА: Все враги повержены!');
    }
  }
}

export const battleSystem = new BattleSystem();
