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
import { battleSystem } from '../core/battleSystem';
import { DamageNumbers } from './damageNumbers';
import { CharacterRenderer, hasProceduralRenderer } from './characterRenderer';
import { BattleBackground, BiomeId } from './battleBackground';
import { BATTLE_GROUND_TOP_Y, getContactShadowShape } from './sceneLayout';
import { EntityStatusLayer } from './statusVisuals';

export class RenderSystem {
  private app: Application;
  private entityRenderers: Map<string, CharacterRenderer> = new Map();
  private entityGraphics: Map<string, Graphics> = new Map(); // selection/target overlays only
  private entityShadows: Map<string, Graphics> = new Map();
  private healthBars: Map<string, Graphics> = new Map();
  private nameTexts: Map<string, Text> = new Map();
  private statusLayers: Map<string, EntityStatusLayer> = new Map();
  private damageNumbers: DamageNumbers;
  private highlightTimer: number = 0;
  private highlightVisible: boolean = true;
  public selectedAllyId: string | null = null;
  private background: BattleBackground;
  // Последние параметры фона — для регенерации при resize (F-10)
  private lastBiome: BiomeId | null = null;
  private lastSeed = 0;
  private lastGroundTopY = BATTLE_GROUND_TOP_Y;

  constructor(app: Application) {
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
    this.lastBiome = biome;
    this.lastSeed = seed;
    this.lastGroundTopY = groundTopY;
    this.background.generate(biome, seed, groundTopY);
  }

  reset() {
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
    this.highlightTimer = 0;
    this.highlightVisible = true;
    this.damageNumbers.reset();
    this.lastBiome = null; // resize не регенерирует фон вне боя
  }

  update(deltaTime: number) {
    this.background.update(deltaTime);

    // Проигрываем события урона/лечения
    for (const event of battleSystem.pendingEvents) {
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

    // Мигание подсветки цели каждые 0.5с
    this.highlightTimer += deltaTime;
    if (this.highlightTimer >= 0.5) {
      this.highlightTimer = 0;
      this.highlightVisible = !this.highlightVisible;
    }

    // Находим цель игрока
    const player = ecs.getEntities().find(
      e => ecs.getComponent<FactionComponent>(e, 'faction')?.side === 'player'
    );
    const playerTargetId = player
      ? ecs.getComponent<TargetComponent>(player, 'target')?.targetId
      : null;

    const entities = ecs.getEntities();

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
      const transform = ecs.getComponent<TransformComponent>(entity, 'transform');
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
      const isTarget = entity.id === playerTargetId;
      const isSelectedAlly = entity.id === this.selectedAllyId && faction?.side === 'player';

      // CharacterRenderer — тело персонажа
      let renderer = this.entityRenderers.get(entity.id);
      if (!renderer) {
        const charIdComp = ecs.getComponent<CharIdComponent>(entity, 'charId');
        const equipmentVisual = ecs.getComponent<EquipmentVisualComponent>(entity, 'equipmentVisual');
        const charType = charIdComp?.charId && hasProceduralRenderer(charIdComp.charId)
          ? charIdComp.charId
          : 'default';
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

      if (isSelectedAlly) {
        gfx.rect(transform.x - 4, transform.y - 4, transform.width + 8, transform.height + 8);
        gfx.stroke({ color: 0x00bfff, width: 2 });
      }

      if (isTarget && this.highlightVisible) {
        gfx.rect(transform.x - 3, transform.y - 3, transform.width + 6, transform.height + 6);
        gfx.stroke({ color: 0xffff00, width: 3 });
      }

      // HP-бар
      if (health) {
        let hb = this.healthBars.get(entity.id);
        if (!hb) {
          hb = new Graphics();
          this.app.stage.addChild(hb);
          this.healthBars.set(entity.id, hb);
        }

        hb.clear();
        const barWidth = transform.width;
        const barHeight = 6;
        const barX = transform.x;
        const barY = transform.y - 12;

        hb.rect(barX, barY, barWidth, barHeight);
        hb.fill({ color: 0x555555 });

        const healthPercent = health.current / health.max;
        const fillBarColor = faction?.side === 'player' ? 0x2ecc71 : 0xe74c3c;
        hb.rect(barX, barY, barWidth * healthPercent, barHeight);
        hb.fill({ color: fillBarColor });
      }

      // Имя сущности
      if (name) {
        let nt = this.nameTexts.get(entity.id);
        if (!nt) {
          const style = new TextStyle({
            fontFamily: 'Arial',
            fontSize: 12,
            fill: '#ffffff',
            dropShadow: { color: '#000000', distance: 1 },
          });
          nt = new Text({ text: name.name, style });
          this.app.stage.addChild(nt);
          this.nameTexts.set(entity.id, nt);
        }
        nt.text = name.name;
        nt.x = transform.x + transform.width / 2 - nt.width / 2;
        nt.y = transform.y - 28;
      }
    }
  }
}
