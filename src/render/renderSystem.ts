import { presentedTransform } from '../core/presentationTransform';
import { Application, Graphics, Text, TextStyle } from 'pixi.js';
import { ecs } from '../core/ecs';
import {
  TransformComponent,
  HealthComponent,
  NameComponent,
  FactionComponent,
  HitFlashComponent,
  TargetComponent,
  CharIdComponent,
  EquipmentVisualComponent,
  StatusEffectsComponent,
} from '../core/components';
import { battleSystem, type DamageEvent } from '../core/battleSystem';
import { DamageNumbers } from './damageNumbers';
import { CharacterRenderer, resolveProceduralRendererKind } from './characterRenderer';
import { BattleBackground, BiomeId } from './battleBackground';
import { BATTLE_GROUND_TOP_Y, getContactShadowShape } from './sceneLayout';
import { EntityStatusLayer } from './statusVisuals';

interface ArenaRenderer {
  setBackground(biome: BiomeId, seed: number): void;
  reset(): void;
  update(delta: number, ally: string | null, target: string | null): DamageEvent[];
}

export class RenderSystem {
  private app: Application;
  private entityRenderers: Map<string, CharacterRenderer> = new Map();
  private entityGraphics: Map<string, Graphics> = new Map(); // selection/target overlays only
  private entityShadows: Map<string, Graphics> = new Map();
  private healthBars: Map<string, Graphics> = new Map();
  private nameTexts: Map<string, Text> = new Map();
  private statusLayers: Map<string, EntityStatusLayer> = new Map();
  private damageNumbers: DamageNumbers;
  public selectedAllyId: string | null = null;
  private background: BattleBackground;
  private currentTargetId: string | null = null;
  private targetPulseTimer = 0;
  private readonly targetPulseDuration = 0.35;
  // Последние параметры фона — для регенерации при resize (F-10)
  private lastBiome: BiomeId | null = null;
  private lastSeed = 0;
  private lastGroundTopY = BATTLE_GROUND_TOP_Y;

  constructor(app: Application, private arena?: ArenaRenderer) {
    this.app = app;
    this.damageNumbers = new DamageNumbers(app);
    this.background = new BattleBackground(app);
    this.app.stage.addChildAt(this.background.container, 0);
    // Resize: пересчитываем фон под новый viewport (F-10)
    window.addEventListener('resize', this._onResize);
  }

  private _onResize = () => {
    if (this.lastBiome !== null) {
      this.background.generate(this.lastBiome, this.lastSeed, this.lastGroundTopY);
    }
  };

  setBackground(biome: BiomeId, seed: number, groundTopY = BATTLE_GROUND_TOP_Y) {
    if (this.arena) return this.arena.setBackground(biome, seed);
    this.lastBiome = biome;
    this.lastSeed = seed;
    this.lastGroundTopY = groundTopY;
    this.background.generate(biome, seed, groundTopY);
  }

  reset() {
    this.arena?.reset();
    for (const r of this.entityRenderers.values()) {
      this.app.stage.removeChild(r.container);
      r.destroy();
    }
    this.entityRenderers.clear();

    for (const shadow of this.entityShadows.values()) this.app.stage.removeChild(shadow);
    for (const gfx of this.entityGraphics.values()) this.app.stage.removeChild(gfx);
    for (const hb of this.healthBars.values()) this.app.stage.removeChild(hb);
    for (const nt of this.nameTexts.values()) this.app.stage.removeChild(nt);
    for (const layer of this.statusLayers.values()) {
      this.app.stage.removeChild(layer.container);
      layer.destroy();
    }
    this.entityShadows.clear();
    this.entityGraphics.clear();
    this.healthBars.clear();
    this.nameTexts.clear();
    this.statusLayers.clear();
    this.currentTargetId = null;
    this.targetPulseTimer = 0;
    this.damageNumbers.reset();
    this.lastBiome = null; // resize не регенерирует фон вне боя
  }

  update(deltaTime: number) {
    const entities = ecs.getEntities();
    const activeTargetId = this.resolveActiveHeroTargetId(entities);
    const numbers = this.arena?.update(deltaTime, this.selectedAllyId, activeTargetId) ?? battleSystem.pendingEvents;
    if (!this.arena) this.background.update(deltaTime);

    // Проигрываем события урона/лечения
    for (const event of numbers) {
      this.damageNumbers.spawn(event);
    }
    battleSystem.pendingEvents = [];

    // Применяем анимационные события от battleSystem
    for (const anim of battleSystem.pendingAnimations) {
      this.entityRenderers.get(anim.entityId)?.setState(anim.state);
    }
    battleSystem.pendingAnimations = [];
    const shieldImpactIds = new Set(battleSystem.pendingShieldImpacts);
    battleSystem.pendingShieldImpacts = [];

    this.damageNumbers.update(deltaTime);

    if (activeTargetId !== this.currentTargetId) {
      this.currentTargetId = activeTargetId;
      this.targetPulseTimer = activeTargetId ? this.targetPulseDuration : 0;
    } else if (this.targetPulseTimer > 0) {
      this.targetPulseTimer = Math.max(0, this.targetPulseTimer - deltaTime);
    }

    // Удаляем отрисовку мёртвых сущностей
    for (const [id, gfx] of this.entityGraphics.entries()) {
      if (!ecs.getEntity(id)) {
        this.app.stage.removeChild(gfx);
        this.entityGraphics.delete(id);

        const shadow = this.entityShadows.get(id);
        if (shadow) {
          this.app.stage.removeChild(shadow);
          this.entityShadows.delete(id);
        }

        const renderer = this.entityRenderers.get(id);
        if (renderer) {
          this.app.stage.removeChild(renderer.container);
          renderer.destroy();
          this.entityRenderers.delete(id);
        }

        const hb = this.healthBars.get(id);
        if (hb) {
          this.app.stage.removeChild(hb);
          this.healthBars.delete(id);
        }

        const nt = this.nameTexts.get(id);
        if (nt) {
          this.app.stage.removeChild(nt);
          this.nameTexts.delete(id);
        }

        const statusLayer = this.statusLayers.get(id);
        if (statusLayer) {
          this.app.stage.removeChild(statusLayer.container);
          statusLayer.destroy();
          this.statusLayers.delete(id);
        }
      }
    }

    // Синхронизируем ECS с Pixi
    for (const entity of entities) {
      const transform = presentedTransform(entity);
      const health = ecs.getComponent<HealthComponent>(entity, 'health');
      const name = ecs.getComponent<NameComponent>(entity, 'name');
      const faction = ecs.getComponent<FactionComponent>(entity, 'faction');
      const statusEffects = ecs.getComponent<StatusEffectsComponent>(entity, 'statusEffects');

      if (!transform) continue;

      // Таймер мигания при ударе
      const hitFlash = ecs.getComponent<HitFlashComponent>(entity, 'hitFlash');
      if (hitFlash) {
        hitFlash.timeLeft -= deltaTime;
        if (hitFlash.timeLeft <= 0) ecs.removeComponent(entity, 'hitFlash');
      }
      const isFlashing = hitFlash !== undefined && hitFlash.timeLeft > 0;
      const isTarget = entity.id === activeTargetId;
      const isSelectedAlly = entity.id === this.selectedAllyId && faction?.side === 'player';

      if (!this.arena) {
        // CharacterRenderer — тело персонажа
        let renderer = this.entityRenderers.get(entity.id);
        if (!renderer) {
          const charIdComp = ecs.getComponent<CharIdComponent>(entity, 'charId');
          const equipmentVisual = ecs.getComponent<EquipmentVisualComponent>(entity, 'equipmentVisual');
          const charType = resolveProceduralRendererKind(charIdComp?.charId);
          renderer = new CharacterRenderer(
            transform.width,
            transform.height,
            charType,
            faction?.side ?? 'enemy',
            equipmentVisual,
          );
          this.app.stage.addChild(renderer.container);
          this.entityRenderers.set(entity.id, renderer);
        }

        let shadow = this.entityShadows.get(entity.id);
        if (!shadow) {
          shadow = new Graphics();
          this.app.stage.addChildAt(shadow, 1);
          this.entityShadows.set(entity.id, shadow);
        }
        shadow.clear();
        const shadowShape = getContactShadowShape(transform);
        shadow.ellipse(
          shadowShape.centerX,
          shadowShape.centerY,
          shadowShape.radiusX,
          shadowShape.radiusY,
        ).fill({ color: 0x000000, alpha: shadowShape.alpha });

        renderer.container.x = transform.x;
        renderer.container.y = transform.y;
        renderer.setHitFlash(isFlashing);
        const isStunned = statusEffects?.effects.some(effect => effect.type === 'stun') ?? false;
        renderer.update(isStunned ? 0 : deltaTime);
      }

      let statusLayer = this.statusLayers.get(entity.id);
      if (!statusLayer) {
        statusLayer = new EntityStatusLayer();
        this.app.stage.addChild(statusLayer.container);
        this.statusLayers.set(entity.id, statusLayer);
      }
      statusLayer.update(transform, battleSystem.getStatusEffects(entity.id), deltaTime);
      if (shieldImpactIds.has(entity.id)) {
        statusLayer.flash('shield');
      }

      // Overlay — только контуры выделения/цели (поверх персонажа)
      let gfx = this.entityGraphics.get(entity.id);
      if (!gfx) {
        gfx = new Graphics();
        this.app.stage.addChild(gfx);
        this.entityGraphics.set(entity.id, gfx);
      }

      gfx.clear();

      if (isSelectedAlly && !this.arena) {
        gfx.rect(transform.x - 4, transform.y - 4, transform.width + 8, transform.height + 8);
        gfx.stroke({ color: 0x00bfff, width: 2 });
      }

      if (isTarget && !this.arena) {
        this.drawTargetMarker(gfx, transform);
      }

      // In tight formations the next ally's two-line label would cover the ring above it.
      const inlineName = this.arena && faction?.side === 'player' && name ? 46 : 0;
      // HP-бар
      if (health) {
        let hb = this.healthBars.get(entity.id);
        if (!hb) {
          hb = new Graphics();
          this.app.stage.addChild(hb);
          this.healthBars.set(entity.id, hb);
        }

        hb.clear();
        const barWidth = transform.width - inlineName;
        const barHeight = 6;
        const barX = transform.x + inlineName;
        const barY = transform.y - 12;

        if (this.arena) {
          hb.roundRect(barX - 2, barY - 2, barWidth + 4, barHeight + 4, 3);
          hb.fill({ color: 0x07121e, alpha: 0.88 });
        }
        hb.rect(barX, barY, barWidth, barHeight);
        hb.fill({ color: 0x555555 });

        const healthPercent = health.current / health.max;
        const fillBarColor = faction?.side === 'player'
          ? (this.arena ? 0x74eac3 : 0x2ecc71)
          : (this.arena ? 0xff745e : 0xe74c3c);
        hb.rect(barX, barY, barWidth * healthPercent, barHeight);
        hb.fill({ color: fillBarColor });
      }

      // Имя сущности
      if (name) {
        let nt = this.nameTexts.get(entity.id);
        if (!nt) {
          const style = new TextStyle({
            fontFamily: this.arena ? 'Manrope Variable' : 'Arial',
            fontSize: 12,
            ...(this.arena ? {fontWeight: 'bold' as const, stroke: {color: 0x09172a, width: 3}} : {}),
            fill: '#ffffff',
            dropShadow: { color: '#000000', distance: 1 },
          });
          nt = new Text({ text: name.name, style });
          this.app.stage.addChild(nt);
          this.nameTexts.set(entity.id, nt);
        }
        nt.text = name.name;
        nt.x = transform.x + ((inlineName || transform.width) - nt.width) / 2;
        nt.y = transform.y - (inlineName ? 18 : this.arena ? 32 : 28);
      }
    }
  }

  private resolveActiveHeroTargetId(entities = ecs.getEntities()): string | null {
    const activeHero = this.selectedAllyId
      ? entities.find(entity => entity.id === this.selectedAllyId)
      : null;
    const activeTargetId = activeHero
      ? ecs.getComponent<TargetComponent>(activeHero, 'target')?.targetId ?? null
      : null;
    if (this.isLivingEntity(activeTargetId)) return activeTargetId;

    for (const entity of entities) {
      if (ecs.getComponent<FactionComponent>(entity, 'faction')?.side !== 'player') continue;
      const targetId = ecs.getComponent<TargetComponent>(entity, 'target')?.targetId ?? null;
      if (this.isLivingEntity(targetId)) return targetId;
    }

    return null;
  }

  private isLivingEntity(entityId: string | null | undefined): boolean {
    if (!entityId) return false;
    const entity = ecs.getEntity(entityId);
    if (!entity) return false;
    const health = ecs.getComponent<HealthComponent>(entity, 'health');
    return !!health && health.current > 0;
  }

  private drawTargetMarker(gfx: Graphics, transform: TransformComponent): void {
    const pulse = this.targetPulseDuration > 0
      ? this.targetPulseTimer / this.targetPulseDuration
      : 0;
    const bracket = 16 + pulse * 4;
    const left = transform.x - 7 - pulse * 3;
    const right = transform.x + transform.width + 7 + pulse * 3;
    const top = transform.y - 8 - pulse * 2;
    const bottom = transform.y + transform.height + 8 + pulse * 2;
    gfx.moveTo(left + bracket, top).lineTo(left, top).lineTo(left, top + bracket);
    gfx.moveTo(right - bracket, top).lineTo(right, top).lineTo(right, top + bracket);
    gfx.moveTo(left, bottom - bracket).lineTo(left, bottom).lineTo(left + bracket, bottom);
    gfx.moveTo(right, bottom - bracket).lineTo(right, bottom).lineTo(right - bracket, bottom);
    gfx.stroke({ color: 0xfff4a3, width: 2, alpha: 0.9 });
  }

  public getTargetMarkerDebug(): {
    activeHeroId: string | null;
    targetId: string | null;
    targetName: string | null;
    visible: boolean;
    pulseActive: boolean;
    markerShape: 'corner_brackets';
  } {
    const targetId = this.resolveActiveHeroTargetId();
    const targetEntity = targetId ? ecs.getEntity(targetId) : null;
    return {
      activeHeroId: this.selectedAllyId,
      targetId,
      targetName: targetEntity ? ecs.getComponent<NameComponent>(targetEntity, 'name')?.name ?? null : null,
      visible: !!targetId,
      pulseActive: this.targetPulseTimer > 0,
      markerShape: 'corner_brackets',
    };
  }
}
