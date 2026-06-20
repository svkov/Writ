// Система ввода: обработка клавиатуры и кликов по сущностям

import { ecs } from '../core/ecs';
import { TransformComponent, TargetComponent, NameComponent, FactionComponent, ActiveSkillsComponent } from '../core/components';
import { battleSystem } from '../core/battleSystem';

class InputSystem {
  private playerEntityId: string | null = null;
  private selectedEntityId: string | null = null;
  private listenersAttached: boolean = false;
  private manualActionsEnabled = true;
  public onAllySelected: ((entityId: string) => void) | null = null;

  setPlayer(playerEntityId: string) {
    this.playerEntityId = playerEntityId;
    this.selectedEntityId = playerEntityId;
  }

  setSelectedEntity(entityId: string) {
    this.selectedEntityId = entityId;
  }

  setManualActionsEnabled(value: boolean) {
    this.manualActionsEnabled = value;
  }

  init(canvas: HTMLCanvasElement, playerEntityId: string) {
    this.playerEntityId = playerEntityId;

    if (this.listenersAttached) return;
    this.listenersAttached = true;

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Tab') {
        e.preventDefault();
        battleSystem.recordManualInput();
        this.cycleTarget();
      } else if (e.code === 'Space') {
        // Пропускаем если диалог открыт (Space там перелистывает реплики)
        const dialogueOverlay = document.getElementById('dialogue-overlay');
        if (dialogueOverlay && dialogueOverlay.style.display !== 'none') return;
        e.preventDefault();
        if (!this.manualActionsEnabled) return;
        this.triggerBasicAttack();
      } else if (e.code === 'Digit1') {
        if (!this.manualActionsEnabled) return;
        this.activateSkillSlot(0);
      } else if (e.code === 'Digit2') {
        if (!this.manualActionsEnabled) return;
        this.activateSkillSlot(1);
      }
    });

    canvas.addEventListener('click', (e) => {
      const rect = canvas.getBoundingClientRect();
      // Pixi логическое пространство = window.innerWidth × window.innerHeight (resizeTo: window).
      // Canvas CSS-размер = game-container (меньше на top/bottom-bar).
      const x = (e.clientX - rect.left) * (window.innerWidth / rect.width);
      const y = (e.clientY - rect.top) * (window.innerHeight / rect.height);
      this.handleClickAt(x, y);
    });
  }

  private triggerBasicAttack() {
    const entityId = this.selectedEntityId ?? this.playerEntityId;
    if (!entityId) return;
    const entity = ecs.getEntity(entityId);
    if (!entity) return;
    // Только для сущностей с activeSkills (лучник/Лира)
    const activeSkills = ecs.getComponent<ActiveSkillsComponent>(entity, 'activeSkills');
    if (!activeSkills) return;
    battleSystem.triggerBasicAttack(entityId);
  }

  private activateSkillSlot(idx: number) {
    const entityId = this.selectedEntityId ?? this.playerEntityId;
    if (!entityId) return;
    const entity = ecs.getEntity(entityId);
    if (!entity) return;
    const activeSkills = ecs.getComponent<ActiveSkillsComponent>(entity, 'activeSkills');
    if (activeSkills) {
      battleSystem.activateSkill(entityId, idx);
    } else if (idx === 0) {
      battleSystem.activateEntitySkill(entityId);
    }
  }

  private cycleTarget() {
    if (!this.playerEntityId) return;

    const player = ecs.getEntity(this.playerEntityId);
    if (!player) return;

    const targetComp = ecs.getComponent<TargetComponent>(player, 'target');
    if (!targetComp) return;

    const enemies = ecs.getEntities().filter(e => {
      const faction = ecs.getComponent<FactionComponent>(e, 'faction');
      return faction?.side === 'enemy';
    });

    if (enemies.length === 0) return;

    const currentIndex = enemies.findIndex(e => e.id === targetComp.targetId);
    const nextIndex = (currentIndex + 1) % enemies.length;
    const nextTarget = enemies[nextIndex];
    targetComp.targetId = nextTarget.id;

    const targetName = ecs.getComponent<NameComponent>(nextTarget, 'name')?.name;
    console.log(`🎯 Цель → [${targetName || nextTarget.id}] (Tab)`);
  }

  private handleClickAt(x: number, y: number) {
    const entities = ecs.getEntities();

    // Союзники: клик выбирает персонажа (переключает UI), не меняет цель
    for (const entity of entities) {
      const faction = ecs.getComponent<FactionComponent>(entity, 'faction');
      if (faction?.side !== 'player') continue;

      const transform = ecs.getComponent<TransformComponent>(entity, 'transform');
      if (!transform) continue;

      if (
        x >= transform.x &&
        x <= transform.x + transform.width &&
        y >= transform.y &&
        y <= transform.y + transform.height
      ) {
        battleSystem.recordManualInput();
        this.onAllySelected?.(entity.id);
        return;
      }
    }

    // Враги: клик устанавливает их как цель основного героя
    if (!this.playerEntityId) return;
    const player = ecs.getEntity(this.playerEntityId);
    if (!player) return;

    const targetComp = ecs.getComponent<TargetComponent>(player, 'target');
    if (!targetComp) return;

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
        battleSystem.recordManualInput();
        targetComp.targetId = entity.id;
        const targetName = ecs.getComponent<NameComponent>(entity, 'name')?.name;
        console.log(`🎯 Цель → [${targetName || entity.id}] (клик)`);
        return;
      }
    }
  }
}

export const inputSystem = new InputSystem();
