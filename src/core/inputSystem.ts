import { presentedTransform } from '../core/presentationTransform';
// Система ввода: обработка клавиатуры и кликов по сущностям

import { ecs, type Entity } from '../core/ecs';
import { TargetComponent, NameComponent, FactionComponent, ActiveSkillsComponent, SkillComponent } from '../core/components';
import { battleSystem } from '../core/battleSystem';
import { fieldThreats } from './tacticalField';

export const HERO_SELECT_HOTKEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'] as const;
export const SKILL_SLOT_HOTKEYS = ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT'] as const;
export const BASIC_ATTACK_HOTKEY = 'Space' as const;
export const TARGET_CYCLE_HOTKEY = 'Tab' as const;
export const PAUSE_HOTKEY = 'KeyZ' as const;
export const SLOWDOWN_HOTKEY = 'KeyX' as const;
export const SPEEDUP_HOTKEY = 'KeyC' as const;
const INTERRUPT_HOTKEY = 'KeyF';

export function getHeroSelectHotkeyIndex(code: string): number | null {
  const index = HERO_SELECT_HOTKEYS.findIndex(key => key === code);
  return index === -1 ? null : index;
}

export function getSkillSlotHotkeyIndex(code: string): number | null {
  const index = SKILL_SLOT_HOTKEYS.findIndex(key => key === code);
  return index === -1 ? null : index;
}

export function isTextEntryTarget(target: EventTarget | null): boolean {
  const element = target as {
    tagName?: string;
    isContentEditable?: boolean;
    closest?: (selector: string) => unknown;
  } | null;
  if (!element || typeof element !== 'object') return false;
  const tagName = typeof element.tagName === 'string' ? element.tagName.toLowerCase() : '';
  return (
    tagName === 'input' ||
    tagName === 'select' ||
    tagName === 'textarea' ||
    element.isContentEditable === true ||
    Boolean(element.closest?.('[contenteditable="true"]'))
  );
}

export function getCanvasPoint(event: MouseEvent, canvas: HTMLCanvasElement) {
  const rect = canvas.getBoundingClientRect();
  // Pixi uses resolution 1. In 3D the label plane can extend beyond a narrow window.
  return {
    x: (event.clientX - rect.left) * canvas.width / rect.width,
    y: (event.clientY - rect.top) * canvas.height / rect.height,
  };
}

export function nearestAtPoint(entities: Entity[], x: number, y: number) {
  let nearest: Entity | undefined;
  let distance = Infinity;
  for (const entity of entities) {
    if (!ecs.getComponent<FactionComponent>(entity, 'faction')) continue;
    const rect = presentedTransform(entity);
    if (!rect || x < rect.x || y < rect.y || x > rect.x + rect.width || y > rect.y + rect.height) continue;
    const d = (x - rect.x - rect.width / 2) ** 2 + (y - rect.y - rect.height / 2) ** 2;
    if (d < distance) {
      nearest = entity;
      distance = d;
    }
  }
  return nearest;
}

class InputSystem {
  private playerEntityId: string | null = null;
  private selectedEntityId: string | null = null;
  private partyEntityIds: string[] = [];
  private listenersAttached: boolean = false;
  private manualActionsEnabled = true;
  private battleMode = false;
  public onMove: ((entityId: string, x: number, y: number) => boolean) | null = null;
  public onAllySelected: ((entityId: string) => void) | null = null;
  public onSpeedControl: ((action: 'pause' | 'slowdown' | 'speedup') => void) | null = null;
  public onManualActionExecuted: (() => void) | null = null;

  setPlayer(playerEntityId: string) {
    this.playerEntityId = playerEntityId;
    this.selectedEntityId = playerEntityId;
  }

  setSelectedEntity(entityId: string) {
    this.selectedEntityId = entityId;
  }

  setBattleParty(entityIds: string[]) {
    this.partyEntityIds = [...entityIds];
    if (this.selectedEntityId && this.partyEntityIds.includes(this.selectedEntityId)) return;
    this.selectedEntityId = this.playerEntityId ?? this.partyEntityIds[0] ?? null;
  }

  setManualActionsEnabled(value: boolean) {
    this.manualActionsEnabled = value;
  }

  setBattleMode(value: boolean) {
    this.battleMode = value;
  }

  init(canvas: HTMLCanvasElement, playerEntityId: string, acceptsKeys?: () => boolean) {
    this.playerEntityId = playerEntityId;

    if (this.listenersAttached) return;
    this.listenersAttached = true;

    window.addEventListener('keydown', (e) => {
      if (acceptsKeys && (e.defaultPrevented || isTextEntryTarget(e.target) || !acceptsKeys())) return;
      const heroIndex = this.onMove && e.code === 'Digit6' ? 5 : getHeroSelectHotkeyIndex(e.code);
      if (heroIndex !== null) {
        if (!this.battleMode || !this.manualActionsEnabled || e.ctrlKey || e.metaKey || isTextEntryTarget(e.target)) return;
        e.preventDefault();
        this.selectPartyMemberByIndex(heroIndex);
        return;
      }

      const skillIndex = getSkillSlotHotkeyIndex(e.code);
      if (skillIndex !== null) {
        if (!this.battleMode || !this.manualActionsEnabled || e.ctrlKey || e.metaKey || isTextEntryTarget(e.target)) return;
        e.preventDefault();
        this.activateSkillSlot(skillIndex);
        return;
      }

      if (e.code === INTERRUPT_HOTKEY && this.battleMode && this.manualActionsEnabled) {
        if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || isTextEntryTarget(e.target)) return;
        const next = fieldThreats()[0];
        if (next && battleSystem.interruptCast(next.casterId)) e.preventDefault();
      } else if (e.code === TARGET_CYCLE_HOTKEY) {
        e.preventDefault();
        this.cycleTarget();
      } else if (e.code === BASIC_ATTACK_HOTKEY) {
        if (!this.battleMode || e.defaultPrevented || isTextEntryTarget(e.target)) return;
        // До первого диалога слой скрыт через CSS. В 3D его уже проверил acceptsKeys.
        if (!acceptsKeys && document.getElementById('dialogue-overlay')?.getClientRects().length) return;
        e.preventDefault();
        if (!this.manualActionsEnabled) return;
        this.triggerBasicAttack();
      } else if (e.code === PAUSE_HOTKEY || e.code === SLOWDOWN_HOTKEY || e.code === SPEEDUP_HOTKEY) {
        if (!this.battleMode || isTextEntryTarget(e.target)) return;
        e.preventDefault();
        if (e.code === PAUSE_HOTKEY) this.onSpeedControl?.('pause');
        else if (e.code === SLOWDOWN_HOTKEY) this.onSpeedControl?.('slowdown');
        else this.onSpeedControl?.('speedup');
      }
    });

    canvas.addEventListener('click', (e) => {
      if (this.battleMode && acceptsKeys && !acceptsKeys()) return;
      const { x, y } = getCanvasPoint(e, canvas);
      this.handleClickAt(x, y);
    });
  }

  private triggerBasicAttack() {
    const entityId = this.selectedEntityId ?? this.playerEntityId;
    if (!entityId) return;
    if (battleSystem.triggerBasicAttack(entityId)) {
      this.onManualActionExecuted?.();
    }
  }

  private activateSkillSlot(idx: number) {
    const entityId = this.selectedEntityId ?? this.playerEntityId;
    if (!entityId) return;
    const entity = ecs.getEntity(entityId);
    if (!entity) return;
    const entitySkill = ecs.getComponent<SkillComponent>(entity, 'skill');
    if (entitySkill && idx === 0) {
      if (battleSystem.activateEntitySkill(entityId)) {
        this.onManualActionExecuted?.();
      }
      return;
    }

    const activeSkills = ecs.getComponent<ActiveSkillsComponent>(entity, 'activeSkills');
    if (activeSkills) {
      const activeSkillIndex = entitySkill ? idx - 1 : idx;
      if (activeSkillIndex >= 0 && battleSystem.activateSkill(entityId, activeSkillIndex)) {
        this.onManualActionExecuted?.();
      }
    }
  }

  cycleTarget() {
    battleSystem.recordManualInput();
    const entityId = this.selectedEntityId ?? this.playerEntityId;
    if (!entityId) return;

    const player = ecs.getEntity(entityId);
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
    const partyId = this.selectedEntityId ?? this.playerEntityId;
    const hit = nearestAtPoint(ecs.getEntities(), x, y);
    if (!hit) {
      if (this.battleMode && this.manualActionsEnabled && partyId && this.onMove?.(partyId, x, y)) {
        battleSystem.recordManualInput();
      }
      return;
    }
    const side = ecs.getComponent<FactionComponent>(hit, 'faction')?.side;
    if (side === 'player') {
      if (!this.battleMode || !this.onMove) battleSystem.recordManualInput();
      this.onAllySelected?.(hit.id);
      return;
    }
    const player = partyId && ecs.getEntity(partyId);
    if (!player || side !== 'enemy') return;
    const target = ecs.getComponent<TargetComponent>(player, 'target');
    if (target) {
      battleSystem.recordManualInput();
      target.targetId = hit.id;
    }
  }

  private selectPartyMemberByIndex(index: number) {
    const entityId = this.partyEntityIds[index];
    if (!entityId || !ecs.getEntity(entityId)) return;
    this.selectedEntityId = entityId;
    this.onAllySelected?.(entityId);
  }
}

export const inputSystem = new InputSystem();
