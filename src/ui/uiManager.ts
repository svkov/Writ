import { archetype } from '../core/forging';
import { buildHeroActionViewModel } from '../core/heroActionViewModel';
import { is3D } from '../editionMode';
import { inputSystem } from '../core/inputSystem';
import { battleSystem } from '../core/battleSystem';
// Менеджер пользовательского интерфейса

import { getArbitrationReasonLabel, renderFlowDiagram, updateFlowExecutionExplanation } from './flowRenderer';
import { scriptEngine, EvalStep, getCharacterSkillDefs } from '../core/scriptEngine';
import type { CharacterScriptInput } from '../core/scriptEngine';
import { ecs } from '../core/ecs';
import type { NameComponent, TargetComponent } from '../core/components';
import {
  playerSettings,
  PREP_RIGHT_PANEL_WIDTH_MAX,
  PREP_RIGHT_PANEL_WIDTH_MIN,
  type BattleSpeed,
} from '../core/playerSettings';
import {
  getBasicAttackHotkeyLabel,
  getBattleHotkeyHintCopy,
  getHeroSelectHotkeyLabel,
  getSpeedHotkeysLessonCopy,
  getSkillSlotHotkeyLabels,
} from '../core/hotkeys';
import type { PrepPartyCardViewModel } from '../core/prepViewModel';
import { getCharacterDisplayName, text, textf } from '../content/texts';

export type TimeScale = BattleSpeed;

interface SkillDef {
  id: string;
  key?: string;
  icon: string;
  name: string;
  desc: string;
}

const BASIC_ATTACK_SKILL: SkillDef = {
  id: 'basic_attack', key: getBasicAttackHotkeyLabel(), icon: '⚔️', name: text('skill.basicAttack.name'), desc: text('skill.basicAttack.desc'),
};

const SKILL_SLOT_KEYS = getSkillSlotHotkeyLabels();

const PASSIVE_SKILLS: Record<string, SkillDef> = {
  healer: { id: 'passive_healer', key: SKILL_SLOT_KEYS[0], icon: '💊', name: text('skill.ally_heal.name'), desc: text('skill.passive.healer.desc') },
  paladin: { id: 'passive_paladin', key: SKILL_SLOT_KEYS[0], icon: '🛡️', name: text('skill.taunt.name'), desc: text('skill.passive.paladin.desc') },
  zara: { id: 'passive_zara', key: SKILL_SLOT_KEYS[0], icon: '🧪', name: text('skill.ember_bolt.name'), desc: text('skill.passive.zara.desc') },
  kaios: { id: 'passive_kaios', key: SKILL_SLOT_KEYS[0], icon: '🪓', name: text('skill.frenzy_strike.name'), desc: text('skill.passive.kaios.desc') },
  grim: { id: 'passive_grim', key: SKILL_SLOT_KEYS[0], icon: '💀', name: text('skill.bone_guard.name'), desc: text('skill.passive.grim.desc') },
};

const PASSIVE_BASIC_ATTACK: Record<string, SkillDef> = {
  healer:  { id: 'basic_attack_healer', key: getBasicAttackHotkeyLabel(), icon: '🤜', name: text('skill.basicAttack.name'), desc: text('skill.basicAttack.healer.desc') },
  paladin: { id: 'basic_attack_paladin', key: getBasicAttackHotkeyLabel(), icon: '🛡️', name: text('skill.basicAttack.name'), desc: text('skill.basicAttack.paladin.desc') },
  zara:    { id: 'basic_attack_zara', key: getBasicAttackHotkeyLabel(), icon: '✨', name: text('skill.basicAttack.name'), desc: text('skill.basicAttack.zara.desc') },
  kaios:   { id: 'basic_attack_kaios', key: getBasicAttackHotkeyLabel(), icon: '⚔️', name: text('skill.basicAttack.name'), desc: text('skill.basicAttack.kaios.desc') },
  grim:    { id: 'basic_attack_grim', key: getBasicAttackHotkeyLabel(), icon: '🕯️', name: text('skill.basicAttack.name'), desc: text('skill.basicAttack.grim.desc') },
};

const PASSIVE_SKILL_IDS = new Set(['ally_heal', 'taunt', 'ember_bolt', 'frenzy_strike', 'bone_guard']);

const CLASS_LABELS: Record<string, string> = {
  archer: text('workshop.class.archer'),
  support: text('workshop.class.support'),
  mage: text('workshop.class.mage'),
  warrior: text('workshop.class.warrior'),
};

export interface PartyMemberInfo {
  entityId: string;
  charId: string;
  name: string;
}

export type PrepPartyCard = PrepPartyCardViewModel;

export interface PrepPartyTabCallbacks {
  onCardClick: (charId: string, unlocked: boolean) => void;
}

export type UIScreenId =
  | 'boot'
  | 'title'
  | 'world_map'
  | 'preparation'
  | 'battle'
  | 'workshop'
  | 'sandbox';

export class UIManager {
  public timeScale: TimeScale = playerSettings.getBattleSpeed();
  private skillSlots: Map<string, HTMLElement> = new Map();
  private tooltipEl: HTMLElement | null = null;

  public currentCharId: string | null = null;
  public currentEntityId: string | null = null;
  public passiveSlotKey: string | null = null;
  public basicAttackObsSlotKey: string | null = null;
  public onPassiveSkillActivate: ((entityId: string) => void) | null = null;
  public onActiveSkillActivate: ((entityId: string, skillIndex: number) => void) | null = null;
  public onBasicAttack: ((entityId: string) => void) | null = null;
  public onPartyMemberSelected: ((entityId: string) => void) | null = null;

  private partyMemberEls: Map<string, HTMLElement> = new Map();
  private inBattleMode: boolean = false;
  private inPlanningMode: boolean = false;
  private battleScriptFlow: HTMLElement | null = null;
  private battleScriptTitleEl: HTMLElement | null = null;
  private currentScreen: UIScreenId = 'boot';
  private currentLevelId: number | null = null;
  private speedHotkeysLessonOverlay: HTMLElement | null = null;
  private onSpeedHotkeysLessonComplete: (() => void) | null = null;

  constructor() {
    this.createTooltip();
    this.initSpeedControls();
    this.initTabs();
    this.initResizeHandle();
    this.initRightPanelResizeHandle();
    this.initPanelLayoutSync();
    this.syncHotkeyCopy();
  }

  // Sprint 42 A: слушаем resize #bottom-bar и адаптируем bottom правой панели
  // в planning-mode (раньше был статичный calc(180px + 8px) в CSS).
  private initPanelLayoutSync() {
    window.addEventListener('auto-rpg:panel-layout-changed', (event) => {
      const panel = document.getElementById('battle-script-panel');
      if (!panel || !panel.classList.contains('planning-mode')) return;
      const detail = (event as CustomEvent).detail as { bottomBarHeight?: number } | undefined;
      const barHeight = detail?.bottomBarHeight ?? document.getElementById('bottom-bar')?.offsetHeight ?? 180;
      panel.style.bottom = `${barHeight + 8}px`;
    });
  }

  private createTooltip() {
    const el = document.createElement('div');
    el.id = 'skill-tooltip';
    Object.assign(el.style, {
      position: 'fixed',
      zIndex: '1000',
      background: 'rgba(15,15,15,0.97)',
      color: '#fff',
      padding: '8px 12px',
      borderRadius: '6px',
      fontSize: '12px',
      pointerEvents: 'none',
      display: 'none',
      border: '1px solid #555',
      whiteSpace: 'nowrap',
    });
    document.body.appendChild(el);
    this.tooltipEl = el;
  }

  private showTooltip(slot: HTMLElement, name: string, desc: string) {
    if (!this.tooltipEl) return;
    this.tooltipEl.innerHTML =
      `<div style="font-weight:bold;margin-bottom:3px">${name}</div>` +
      `<div style="color:#aaa;font-size:11px">${desc}</div>`;
    this.tooltipEl.style.display = 'block';

    const rect = slot.getBoundingClientRect();
    const tw = this.tooltipEl.offsetWidth;
    const left = Math.max(8, Math.min(window.innerWidth - tw - 8, rect.left + rect.width / 2 - tw / 2));
    const top = rect.top - this.tooltipEl.offsetHeight - 8;
    this.tooltipEl.style.left = `${left}px`;
    this.tooltipEl.style.top = `${top}px`;
  }

  private hideTooltip() {
    if (this.tooltipEl) this.tooltipEl.style.display = 'none';
  }

  private initResizeHandle() {
    const handle = document.getElementById('bottom-resize-handle');
    const bar = document.getElementById('bottom-bar');
    if (!handle || !bar) return;

    const emitPanelLayoutChanged = () => {
      // Sprint 42 A: уведомляем #battle-script-panel и других слушателей о новой
      // высоте #bottom-bar, чтобы planning-mode панель адаптировала bottom.
      window.dispatchEvent(new CustomEvent('auto-rpg:panel-layout-changed', {
        detail: { bottomBarHeight: bar.offsetHeight },
      }));
    };

    handle.addEventListener('mousedown', (e) => {
      const startY = e.clientY;
      const startHeight = bar.offsetHeight;
      handle.classList.add('dragging');
      document.body.style.userSelect = 'none';

      const onMove = (ev: MouseEvent) => {
        const newHeight = Math.max(80, Math.min(500, startHeight + startY - ev.clientY));
        bar.style.height = `${newHeight}px`;
        emitPanelLayoutChanged();
      };

      const onUp = () => {
        handle.classList.remove('dragging');
        document.body.style.userSelect = '';
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        emitPanelLayoutChanged();
      };

      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
      e.preventDefault();
    });
  }

  private initRightPanelResizeHandle() {
    const handle = document.getElementById('right-panel-resize-handle');
    const panel = document.getElementById('battle-script-panel');
    if (!handle || !panel) return;

    handle.addEventListener('mousedown', (e) => {
      // resize активен только в planning-режиме (в бою ширина панели фиксирована 220px).
      if (!panel.classList.contains('planning-mode')) return;

      const startX = e.clientX;
      const startWidth = panel.offsetWidth;
      handle.classList.add('dragging');
      document.body.style.userSelect = 'none';

      const onMove = (ev: MouseEvent) => {
        // Handle на левом краю панели: тянем влево → ширина растёт.
        const delta = startX - ev.clientX;
        const newWidth = Math.max(
          PREP_RIGHT_PANEL_WIDTH_MIN,
          Math.min(PREP_RIGHT_PANEL_WIDTH_MAX, startWidth + delta),
        );
        panel.style.width = `${newWidth}px`;
      };

      const onUp = () => {
        handle.classList.remove('dragging');
        document.body.style.userSelect = '';
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        // Persist финальной ширины.
        const finalWidth = panel.offsetWidth;
        if (finalWidth >= PREP_RIGHT_PANEL_WIDTH_MIN && finalWidth <= PREP_RIGHT_PANEL_WIDTH_MAX) {
          playerSettings.setPrepRightPanelWidth(finalWidth);
        }
      };

      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
      e.preventDefault();
    });
  }

  private initSpeedControls() {
    const buttons = document.querySelectorAll('.speed-btn');
    this.syncSpeedButtons(buttons);
    buttons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const target = e.currentTarget as HTMLElement;
        if (is3D && target.dataset.speed === '0' && this.inBattleMode) {
          inputSystem.onSpeedControl?.('pause');
          return;
        }
        const speed = parseInt(target.dataset.speed || '1') as TimeScale;
        this.setTimeScale(speed);

        console.log(`⏱ Скорость изменена на: ${speed === 0 ? 'ПАУЗА' : speed + 'x'}`);
      });
    });
  }

  setTimeScale(speed: TimeScale, persist = true) {
    // Planning-mode guard (Sprint 42 B): пользовательский клик по speed-btn
    // (persist=true по умолчанию) в planning НЕ должен снимать паузу —
    // timeScale остаётся 0, game loop не тикает. Persist-им выбор в настройки
    // (он применится к следующему бою) и обновляем визуал кнопок под выбранный speed.
    // Внутренние вызовы pause (persist=false из main.ts) проходят без guard.
    if (this.inPlanningMode && persist) {
      playerSettings.setBattleSpeed(speed);
      this.syncSpeedButtons(document.querySelectorAll('.speed-btn'), speed);
      return;
    }
    this.timeScale = speed;
    if (persist) playerSettings.setBattleSpeed(speed);
    this.syncSpeedButtons(document.querySelectorAll('.speed-btn'));
    this.renderManualOverrideHint();
  }

  private syncSpeedButtons(buttons: NodeListOf<Element>, targetSpeed: TimeScale = this.timeScale) {
    buttons.forEach(button => {
      const el = button as HTMLElement;
      el.classList.toggle('active', Number(el.dataset.speed || '1') === targetSpeed);
    });
  }

  private initTabs() {
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    tabBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const tabId = (btn as HTMLElement).dataset.tab;
        if (tabId) this.switchTab(tabId);
      });
    });

    void tabContents; // used via CSS id matching
  }

  private syncHotkeyCopy() {
    this.setBattleHotkeyHint(getBattleHotkeyHintCopy());
  }

  public setBattleHotkeyHint(copy: string) {
    const hint = document.getElementById('battle-hotkey-hint');
    if (hint) hint.textContent = copy;
    document.querySelectorAll<HTMLElement>('[data-hotkey-placeholder="true"]').forEach(el => {
      if (el.id !== 'battle-hotkey-hint') el.textContent = copy;
    });
  }

  public switchTab(tabId: string) {
    document.querySelectorAll('.tab-btn').forEach(b => {
      b.classList.toggle('active', (b as HTMLElement).dataset.tab === tabId);
    });
    document.querySelectorAll('.tab-content').forEach(content => {
      content.classList.toggle('active', content.id === `tab-${tabId}`);
    });
  }

  public onScreenChange?: (screen: UIScreenId) => void;

  public setScreen(screen: UIScreenId, levelId: number | null = this.currentLevelId) {
    this.currentScreen = screen;
    this.onScreenChange?.(screen);
    this.currentLevelId = levelId;
  }

  public getCurrentScreen(): UIScreenId {
    return this.currentScreen;
  }

  public getCurrentLevelId(): number | null {
    return this.currentLevelId;
  }

  public showSpeedHotkeysLesson(onComplete: () => void): boolean {
    const target = document.querySelector<HTMLElement>('.speed-controls');
    if (!target) return false;

    this.setTimeScale(0, false);
    this.onSpeedHotkeysLessonComplete = onComplete;
    if (!this.speedHotkeysLessonOverlay) {
      const copy = getSpeedHotkeysLessonCopy();
      const controlsHtml = copy.controls.split('\n').join('<br>');
      const overlay = document.createElement('div');
      overlay.dataset.speedHotkeysLesson = 'true';
      overlay.style.cssText = [
        'position:fixed',
        'inset:0',
        'z-index:1200',
        'pointer-events:none',
      ].join(';');
      overlay.innerHTML = `
        <div data-speed-lesson-dim="true" style="position:absolute;inset:0;background:rgba(0,0,0,0.42);pointer-events:none;"></div>
        <div data-speed-lesson-pointer="true" style="position:absolute;border:2px solid #8fd3ff;border-radius:10px;box-shadow:0 0 0 4px rgba(143,211,255,0.18),0 0 24px rgba(143,211,255,0.45);pointer-events:none;"></div>
        <button data-speed-lesson-card="true" type="button" style="position:absolute;max-width:310px;text-align:left;border:1px solid #42698e;border-radius:10px;background:#101724;color:#eaf4ff;padding:14px 16px;font-family:inherit;box-shadow:0 14px 34px rgba(0,0,0,0.45);pointer-events:auto;cursor:pointer;">
          <div style="font-size:15px;font-weight:800;margin-bottom:8px;">${copy.title}</div>
          <div style="font-size:13px;line-height:1.45;color:#cfe2f7;">${controlsHtml}</div>
          <div style="font-size:12px;line-height:1.45;color:#91a9c5;margin-top:10px;">${copy.body}</div>
        </button>
      `;
      overlay.querySelector<HTMLElement>('[data-speed-lesson-card]')?.addEventListener('click', () => {
        this.completeSpeedHotkeysLesson();
      });
      document.body.appendChild(overlay);
      this.speedHotkeysLessonOverlay = overlay;
    }

    this.positionSpeedHotkeysLesson(target);
    return true;
  }

  public completeSpeedHotkeysLesson() {
    if (!this.speedHotkeysLessonOverlay) return;
    const onComplete = this.onSpeedHotkeysLessonComplete;
    this.hideSpeedHotkeysLesson();
    onComplete?.();
  }

  private hideSpeedHotkeysLesson() {
    this.speedHotkeysLessonOverlay?.remove();
    this.speedHotkeysLessonOverlay = null;
    this.onSpeedHotkeysLessonComplete = null;
  }

  private positionSpeedHotkeysLesson(target: HTMLElement) {
    if (!this.speedHotkeysLessonOverlay) return;
    const rect = target.getBoundingClientRect();
    const pointer = this.speedHotkeysLessonOverlay.querySelector<HTMLElement>('[data-speed-lesson-pointer]');
    const card = this.speedHotkeysLessonOverlay.querySelector<HTMLElement>('[data-speed-lesson-card]');
    if (!pointer || !card) return;

    const pad = 8;
    pointer.style.left = `${Math.max(4, rect.left - pad)}px`;
    pointer.style.top = `${Math.max(4, rect.top - pad)}px`;
    pointer.style.width = `${rect.width + pad * 2}px`;
    pointer.style.height = `${rect.height + pad * 2}px`;

    const cardWidth = 310;
    const left = Math.min(window.innerWidth - cardWidth - 12, Math.max(12, rect.right - cardWidth));
    card.style.left = `${left}px`;
    card.style.top = `${Math.min(window.innerHeight - 160, rect.bottom + 14)}px`;
  }

  // ── Режим боя ─────────────────────────────────────────────────────────

  public enterBattleMode(onBack: () => void, onRestart: () => void, onSkip?: (() => void) | null) {
    this.inBattleMode = true;
    this.inPlanningMode = false;
    this.battleScriptFlow = is3D ? null : document.getElementById('battle-script-flow');
    this.battleScriptTitleEl = is3D ? null : document.getElementById('battle-script-panel-title');

    const bottomBar = document.getElementById('bottom-bar');
    if (!is3D) bottomBar?.classList.add('battle-mode');

    const navBtns = document.getElementById('battle-nav-btns');
    navBtns?.classList.add('visible');

    const backBtn = document.getElementById('battle-back-btn');
    const restartBtn = document.getElementById('battle-restart-btn');
    const skipBtn = document.getElementById('battle-skip-btn') as HTMLButtonElement | null;
    if (backBtn) backBtn.onclick = onBack;
    if (restartBtn) restartBtn.onclick = onRestart;
    if (skipBtn) {
      skipBtn.onclick = onSkip ?? null;
      skipBtn.style.display = onSkip ? 'inline-flex' : 'none';
    }

    const panel = document.getElementById('battle-script-panel');
    if (!is3D) panel?.classList.add('visible');

    this.switchTab('skills');
    this.renderManualOverrideHint();
  }

  // Лёгкий setter для planning-флага (без DOM-работы enterPlanningMode/exitPlanningMode).
  // Нужен, чтобы main.ts синхронно выставлял флаг в момент `planningPreviewActive = true/false`,
  // закрывая race window до первого срабатывания updatePartyTab → enterPlanningMode.
  public setPlanningModeActive(flag: boolean) {
    this.inPlanningMode = flag;
  }

  public enterPlanningMode() {
    this.inBattleMode = false;
    this.inPlanningMode = true;
    this.battleScriptFlow = document.getElementById('battle-script-flow');
    this.battleScriptTitleEl = document.getElementById('battle-script-panel-title');

    const bottomBar = document.getElementById('bottom-bar');
    bottomBar?.classList.remove('battle-mode');

    const navBtns = document.getElementById('battle-nav-btns');
    navBtns?.classList.remove('visible');

    const backBtn = document.getElementById('battle-back-btn') as HTMLButtonElement | null;
    const restartBtn = document.getElementById('battle-restart-btn') as HTMLButtonElement | null;
    const skipBtn = document.getElementById('battle-skip-btn') as HTMLButtonElement | null;
    if (backBtn) {
      backBtn.onclick = null;
      backBtn.style.display = 'none';
    }
    if (restartBtn) {
      restartBtn.onclick = null;
      restartBtn.style.display = 'none';
    }
    if (skipBtn) {
      skipBtn.onclick = null;
      skipBtn.style.display = 'none';
    }

    // Planning-mode: панель получает класс `planning-mode` (CSS расширяет до 380px и
    // поднимает bottom над #bottom-bar). Persist-ированная ширина из playerSettings
    // переопределяет дефолт через inline style (drag-resize handle её меняет).
    const panel = document.getElementById('battle-script-panel');
    if (panel) {
      panel.classList.add('visible', 'planning-mode');
      const persistedWidth = playerSettings.getPrepRightPanelWidth();
      if (persistedWidth >= PREP_RIGHT_PANEL_WIDTH_MIN && persistedWidth <= PREP_RIGHT_PANEL_WIDTH_MAX) {
        panel.style.width = `${persistedWidth}px`;
      }
      // Sprint 42 A: синхронизируем bottom с текущей высотой #bottom-bar
      // (она могла измениться через #bottom-resize-handle до входа в planning).
      const barHeight = document.getElementById('bottom-bar')?.offsetHeight ?? 180;
      panel.style.bottom = `${barHeight + 8}px`;
    }

    // Состав отряда живёт в #tab-party — открываем её по умолчанию, чтобы игрок
    // сразу видел карточки героев и мог выбирать состав.
    this.switchTab('party');
  }

  public exitPlanningMode() {
    // Флаг inPlanningMode не сбрасываем тут — onBeforeLoad вызывает этот метод
    // при каждом loadLevel, включая planning-preview reload (startBattle:false).
    // Сброс идёт через setPlanningModeActive(false) из main.ts при выходе из planning.
    const navBtns = document.getElementById('battle-nav-btns');
    navBtns?.classList.remove('visible');

    const backBtn = document.getElementById('battle-back-btn') as HTMLButtonElement | null;
    const restartBtn = document.getElementById('battle-restart-btn') as HTMLButtonElement | null;
    const skipBtn = document.getElementById('battle-skip-btn') as HTMLButtonElement | null;
    if (backBtn) {
      backBtn.onclick = null;
      backBtn.style.display = '';
    }
    if (restartBtn) {
      restartBtn.onclick = null;
      restartBtn.style.display = '';
    }
    if (skipBtn) {
      skipBtn.onclick = null;
      skipBtn.style.display = 'none';
    }

    const panel = document.getElementById('battle-script-panel');
    if (panel) {
      panel.classList.remove('visible', 'planning-mode');
      // Сбрасываем inline-ширину — боевой CSS (#battle-script-panel { width: 220px })
      // снова контролирует размер. Sprint 42 A: сбрасываем и inline-bottom.
      panel.style.width = '';
      panel.style.bottom = '';
    }

    // Очищаем prep-карточки из #tab-party (battle-режим перерисует через initPartyTab).
    this.clearPartyTabForPrep();

    this.battleScriptFlow = null;
    this.battleScriptTitleEl = null;
  }

  public exitBattleMode() {
    this.inBattleMode = false;
    this.hideSpeedHotkeysLesson();
    this.clearManualOverrideHint();

    const bottomBar = document.getElementById('bottom-bar');
    bottomBar?.classList.remove('battle-mode');

    const navBtns = document.getElementById('battle-nav-btns');
    navBtns?.classList.remove('visible');

    const backBtn = document.getElementById('battle-back-btn');
    const restartBtn = document.getElementById('battle-restart-btn');
    const skipBtn = document.getElementById('battle-skip-btn') as HTMLButtonElement | null;
    if (backBtn) backBtn.onclick = null;
    if (restartBtn) restartBtn.onclick = null;
    if (skipBtn) {
      skipBtn.onclick = null;
      skipBtn.style.display = 'none';
    }

    const panel = document.getElementById('battle-script-panel');
    panel?.classList.remove('visible');

    this.battleScriptFlow = null;
    this.battleScriptTitleEl = null;
  }

  public setScriptPanelContent(script: CharacterScriptInput, charId: string) {
    if (!this.battleScriptFlow) return;
    if (this.battleScriptTitleEl) this.battleScriptTitleEl.textContent = text('shell.scriptPanel.title');
    renderFlowDiagram(script, this.battleScriptFlow, charId);
  }

  public setBattleScriptLockedState(reason: string, title = text('shell.automationLocked.title')) {
    if (!this.battleScriptFlow) return;
    if (this.battleScriptTitleEl) this.battleScriptTitleEl.textContent = title;
    this.battleScriptFlow.innerHTML = `
      <div style="margin-top:4px;padding:12px;border:1px solid #304866;border-radius:10px;background:#182235;color:#cbd7e8;line-height:1.5;font-size:12px;">
        ${reason}
      </div>
    `;
  }

  public tickBattleScriptHighlights(entityId: string) {
    if (!this.inBattleMode || !this.battleScriptFlow) return;

    const path    = scriptEngine.getLastEvaluatedPath(entityId);
    const running = scriptEngine.isRunning();
    const debug = scriptEngine.getLastEvaluationDebug(entityId);
    const selectedPriorityId = scriptEngine.getSelectedPriorityId(entityId);
    const activeRuleId = scriptEngine.getActiveRuleId(entityId);
    const entity = ecs.getEntity(entityId);
    const targetId = entity ? ecs.getComponent<TargetComponent>(entity, 'target')?.targetId ?? null : null;
    const targetEntity = targetId ? ecs.getEntity(targetId) : null;
    const targetName = targetEntity ? ecs.getComponent<NameComponent>(targetEntity, 'name')?.name ?? null : null;

    this.battleScriptFlow.querySelectorAll<HTMLElement>('.flow-rule').forEach(ruleRow => {
      const condEl = ruleRow.querySelector<HTMLElement>('.flow-cond');
      const actEl  = ruleRow.querySelector<HTMLElement>('.flow-act');
      const yesEl  = ruleRow.querySelector<HTMLElement>('.flow-yes');
      const noteEl = ruleRow.querySelector<HTMLElement>('.flow-reject-note');
      if (condEl) { condEl.style.borderColor = '#2c3e50'; condEl.style.background = '#1a2233'; }
      if (actEl)  { actEl.style.borderColor  = '#1e3a1e'; actEl.style.background  = '#1a2a1a'; }
      if (yesEl)  yesEl.style.color = '#444';
      if (noteEl) { noteEl.style.opacity = '0'; noteEl.style.background = 'transparent'; noteEl.style.borderColor = 'transparent'; noteEl.textContent = ''; }
    });
    this.battleScriptFlow.querySelectorAll<HTMLElement>('.flow-no span').forEach(el => {
      el.style.color = '#333';
    });
    this.battleScriptFlow.querySelectorAll<HTMLElement>('.flow-priority').forEach(priorityRow => {
      priorityRow.style.borderColor = '#324562';
      priorityRow.style.background = '#1b2334';
    });

    if (selectedPriorityId) {
      const priorityRow = this.battleScriptFlow.querySelector<HTMLElement>(`.flow-priority[data-priority-id="${selectedPriorityId}"]`);
      if (priorityRow) {
        priorityRow.style.borderColor = '#27ae60';
        priorityRow.style.background = 'rgba(39,174,96,0.08)';
      }
    }

    updateFlowExecutionExplanation(this.battleScriptFlow, {
      selectedPriorityId,
      activeRuleId,
      targetName,
      running,
      matchedRuleIds: debug?.matchedRuleIds,
      rejectedCandidates: debug?.rejectedCandidates,
      arbitrationReason: debug?.arbitrationReason,
    });

    if (!running || path.length === 0) return;

    for (const step of path as EvalStep[]) {
      const ruleRow = this.battleScriptFlow.querySelector<HTMLElement>(`.flow-rule[data-rule-id="${step.ruleId}"]`);
      if (!ruleRow) continue;
      const condEl = ruleRow.querySelector<HTMLElement>('.flow-cond');
      const actEl  = ruleRow.querySelector<HTMLElement>('.flow-act');
      const yesEl  = ruleRow.querySelector<HTMLElement>('.flow-yes');

      if (step.conditionMet) {
        if (condEl) { condEl.style.borderColor = '#27ae60'; condEl.style.background = 'rgba(39,174,96,0.08)'; }
        if (yesEl)  yesEl.style.color = '#27ae60';
        const rejected = debug?.rejectedCandidates.find(candidate => candidate.ruleId === step.ruleId);
        if (step.ruleId === activeRuleId) {
          if (actEl) { actEl.style.borderColor = '#27ae60'; actEl.style.background = 'rgba(39,174,96,0.08)'; }
        } else if (rejected) {
          if (actEl) { actEl.style.borderColor = '#c6922b'; actEl.style.background = 'rgba(198,146,43,0.10)'; }
          const note = ruleRow.querySelector<HTMLElement>('.flow-reject-note');
          if (note) {
            note.style.opacity = '1';
            note.style.background = '#2a2415';
            note.style.borderColor = '#6b5524';
            note.textContent = getArbitrationReasonLabel(rejected.reason);
          }
        }
      } else {
        const noConn = this.battleScriptFlow.querySelector<HTMLElement>(`.flow-no[data-after-rule-id="${step.ruleId}"]`);
        const span = noConn?.querySelector('span');
        if (span) span.style.color = '#888';
      }
    }
  }

  // ── Скилл-бар: переключение по персонажу ────────────────────────────

  public switchToCharacter(charId: string, entityId: string) {
    this.currentCharId = charId;
    this.currentEntityId = entityId;
    this.passiveSlotKey = null;
    this.basicAttackObsSlotKey = null;
    this.clearSkillBar();
    if (!is3D || this.currentScreen !== 'battle') this.renderActiveHeroIndicator(charId, entityId);

    if (charId === 'archer') {
      this.initArcherSkills();
    } else {
      const model = archetype(charId);
      const actions = model !== charId ? buildHeroActionViewModel(charId).actions : undefined;
      const basicObs = PASSIVE_BASIC_ATTACK[model];
      const passive = PASSIVE_SKILLS[model];
      if (basicObs) {
        this.initBasicAttackSlot(actions ? { ...basicObs, desc: actions[0].description } : basicObs);
        this.basicAttackObsSlotKey = basicObs.id;
      }
      if (passive) {
        this.initEntitySkillSlot(actions?.[1] ? { ...passive, desc: actions[1].description } : passive);
        this.passiveSlotKey = passive.id;
      }
      const extraSkills = getCharacterSkillDefs(charId).filter(skill =>
        !PASSIVE_SKILL_IDS.has(skill.id),
      );
      extraSkills.forEach((skill, index) => {
        this.initActiveSlot({
          id: skill.id,
          key: SKILL_SLOT_KEYS[index + 1],
          icon: skill.icon,
          name: skill.name,
          desc: skill.description ?? skill.name,
        }, index);
      });
    }
    this.renderManualOverrideHint();

    // Подсветить в панели отряда
    this.partyMemberEls.forEach((el, id) => {
      el.style.borderColor = id === entityId ? '#3498db' : '#444';
      el.dataset.activeHero = id === entityId ? 'true' : 'false';
    });
  }

  private clearSkillBar() {
    const skillBar = document.getElementById('skill-bar');
    if (!skillBar) return;
    this.hideTooltip();
    skillBar.innerHTML = '';
    this.skillSlots.clear();
  }

  private clearManualOverrideHint() {
    document.querySelector<HTMLElement>('[data-manual-override-hint="true"]')?.remove();
  }

  private renderManualOverrideHint() {
    this.clearManualOverrideHint();
    if (is3D || !this.inBattleMode || this.inPlanningMode || this.timeScale !== 0 || !scriptEngine.isRunning()) return;
    const skillBar = document.getElementById('skill-bar');
    if (!skillBar) return;

    const hint = document.createElement('div');
    hint.dataset.manualOverrideHint = 'true';
    hint.style.cssText = [
      'display:flex',
      'flex-direction:column',
      'justify-content:center',
      'min-width:220px',
      'max-width:300px',
      'padding:8px 10px',
      'border:1px solid #42698e',
      'border-radius:8px',
      'background:#101724',
      'color:#dcecff',
      'font-size:12px',
      'line-height:1.35',
    ].join(';');
    hint.innerHTML = `
      <strong style="font-size:12px;color:#8fd3ff;">${text('shell.manualOverride.title')}</strong>
      <span>${text('shell.manualOverride.body')}</span>
    `;
    skillBar.appendChild(hint);
  }

  private renderActiveHeroIndicator(charId: string, entityId: string) {
    const skillBar = document.getElementById('skill-bar');
    if (!skillBar) return;
    const name =
      this.partyMemberEls.get(entityId)?.querySelector('[data-party-member-name]')?.textContent ??
      this.partyMemberEls.get(charId)?.querySelector('[data-party-member-name]')?.textContent ??
      getCharacterDisplayName(charId);
    const index = [...this.partyMemberEls.keys()].findIndex(id => id === entityId);
    const keyLabel = getHeroSelectHotkeyLabel(index) ?? text('shell.activeHero.click');
    const indicator = document.createElement('div');
    indicator.className = 'active-hero-indicator';
    indicator.dataset.activeHeroIndicator = charId;
    const label = document.createElement('div');
    label.className = 'active-hero-label';
    label.textContent = text('shell.activeHero.label');
    const nameEl = document.createElement('div');
    nameEl.className = 'active-hero-name';
    nameEl.textContent = name;
    const keyEl = document.createElement('div');
    keyEl.className = 'active-hero-key';
    keyEl.textContent = keyLabel;
    indicator.append(label, nameEl, keyEl);
    skillBar.appendChild(indicator);
  }

  private initArcherSkills() {
    const skillBar = document.getElementById('skill-bar');
    if (!skillBar) return;

    this.initBasicAttackSlot(BASIC_ATTACK_SKILL);

    getCharacterSkillDefs('archer').forEach((skill, index) => {
      this.initActiveSlot({
        id: skill.id,
        key: SKILL_SLOT_KEYS[index],
        icon: skill.icon,
        name: skill.name,
        desc: skill.description ?? skill.name,
      }, index);
    });
  }

  private createSkillSlot(skill: SkillDef) {
    const skillBar = document.getElementById('skill-bar');
    if (!skillBar) return null;

    const slot = document.createElement(is3D ? 'button' : 'div');
    slot.className = 'skill-slot';
    slot.setAttribute('aria-label', skill.name);
    slot.dataset.skillName = skill.name;
    slot.id = `slot-${skill.id}`;
    slot.dataset.skillSlot = skill.id;
    if (skill.key) slot.dataset.skillHotkey = skill.key;
    slot.innerHTML = `
      <span class="key-hint">${skill.key ?? ''}</span>
      <span>${skill.icon}</span>
      <div class="cooldown-overlay" style="height: 0%; display: none;"></div>
    `;
    slot.addEventListener('mouseenter', () => this.showTooltip(slot, skill.name, skill.desc));
    slot.addEventListener('mouseleave', () => this.hideTooltip());
    skillBar.appendChild(slot);
    this.skillSlots.set(skill.id, slot);
    return slot;
  }

  private initBasicAttackSlot(skill: SkillDef) {
    const slot = this.createSkillSlot(skill);
    if (!slot) return;
    slot.addEventListener('click', () => {
      if (this.currentEntityId) this.onBasicAttack?.(this.currentEntityId);
    });
  }

  private initEntitySkillSlot(skill: SkillDef) {
    const slot = this.createSkillSlot(skill);
    if (!slot) return;
    slot.addEventListener('click', () => {
      if (this.currentEntityId) this.onPassiveSkillActivate?.(this.currentEntityId);
    });
  }

  private initActiveSlot(skill: SkillDef, skillIndex: number) {
    const slot = this.createSkillSlot(skill);
    if (!slot) return;
    slot.addEventListener('click', () => {
      if (this.currentEntityId) this.onActiveSkillActivate?.(this.currentEntityId, skillIndex);
    });
  }

  // ── Обновление кулдаунов ─────────────────────────────────────────────

  public updateSkillCooldown(skillId: string, currentCd: number, maxCd: number) {
    const slot = this.skillSlots.get(skillId);
    if (!slot) return;

    const busy = this.currentEntityId && battleSystem.actionRemaining(this.currentEntityId);
    if (busy) {
      slot.style.setProperty('--action-left', String(busy));
      slot.setAttribute('aria-disabled', 'true');
    } else if (slot.hasAttribute('aria-disabled')) {
      slot.style.removeProperty('--action-left');
      slot.removeAttribute('aria-disabled');
    }
    const overlay = slot.querySelector('.cooldown-overlay') as HTMLElement;
    if (!overlay) return;

    if (currentCd > 0 && maxCd > 0) {
      const progress = (currentCd / maxCd) * 100;
      overlay.style.height = `${progress}%`;
      overlay.textContent = currentCd.toFixed(1);
      overlay.style.display = 'flex';
    } else {
      overlay.style.height = '0%';
      overlay.textContent = '';
      overlay.style.display = 'none';
    }
  }

  public resetAllCooldowns() {
    this.skillSlots.forEach((_, skillId) => {
      this.updateSkillCooldown(skillId, 0, 1);
    });
  }

  // ── Вкладка E — Отряд ───────────────────────────────────────────────

  public initPartyTab(party: PartyMemberInfo[]) {
    const tab = document.getElementById('tab-party');
    if (!tab) return;
    tab.innerHTML = '';
    this.partyMemberEls.clear();

    for (const member of party) {
      const row = document.createElement('div');
      row.style.cssText = [
        'display:flex', 'align-items:center', 'gap:10px', 'padding:7px 10px',
        'background:#2a2a2a', 'border-radius:6px', 'cursor:pointer',
        'border:2px solid #444', 'transition:border-color .15s',
      ].join(';');

      const nameEl = document.createElement('span');
      nameEl.dataset.partyMemberName = 'true';
      nameEl.style.cssText = 'font-weight:bold;font-size:13px;min-width:60px;color:#eee;';
      nameEl.textContent = member.name;
      row.appendChild(nameEl);
      row.dataset.partyMember = member.charId;
      row.dataset.partyEntity = member.entityId;

      const barWrap = document.createElement('div');
      barWrap.style.cssText = 'flex:1;height:12px;background:#333;border-radius:4px;overflow:hidden;';
      const barFill = document.createElement('div');
      barFill.className = 'hp-bar-fill';
      barFill.style.cssText = 'height:100%;width:100%;background:#2ecc71;border-radius:4px;transition:width .15s,background .15s;';
      barWrap.appendChild(barFill);
      row.appendChild(barWrap);

      const hpText = document.createElement('span');
      hpText.className = 'hp-text';
      hpText.style.cssText = 'font-size:11px;color:#aaa;min-width:64px;text-align:right;';
      row.appendChild(hpText);

      row.addEventListener('click', () => this.onPartyMemberSelected?.(member.entityId));
      tab.appendChild(row);
      this.partyMemberEls.set(member.entityId, row);
    }
  }

  // ── Вкладка E — Отряд в planning-режиме аренa-prep ───────────────────
  // Отдельный метод от initPartyTab, чтобы не смешивать battle-контракт
  // (HP-бары, скиллы, выбор по entityId) с prep-контрактом (статы + toggle
  // выбора состава по charId + locked-state). Карточки используют тот же
  // data-prep-char="<charId>" attribute (Sprint 40 invariant), что и прежний
  // composition-grid в arenaPrepScreen.rightPanel.

  public fillPartyTabForPrep(
    cards: PrepPartyCard[],
    callbacks: PrepPartyTabCallbacks,
  ) {
    const tab = document.getElementById('tab-party');
    if (!tab) return;
    tab.innerHTML = '';
    this.partyMemberEls.clear();

    const grid = document.createElement('div');
    grid.dataset.prepComposition = 'true';
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px;width:100%;align-items:stretch;';

    for (const card of cards) {
      const node = document.createElement('button');
      node.dataset.prepChar = card.charId;
      node.dataset.focused = card.focused ? 'true' : 'false';
      node.dataset.selected = card.selected ? 'true' : 'false';
      node.style.cssText = [
        'text-align:left',
        'padding:10px 12px',
        'border-radius:12px',
        `border:1px solid ${card.focused ? '#7bbcff' : card.selected ? '#4f92d5' : '#283646'}`,
        `background:${card.focused ? 'rgba(29, 60, 92, 0.95)' : card.selected ? 'rgba(21, 45, 72, 0.92)' : 'rgba(18, 25, 36, 0.92)'}`,
        `opacity:${card.unlocked ? '1' : '0.55'}`,
        `cursor:${card.unlocked ? 'pointer' : 'default'}`,
        'color:#fff',
        'font-family:inherit',
      ].join(';');
      node.disabled = !card.unlocked;

      if (card.unlocked) {
        const toggleGlyph = card.selected ? '✓' : '○';
        const toggleColor = card.selected ? '#8fd3ff' : '#41566f';
        const classLabel = CLASS_LABELS[card.characterClass] ?? text('hero.unknown.name');
        const levelLabel = textf('workshop.level', { level: card.level });
        const healthStat = textf('shell.partyStat', {
          label: text('stat.health.compact'),
          value: Math.round(card.stats.maxHp),
        });
        const damageStat = textf('shell.partyStat', {
          label: text('stat.damage.compact'),
          value: Math.round(card.stats.atk * 10) / 10,
        });
        const defenseStat = textf('shell.partyStat', {
          label: text('stat.defense.compact'),
          value: Math.round(card.stats.def * 10) / 10,
        });
        node.innerHTML = `
          <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">
            <div>
              <div data-party-member-name="true" style="font-size:14px;font-weight:bold;">${card.name}</div>
              <div style="font-size:10px;color:#8ea6c4;margin-top:2px;">${classLabel} · ${levelLabel}</div>
            </div>
            <div style="font-size:18px;color:${toggleColor};" data-prep-toggle="${card.charId}">${toggleGlyph}</div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;margin-top:8px;">
            <div style="padding:5px 6px;border-radius:7px;background:#101724;border:1px solid #253648;font-size:10px;">${healthStat}</div>
            <div style="padding:5px 6px;border-radius:7px;background:#101724;border:1px solid #253648;font-size:10px;">${damageStat}</div>
            <div style="padding:5px 6px;border-radius:7px;background:#101724;border:1px solid #253648;font-size:10px;">${defenseStat}</div>
          </div>
          <div style="font-size:10px;color:#d3dfef;line-height:1.4;margin-top:8px;">${card.passiveName}</div>
        `;
        node.addEventListener('click', () => callbacks.onCardClick(card.charId, true));
      } else {
        node.innerHTML = `
          <div data-party-member-name="true" style="font-size:14px;font-weight:bold;color:#7a8899;">🔒 ${card.name}</div>
          <div style="font-size:10px;color:#5f6e80;line-height:1.45;margin-top:8px;">${card.lockedText ?? ''}</div>
        `;
      }

      grid.appendChild(node);
      this.partyMemberEls.set(card.charId, node);
    }

    tab.appendChild(grid);
  }

  public clearPartyTabForPrep() {
    const tab = document.getElementById('tab-party');
    if (!tab) return;
    tab.innerHTML = '';
    this.partyMemberEls.clear();
  }

  public updatePartyMemberHP(entityId: string, current: number, max: number) {
    const row = this.partyMemberEls.get(entityId);
    if (!row) return;
    const fill = row.querySelector<HTMLElement>('.hp-bar-fill');
    const text = row.querySelector<HTMLElement>('.hp-text');
    const pct = max > 0 ? (current / max) * 100 : 0;
    const clampedPct = Math.max(0, Math.min(100, pct));
    if (fill) {
      fill.style.width = `${clampedPct}%`;
      fill.style.background = pct > 50 ? '#2ecc71' : pct > 25 ? '#f39c12' : '#e74c3c';
    }
    if (text) text.textContent = `${Math.max(0, Math.round(current))}/${max}`;
  }
}

export const uiManager = new UIManager();
