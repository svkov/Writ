// Система ввода: обработка клавиатуры и кликов по сущностям

import { ecs } from '../core/ecs';
import { TransformComponent, TargetComponent, NameComponent, FactionComponent } from '../core/components';

export class InputSystem {
  private canvas: HTMLCanvasElement | null = null;
  private playerEntityId: string | null = null;

  init(canvas: HTMLCanvasElement, playerEntityId: string) {
    this.canvas = canvas;
    this.playerEntityId = playerEntityId;

    // Обработка клавиатуры (1/2/3 для переключения целей)
    window.addEventListener('keydown', (e) => {
      if (e.key === '1' || e.key === '2' || e.key === '3') {
        this.switchTargetByIndex(parseInt(e.key) - 1);
      }
    });

    // Обработка кликов по Canvas
    canvas.addEventListener('click', (e) => {
      const rect = canvas.getBoundingClientRect();
      // Pixi логическое пространство = window.innerWidth × window.innerHeight (resizeTo: window).
      // Canvas CSS-размер = game-container (меньше на top/bottom-bar).
      // Pixi v8 по умолчанию resolution=1, поэтому НЕ используем canvas.width/dpr.
      const x = (e.clientX - rect.left) * (window.innerWidth / rect.width);
      const y = (e.clientY - rect.top) * (window.innerHeight / rect.height);
      this.handleClickAt(x, y);
    });
  }

  private switchTargetByIndex(index: number) {
    if (!this.playerEntityId) return;
    
    const player = ecs.getEntity(this.playerEntityId);
    if (!player) return;

    const targetComp = ecs.getComponent<TargetComponent>(player, 'target');
    if (!targetComp) return;

    const enemies = ecs.getEntities().filter(e => {
      const faction = ecs.getComponent<FactionComponent>(e, 'faction');
      return faction?.side === 'enemy';
    });

    if (enemies.length > index) {
      const newTarget = enemies[index];
      targetComp.targetId = newTarget.id;
      const targetName = ecs.getComponent<NameComponent>(newTarget, 'name')?.name;
      console.log(`🎯 Цель переключена на [${targetName || newTarget.id}] (клавиша ${index + 1})`);
    } else {
      console.log(`⚠️ Нет врага под номером ${index + 1}`);
    }
  }

  private handleClickAt(x: number, y: number) {
    if (!this.playerEntityId) return;
    
    const player = ecs.getEntity(this.playerEntityId);
    if (!player) return;

    const targetComp = ecs.getComponent<TargetComponent>(player, 'target');
    if (!targetComp) return;

    // Проверяем, кликнули ли мы по какой-либо вражеской сущности
    const entities = ecs.getEntities();
    for (const entity of entities) {
      const faction = ecs.getComponent<FactionComponent>(entity, 'faction');
      if (faction?.side !== 'enemy') continue;

      const transform = ecs.getComponent<TransformComponent>(entity, 'transform');
      if (!transform) continue;

      if (
        x >= transform.x &&
        x <= transform.x + transform.width &&
        y >= transform.y &&
        y <= transform.y + transform.height
      ) {
        // Кликнули по врагу — переключаем цель
        targetComp.targetId = entity.id;
        const targetName = ecs.getComponent<NameComponent>(entity, 'name')?.name;
        console.log(`🎯 Цель переключена на (клик): [${targetName || entity.id}]`);
        return;
      }
    }
  }
}

export const inputSystem = new InputSystem();
