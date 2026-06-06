import { Application, Graphics, Text, TextStyle } from 'pixi.js';
import { ecs, Entity } from '../core/ecs';
import {
  TransformComponent,
  HealthComponent,
  NameComponent,
  FactionComponent,
  HitFlashComponent,
  TargetComponent,
} from '../core/components';
import { battleSystem } from '../core/battleSystem';
import { DamageNumbers } from './damageNumbers';

export class RenderSystem {
  private app: Application;
  private entityGraphics: Map<string, Graphics> = new Map();
  private healthBars: Map<string, Graphics> = new Map();
  private nameTexts: Map<string, Text> = new Map();
  private damageNumbers: DamageNumbers;
  private highlightTimer: number = 0;
  private highlightVisible: boolean = true;
  public selectedAllyId: string | null = null;

  constructor(app: Application) {
    this.app = app;
    this.damageNumbers = new DamageNumbers(app);
  }

  reset() {
    for (const gfx of this.entityGraphics.values()) this.app.stage.removeChild(gfx);
    for (const hb of this.healthBars.values()) this.app.stage.removeChild(hb);
    for (const nt of this.nameTexts.values()) this.app.stage.removeChild(nt);
    this.entityGraphics.clear();
    this.healthBars.clear();
    this.nameTexts.clear();
    this.highlightTimer = 0;
    this.highlightVisible = true;
    this.damageNumbers.reset();
  }

  update(deltaTime: number) {
    // Проигрываем события урона и лечения от battleSystem
    for (const event of battleSystem.pendingEvents) {
      this.damageNumbers.spawn(event);
    }
    battleSystem.pendingEvents = [];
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
      }
    }

    // Синхронизируем ECS с Pixi
    for (const entity of entities) {
      const transform = ecs.getComponent<TransformComponent>(entity, 'transform');
      const health = ecs.getComponent<HealthComponent>(entity, 'health');
      const name = ecs.getComponent<NameComponent>(entity, 'name');
      const faction = ecs.getComponent<FactionComponent>(entity, 'faction');

      if (!transform) continue;

      // Обработка таймера мигания при ударе
      const hitFlash = ecs.getComponent<HitFlashComponent>(entity, 'hitFlash');
      if (hitFlash) {
        hitFlash.timeLeft -= deltaTime;
        if (hitFlash.timeLeft <= 0) {
          ecs.removeComponent(entity, 'hitFlash');
        }
      }
      const isFlashing = hitFlash && hitFlash.timeLeft > 0;
      const isTarget = entity.id === playerTargetId;
      const isSelectedAlly = entity.id === this.selectedAllyId && faction?.side === 'player';

      // Создаём или обновляем графику сущности
      let gfx = this.entityGraphics.get(entity.id);
      if (!gfx) {
        gfx = new Graphics();
        this.app.stage.addChild(gfx);
        this.entityGraphics.set(entity.id, gfx);
      }

      gfx.clear();

      // Подсветка выбранного союзника: голубой контур
      if (isSelectedAlly) {
        gfx.rect(transform.x - 4, transform.y - 4, transform.width + 8, transform.height + 8);
        gfx.stroke({ color: 0x00bfff, width: 2 });
      }

      // Подсветка цели: жёлтый мигающий контур
      if (isTarget && this.highlightVisible) {
        gfx.rect(transform.x - 3, transform.y - 3, transform.width + 6, transform.height + 6);
        gfx.stroke({ color: 0xffff00, width: 3 });
      }

      // Тело сущности: белое при ударе, иначе обычный цвет
      const fillColor = isFlashing ? 0xffffff : transform.color;
      gfx.rect(transform.x, transform.y, transform.width, transform.height);
      gfx.fill({ color: fillColor });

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
            dropShadow: true,
            dropShadowColor: '#000000',
            dropShadowDistance: 1,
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
