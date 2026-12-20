import { getCanvasPoint } from '../core/inputSystem';
import { ecs } from '../core/ecs';
import { CharIdComponent, FactionComponent, NameComponent, TransformComponent } from '../core/components';
import { roster } from '../core/roster';
import type { EnemyViewModel } from '../core/enemyViewModel';
import type { LevelObjective } from '../core/combatStats';
import {
  getRuleConditions,
  isPriorityScript,
  normalizeCharacterScript,
  scriptEngine,
} from '../core/scriptEngine';
import type {
  CharacterScript,
  CharacterScriptInput,
} from '../core/scriptEngine';
import { createThreatCard } from './prepSharedControls';
import { uiManager } from './uiManager';
import { isSkillReadyUseSkillRule } from '../core/scriptRuleAnalyzer';
import {
  buildPrepViewModel,
  createPrepSession,
  hasPrepSelectionChanged,
  reducePrepSession,
  type PrepCharacterSnapshot,
  type PrepPartyCardViewModel,
  type PrepSessionState,
} from '../core/prepViewModel';
import { text, textf, type TextId } from '../content/texts';
import { createTutorialSpotlight, type TutorialSpotlight } from './tutorialSpotlight';

export const ARENA_PREP_FOCUS_CHARACTER_EVENT = 'auto-rpg:arena-prep-focus-character';

interface ArenaPrepResult {
  selectedCharIds: string[];
  autoMode: boolean;
  cancelled?: boolean;
}

interface ArenaPrepWorkshopOptions {
  initialSection?: 'characters' | 'skills' | 'equipment' | 'recruits';
  initialCharId?: string;
}

export interface PlanPanelParams {
  levelId: number;
  missionName?: string;
  charId: string;
  locked: boolean;
  autoMode: boolean;
  actions: HTMLElement;
  party: PrepPartyCardViewModel[];
  soloCharId?: 'archer' | 'paladin';
  focus: (charId: string) => void;
  toggle: (charId: string) => void;
  inspectedName?: string;
  inspect: (name: string) => void;
  firstTarget: () => string | undefined;
  setMode: (autoMode: boolean) => void;
  read: () => CharacterScriptInput;
  apply: (script: CharacterScript) => void;
  edit: () => void;
}

export interface QuickLessonParams {
  kind: 'skill' | 'priority' | 'heal';
  selectedCharIds: string[];
  objectives: LevelObjective[];
  read: (charId: string) => CharacterScript;
  apply: (charId: string, script: CharacterScript) => void;
}

interface ArenaPrepScreenOptions {
  allowedCharIds?: string[];
  soloCharId?: 'archer' | 'paladin';
  planPanel?: (params: PlanPanelParams) => HTMLElement;
  quickLesson?: (params: QuickLessonParams) => HTMLElement;
  levelId: number;
  missionName?: string;
  missionEnemies?: string;
  enemyCards?: EnemyViewModel[];
  objectives?: LevelObjective[];
  automationUnlocked?: boolean;
  defaultAutoMode?: boolean;
  automationLockReason?: string;
  initialSelectedCharIds?: string[];
  getEnemyCardForEntity?: (entityId: string) => EnemyViewModel | null;
  onSelectionChanged?: (selectedCharIds: string[]) => void;
  onFocusCharacter?: (charId: string) => void;
  getScriptForChar?: (charId: string) => CharacterScriptInput;
  updateScriptForChar?: (charId: string, script: CharacterScript) => void;
  openWorkshop?: (options?: ArenaPrepWorkshopOptions) => Promise<void>;
}

const BTN = (extra = '') =>
  `border:none;cursor:pointer;border-radius:10px;font-weight:bold;font-size:12px;padding:9px 12px;${extra}`;

function findEnemyEntityAtEvent(event: MouseEvent, canvas: HTMLCanvasElement): string | null {
  const { x, y } = getCanvasPoint(event, canvas);
  const enemy = ecs.getEntities().find((entity) => {
    const faction = ecs.getComponent<FactionComponent>(entity, 'faction');
    if (faction?.side !== 'enemy') return false;
    const transform = ecs.getComponent<TransformComponent>(entity, 'transform');
    if (!transform) return false;
    return (
      x >= transform.x &&
      x <= transform.x + transform.width &&
      y >= transform.y &&
      y <= transform.y + transform.height
    );
  });
  return enemy?.id ?? null;
}

function scriptHasSkillAutomationRule(script: CharacterScript): boolean {
  return script.rules.some(isSkillReadyUseSkillRule);
}

function scriptHasSupportPriority(script: CharacterScript): boolean {
  return isPriorityScript(script) && script.targetPriorities.some((priority, index) =>
    index === 0 &&
    priority.enabled &&
    priority.selector.type === 'enemy_class' &&
    priority.selector.value === 'support',
  );
}

function scriptHasReactiveHealRule(script: CharacterScript, checkAllConditions: boolean): boolean {
  return script.rules.some(rule =>
    rule.enabled &&
    (checkAllConditions ? getRuleConditions(rule) : [rule.condition]).some(condition =>
      condition.subject === 'ally' && condition.predicate === 'hp_below',
    ) &&
    rule.action.type === 'use_skill' &&
    rule.action.param?.type === 'skill_id' &&
    rule.action.param.value === 'ally_heal',
  );
}

export function showArenaPrepScreen(options: ArenaPrepScreenOptions): Promise<ArenaPrepResult> {
  return new Promise<ArenaPrepResult>((resolve) => {
    const {
      enemyCards = [],
      objectives = [],
      automationUnlocked = true,
      defaultAutoMode = true,
      initialSelectedCharIds,
      getEnemyCardForEntity,
      onSelectionChanged,
      onFocusCharacter,
      getScriptForChar,
      quickLesson,
      updateScriptForChar,
      openWorkshop,
    } = options;

    const syncUnlocked = () => roster.getUnlocked();
    const buildCharacterSnapshots = (): PrepCharacterSnapshot[] => {
      const unlockedStates = syncUnlocked();
      return roster.getDefs().filter(def => !options.allowedCharIds || options.allowedCharIds.includes(def.id)).map((def) => {
        const state = roster.getState(def.id);
        const isUnlocked = unlockedStates.some(char => char.id === def.id);
        const effectiveStats = isUnlocked ? roster.getEffectiveStats(def.id) : null;
        const lockedText = def.recruitCost
          ? textf('prep.locked.recruitWorkshop', { cost: def.recruitCost })
          : textf('prep.locked.level', { level: def.unlockAfterLevel });

        return {
          charId: def.id,
          name: def.name,
          characterClass: def.characterClass,
          level: state?.level ?? 1,
          stats: effectiveStats
            ? { maxHp: effectiveStats.maxHp, atk: effectiveStats.atk, def: effectiveStats.def }
            : { maxHp: def.baseHp, atk: def.baseAtk, def: def.baseDef },
          passiveName: def.passiveName,
          unlocked: isUnlocked,
          lockedText: isUnlocked ? undefined : lockedText,
        };
      });
    };
    const active = options.planPanel && uiManager.currentEntityId && ecs.getEntity(uiManager.currentEntityId);
    let prepState: PrepSessionState = createPrepSession({
      levelId: options.levelId,
      characters: buildCharacterSnapshots(),
      initialSelectedCharIds,
      soloCharId: options.soloCharId,
      focusedCharId: active ? ecs.getComponent<CharIdComponent>(active, 'charId')?.charId : null,
      automationUnlocked,
      defaultAutoMode,
      automationLockReason: options.automationLockReason ?? '',
    });
    let lastNotifiedPrepState = prepState;
    let pinnedEnemyId: string | null = null;
    let inspectedName: string | undefined;
    let skillLessonOverlay: TutorialSpotlight | null = null;
    let skillLessonTimer: number | null = null;
    type GuidedLessonKind = QuickLessonParams['kind'];
    let quickLessonBlock: HTMLElement | null = null;
    type GuidedLessonStep = 'tab' | 'add-rule' | 'rule' | 'priority' | 'heal-rule';
    let skillLessonRenderedStep: GuidedLessonStep | null = null;
    let skillLessonRenderedKind: GuidedLessonKind | null = null;
    let completionHint: HTMLElement | null = null;

    const overlay = document.createElement('div');
    overlay.dataset.arenaPlanning = 'true';
    overlay.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:450',
      'pointer-events:none',
      'font-family:system-ui,-apple-system,sans-serif',
      'color:#fff',
    ].join(';');

    const inspectCard = document.createElement('div');
    inspectCard.dataset.enemySceneCard = 'true';
    inspectCard.style.cssText = [
      'position:absolute',
      'left:16px',
      'top:66px',
      'width:min(320px, calc(100vw - 32px))',
      'pointer-events:none',
      'border-radius:16px',
      'padding:14px 16px',
      'background:rgba(10,14,20,0.9)',
      'border:1px solid rgba(126, 172, 222, 0.45)',
      'box-shadow:0 14px 40px rgba(0,0,0,0.38)',
      'backdrop-filter:blur(10px)',
      'display:none',
    ].join(';');
    overlay.appendChild(inspectCard);

    const getRightFlow = (): HTMLElement | null =>
      document.getElementById('battle-script-flow');

    const cleanupSceneListeners: Array<() => void> = [];

    const cleanup = () => {
      if (options.planPanel) restoreBottomBar();
      cleanupSceneListeners.forEach(dispose => dispose());
      if (skillLessonTimer !== null) {
        window.clearInterval(skillLessonTimer);
        skillLessonTimer = null;
      }
      skillLessonOverlay?.dispose();
      quickLessonBlock?.remove();
      completionHint?.remove();
      const flow = document.getElementById('battle-script-flow');
      if (flow) delete flow.dataset.prepThreats;
      if (options.planPanel) document.querySelector('[data-prep-composition]')?.remove();
      overlay.remove();
    };

    const finish = (result: ArenaPrepResult) => {
      cleanup();
      resolve(result);
    };

    const updateInspectedEnemy = (entityId: string | null) => {
      const enemyCard = entityId && getEnemyCardForEntity ? getEnemyCardForEntity(entityId) : null;
      const enemyName = entityId
        ? ecs.getComponent<NameComponent>(ecs.getEntity(entityId)!, 'name')?.name ?? null
        : null;
      if (!enemyCard) {
        inspectCard.style.display = 'none';
        inspectCard.innerHTML = '';
        return;
      }

      inspectCard.style.display = 'block';
      inspectCard.innerHTML = '';
      inspectCard.appendChild(createThreatCard(enemyCard, 'scene', { displayName: enemyName ?? enemyCard.name }));
    };

    const notifySelectionChanged = ({ force = false }: { force?: boolean } = {}) => {
      if (!force && !hasPrepSelectionChanged(lastNotifiedPrepState, prepState)) return;
      lastNotifiedPrepState = prepState;
      // Состав меняется → levelManager.loadLevel пере-загрузит ECS; старый entityId больше не валиден.
      pinnedEnemyId = null;
      if (options.planPanel) updateInspectedEnemy(null);
      onSelectionChanged?.([...prepState.selectedCharIds]);
    };

    const getSelectedScripts = () =>
      prepState.selectedCharIds.map(charId => normalizeCharacterScript(getScriptForChar?.(charId) ?? []));

    const getLessonKind = (): GuidedLessonKind | null => {
      if (!automationUnlocked || options.soloCharId) return null;
      if (options.levelId === 2 && !roster.hasSeenTargetPriorityLesson()) return 'priority';
      if (options.levelId === 3 && !roster.hasSeenReactiveHealLesson()) return 'heal';
      if (!roster.hasSeenSkillAutomationLesson()) return 'skill';
      return null;
    };

    const hasCompletedLesson = (kind: GuidedLessonKind) => {
      const scripts = getSelectedScripts();
      if (kind === 'priority') return scripts.some(scriptHasSupportPriority);
      if (kind === 'heal') return scripts.some(script => scriptHasReactiveHealRule(script, !!quickLesson));
      if (quickLesson) return scripts.some(script => script.rules.some(rule => rule.enabled && isSkillReadyUseSkillRule(rule)));
      return scripts.some(scriptHasSkillAutomationRule);
    };

    const markLessonSeen = (kind: GuidedLessonKind) => {
      if (kind === 'priority') roster.markTargetPriorityLessonSeen();
      else if (kind === 'heal') roster.markReactiveHealLessonSeen();
      else roster.markSkillAutomationLessonSeen();
    };

    const syncQuickLesson = () => {
      if (!quickLesson || !getScriptForChar || !updateScriptForChar || !automationUnlocked) return;
      const kind = getLessonKind();
      if (kind && kind !== 'skill' && hasCompletedLesson(kind)) markLessonSeen(kind);
      if (!roster.hasSeenSkillAutomationLesson() && hasCompletedLesson('skill')) markLessonSeen('skill');
      const pending = getLessonKind();
      if (!pending) {
        quickLessonBlock?.remove();
        quickLessonBlock = null;
        return;
      }
      const block = quickLesson({
        kind: pending,
        selectedCharIds: prepState.selectedCharIds,
        objectives,
        read: charId => {
          const value = getScriptForChar(charId);
          return Array.isArray(value) ? normalizeCharacterScript(value) : value;
        },
        apply: (charId, script) => {
          updateScriptForChar(charId, script);
          uiManager.switchTab('script');
          syncQuickLesson();
        },
      });
      if (quickLessonBlock?.isConnected && quickLessonBlock.isEqualNode(block)) return;
      quickLessonBlock?.remove();
      quickLessonBlock = block;
      getRightFlow()?.querySelector('[data-prep-actions-panel]')?.after(block);
    };

    const showCompletionHint = () => {
      if (completionHint) return;
      completionHint = document.createElement('div');
      completionHint.dataset.skillAutomationCompleteHint = 'true';
      completionHint.style.cssText = [
        'position:fixed',
        'left:50%',
        'bottom:calc(var(--bottom-bar-height, 180px) + 18px)',
        'transform:translateX(-50%)',
        'z-index:720',
        'max-width:min(420px, calc(100vw - 28px))',
        'padding:12px 14px',
        'border-radius:12px',
        'background:#10243a',
        'border:1px solid #2f8cff',
        'box-shadow:0 18px 48px rgba(0,0,0,0.45)',
        'color:#d7eaff',
        'font-size:13px',
        'line-height:1.45',
        'pointer-events:auto',
      ].join(';');
      completionHint.innerHTML = `
        <div data-text-id="prep.lesson.complete.title" style="font-size:10px;font-weight:bold;letter-spacing:.08em;color:#8fd3ff;margin-bottom:4px;">${text('prep.lesson.complete.title')}</div>
        <div data-text-id="prep.lesson.complete.body">${text('prep.lesson.complete.body')}</div>
        <button data-skill-lesson-close data-text-id="prep.lesson.close" style="${BTN('margin-top:9px;background:#2f8cff;color:#fff;padding:7px 10px;font-size:11px;')}">${text('prep.lesson.close')}</button>
      `;
      completionHint.querySelector('[data-skill-lesson-close]')?.addEventListener('click', () => completionHint?.remove());
      document.body.appendChild(completionHint);
    };

    const getLessonTarget = (step: GuidedLessonStep): HTMLElement | null => {
      if (step === 'tab') return document.querySelector<HTMLElement>('.tab-btn[data-tab="script"]');
      if (step === 'add-rule') return document.getElementById('add-rule-btn');
      if (step === 'priority') return document.querySelector<HTMLElement>('#priority-summary .script-priority-row');
      if (step === 'heal-rule') return document.querySelector<HTMLElement>('#tab-script .rule-row');
      return document.querySelector<HTMLElement>('#tab-script .rule-row');
    };

    const LESSON_BOTTOM_BAR_HEIGHT = '260px';
    let lessonBottomBarExpanded = false;
    const expandBottomBarForLesson = () => {
      if (lessonBottomBarExpanded) return;
      const bar = document.getElementById('bottom-bar');
      if (!bar) return;
      bar.dataset.lessonPrevHeight = bar.style.height || '';
      bar.style.height = LESSON_BOTTOM_BAR_HEIGHT;
      window.dispatchEvent(new CustomEvent('auto-rpg:panel-layout-changed'));
      lessonBottomBarExpanded = true;
    };
    const restoreBottomBar = () => {
      if (!lessonBottomBarExpanded) return;
      const bar = document.getElementById('bottom-bar');
      if (bar) {
        bar.style.height = bar.dataset.lessonPrevHeight || '';
        delete bar.dataset.lessonPrevHeight;
      }
      window.dispatchEvent(new CustomEvent('auto-rpg:panel-layout-changed'));
      lessonBottomBarExpanded = false;
    };

    const syncSkillAutomationLesson = () => {
      if (!overlay.isConnected) return;
      const kind = getLessonKind();
      if (!kind) {
        skillLessonOverlay?.dispose();
        skillLessonOverlay = null;
        skillLessonRenderedStep = null;
        skillLessonRenderedKind = null;
        restoreBottomBar();
        return;
      }

      if (hasCompletedLesson(kind)) {
        markLessonSeen(kind);
        skillLessonOverlay?.dispose();
        skillLessonOverlay = null;
        skillLessonRenderedStep = null;
        skillLessonRenderedKind = null;
        restoreBottomBar();
        showCompletionHint();
        return;
      }

      const scriptTabActive = document.getElementById('tab-script')?.classList.contains('active') ?? false;
      const hasRule = document.querySelectorAll('#tab-script .rule-row').length > 0;
      let step: GuidedLessonStep;
      if (!scriptTabActive) step = 'tab';
      else if (kind === 'priority') step = 'priority';
      else if (kind === 'heal') step = hasRule ? 'heal-rule' : 'add-rule';
      else step = hasRule ? 'rule' : 'add-rule';
      const target = getLessonTarget(step);

      if (!skillLessonOverlay) {
        skillLessonOverlay = createTutorialSpotlight({
          target,
          overlayDataset: 'skillAutomationLesson',
          dimDataset: 'lessonDim',
          pointerDataset: 'lessonPointer',
          cardDataset: 'lessonCard',
          zIndex: 700,
          padding: 8,
          cardWidth: 340,
        });
        document.body.appendChild(skillLessonOverlay.overlay);
        expandBottomBarForLesson();
      } else {
        skillLessonOverlay.update(target);
      }

      const card = skillLessonOverlay.card;
      card.dataset.skillAutomationStep = step;
      card.dataset.skillAutomationKind = kind;

      if (skillLessonRenderedStep === step && skillLessonRenderedKind === kind) return;
      skillLessonRenderedStep = step;
      skillLessonRenderedKind = kind;

      if (step === 'tab') {
        const bodyId: TextId = kind === 'priority'
          ? 'prep.lesson.priority.body'
          : kind === 'heal'
            ? 'prep.lesson.heal.body'
            : 'prep.lesson.automation.body';
        const titleId: TextId = kind === 'priority'
          ? 'prep.lesson.priority.title'
          : kind === 'heal'
            ? 'prep.lesson.heal.title'
            : 'prep.lesson.automation.title';
        card.innerHTML = `
          <div data-text-id="${titleId}" style="font-size:10px;font-weight:bold;letter-spacing:.08em;color:#8fd3ff;margin-bottom:4px;">${text(titleId)}</div>
          <div data-text-id="${bodyId}">${text(bodyId)}</div>
          <button data-open-script-tab data-text-id="prep.lesson.openScript" style="${BTN('margin-top:10px;background:#2f8cff;color:#fff;padding:8px 11px;font-size:12px;')}">${text('prep.lesson.openScript')}</button>
        `;
        card.querySelector('[data-open-script-tab]')?.addEventListener('click', () => {
          uiManager.switchTab('script');
          window.setTimeout(syncSkillAutomationLesson, 40);
        });
      } else if (step === 'add-rule') {
        const titleId: TextId = kind === 'heal' ? 'prep.lesson.heal.title' : 'prep.lesson.step1.title';
        const bodyId: TextId = kind === 'heal' ? 'prep.lesson.heal.body' : 'prep.lesson.step1.body';
        card.innerHTML = `
          <div data-text-id="${titleId}" style="font-size:10px;font-weight:bold;letter-spacing:.08em;color:#8fd3ff;margin-bottom:4px;">${text(titleId)}</div>
          <div data-text-id="${bodyId}">${text(bodyId)}</div>
          <button data-add-skill-rule data-text-id="prep.lesson.addRule" style="${BTN('margin-top:10px;background:#2f8cff;color:#fff;padding:8px 11px;font-size:12px;')}">${text('prep.lesson.addRule')}</button>
        `;
        card.querySelector('[data-add-skill-rule]')?.addEventListener('click', () => {
          document.getElementById('add-rule-btn')?.click();
          window.setTimeout(syncSkillAutomationLesson, 80);
        });
      } else if (step === 'priority') {
        card.innerHTML = `
          <div data-text-id="prep.lesson.priority.title" style="font-size:10px;font-weight:bold;letter-spacing:.08em;color:#8fd3ff;margin-bottom:4px;">${text('prep.lesson.priority.title')}</div>
          <div data-text-id="prep.lesson.priority.body">${text('prep.lesson.priority.body')}</div>
        `;
      } else if (step === 'heal-rule') {
        card.innerHTML = `
          <div data-text-id="prep.lesson.heal.title" style="font-size:10px;font-weight:bold;letter-spacing:.08em;color:#8fd3ff;margin-bottom:4px;">${text('prep.lesson.heal.title')}</div>
          <div data-text-id="prep.lesson.heal.body">${text('prep.lesson.heal.body')}</div>
        `;
      } else {
        card.innerHTML = `
          <div data-text-id="prep.lesson.step2.title" style="font-size:10px;font-weight:bold;letter-spacing:.08em;color:#8fd3ff;margin-bottom:4px;">${text('prep.lesson.step2.title')}</div>
          <div data-text-id="prep.lesson.step2.body">${text('prep.lesson.step2.body')}</div>
        `;
      }
    };

    const handlePartyCardClick = (charId: string, unlocked: boolean) => {
      if (!unlocked || options.soloCharId) return;
      prepState = reducePrepSession(prepState, { type: 'togglePartyMember', charId }, buildCharacterSnapshots());
      if (prepState.focusedCharId) onFocusCharacter?.(prepState.focusedCharId);
      render();
      notifySelectionChanged();
    };

    const render = () => {
      const characters = buildCharacterSnapshots();
      prepState = reducePrepSession(prepState, { type: 'refreshCharacters' }, characters);
      const viewModel = buildPrepViewModel(prepState, characters, { enemyCards, objectives });

      const flow = getRightFlow();
      // Sprint 52.5 (F-11): сохраняем scrollTop перед пересозданием DOM, иначе
      // innerHTML='' сбрасывает скролл правой панели при каждом render().
      const savedScroll = flow ? flow.scrollTop : 0;
      if (flow) {
        flow.innerHTML = '';
        // Sprint 42 D: sentinel data-prep-threats="true" живёт на самом #battle-script-flow
        // (не descendant). Раньше был на threats-<section> внутри flow; блок убран —
        // canvas-hover остаётся единственным источником карточек врагов. Атрибут служит
        // sync-сигналом для helpers.openPreparation / main.ts / titleScreen.
        flow.dataset.prepThreats = 'true';
        flow.style.gap = '8px';
      }

      if (!flow) return;

      const actions = document.createElement('section');
      actions.dataset.prepActionsPanel = 'true';
      // Sprint 52.4 (F-55): sticky positioning, чтобы «В бой» всегда была видна
      // при скролле #battle-script-flow. z-index выше контента, фон непрозрачный,
      // чтобы контент не просвечивал при прокрутке под кнопками.
      actions.style.cssText = 'padding:12px 14px;border-radius:14px;background:rgba(9,12,18,0.96);border:1px solid rgba(91,141,184,0.42);position:sticky;top:0;z-index:10;';

      const topRow = document.createElement('div');
      topRow.style.cssText = 'display:flex;gap:8px;align-items:stretch;';

      const backBtn = document.createElement('button');
      backBtn.textContent = text('prep.action.back');
      backBtn.dataset.textId = 'prep.action.back';
      backBtn.dataset.prepBack = 'true';
      backBtn.style.cssText = BTN('background:#1d2531;color:#bdd0e8;border:1px solid #324a66;min-width:92px;');
      backBtn.addEventListener('click', () => finish({ selectedCharIds: [...prepState.selectedCharIds], autoMode: prepState.autoMode, cancelled: true }));
      topRow.appendChild(backBtn);

      if (openWorkshop) {
        const workshopBtn = document.createElement('button');
        workshopBtn.textContent = text('prep.action.workshop');
        workshopBtn.dataset.textId = 'prep.action.workshop';
        workshopBtn.dataset.prepWorkshop = 'true';
        workshopBtn.style.cssText = BTN('background:#243448;color:#d7eaff;border:1px solid #42607e;min-width:112px;');
        workshopBtn.addEventListener('click', async () => {
          const previousState = prepState;
          await openWorkshop({
            initialSection: 'characters',
            initialCharId: prepState.focusedCharId ?? undefined,
          });
          prepState = reducePrepSession(prepState, { type: 'refreshCharacters' }, buildCharacterSnapshots());
          render();
          notifySelectionChanged({ force: !hasPrepSelectionChanged(previousState, prepState) });
        });
        topRow.appendChild(workshopBtn);
      }

      const startBtn = document.createElement('button');
      startBtn.textContent = text('prep.action.startBattle');
      startBtn.dataset.textId = 'prep.action.startBattle';
      startBtn.dataset.startBattle = 'true';
      startBtn.style.cssText = BTN('flex:1;background:#27ae60;color:#fff;font-size:14px;padding:11px 13px;');
      startBtn.disabled = !viewModel.startEligibility.canStart;
      startBtn.addEventListener('click', () => {
        if (quickLesson) syncQuickLesson();
        else if (prepState.autoMode && prepState.automationUnlocked && !roster.hasSeenSkillAutomationLesson()) {
          const hasCompletedSkillRule = prepState.selectedCharIds
            .map(charId => normalizeCharacterScript(getScriptForChar?.(charId) ?? []))
            .some(scriptHasSkillAutomationRule);
          if (hasCompletedSkillRule) roster.markSkillAutomationLessonSeen();
        }
        finish({ selectedCharIds: [...prepState.selectedCharIds], autoMode: prepState.autoMode });
      });
      topRow.appendChild(startBtn);
      actions.appendChild(topRow);

      flow.appendChild(actions);
      syncQuickLesson();
      const hero = prepState.focusedCharId;
      if (options.planPanel && hero && getScriptForChar && options.updateScriptForChar) {
        flow.appendChild(options.planPanel({
          levelId: options.levelId,
          missionName: options.missionName,
          charId: hero,
          actions: topRow,
          party: viewModel.partyCards,
          soloCharId: options.soloCharId,
          focus: id => onFocusCharacter?.(id),
          toggle: id => handlePartyCardClick(id, true),
          inspectedName,
          inspect: name => { inspectedName = name; },
          firstTarget: () => {
            const script = getScriptForChar(hero);
            if (!uiManager.currentEntityId || !('targetPriorities' in script)) return;
            const id = scriptEngine.previewPriorityTarget(uiManager.currentEntityId, script.targetPriorities);
            const enemy = id && ecs.getEntity(id);
            if (enemy) return ecs.getComponent<NameComponent>(enemy, 'name')?.name;
          },
          autoMode: prepState.autoMode,
          locked: !automationUnlocked,
          edit: () => uiManager.switchTab('script'),
          setMode: autoMode => {
            prepState = reducePrepSession(prepState, { type: 'setMode', autoMode }, buildCharacterSnapshots());
            render();
          },
          read: () => getScriptForChar(hero),
          apply: script => options.updateScriptForChar?.(hero, script),
        }));
      } else {
        uiManager.fillPartyTabForPrep(viewModel.partyCards, { onCardClick: handlePartyCardClick });
      }

      if (!options.planPanel && viewModel.objectives.length > 0) {
        const objectivesSection = document.createElement('section');
        objectivesSection.dataset.prepObjectives = 'true';
        objectivesSection.style.cssText = 'padding:12px 14px;border-radius:14px;background:rgba(9,12,18,0.92);border:1px solid rgba(91,141,184,0.3);';
        const objectiveTitle = document.createElement('div');
        objectiveTitle.style.cssText = 'font-size:10px;letter-spacing:.08em;color:#8fd3ff;font-weight:bold;margin-bottom:8px;';
        objectiveTitle.textContent = text('prep.objectives.title');
        objectiveTitle.dataset.textId = 'prep.objectives.title';
        objectivesSection.appendChild(objectiveTitle);

        const objectiveList = document.createElement('div');
        objectiveList.style.cssText = 'display:flex;flex-direction:column;gap:5px;';
        viewModel.objectives.forEach((objective) => {
          const row = document.createElement('div');
          row.dataset.objectiveId = objective.id;
          row.style.cssText = 'padding:7px 9px;border-radius:9px;background:#121924;border:1px solid #243244;font-size:11px;color:#d7e5f5;line-height:1.45;';
          row.textContent = textf('prep.objectiveRow', { description: objective.description });
          objectiveList.appendChild(row);
        });
        objectivesSection.appendChild(objectiveList);
        flow.appendChild(objectivesSection);
      }
      // Sprint 52.5 (F-11): восстанавливаем scrollTop после пересоздания DOM,
      // чтобы смена состава/фокуса не сбрасывала позицию скролла правой панели.
      if (flow) flow.scrollTop = savedScroll;
    };

    document.body.appendChild(overlay);
    render();
    if (automationUnlocked && quickLesson) {
      const editor = document.getElementById('tab-script');
      const syncAfterEdit = () => {
        syncQuickLesson();
        getRightFlow()?.querySelector('.writ-plan')?.dispatchEvent(new Event('quick-script-changed'));
      };
      editor?.addEventListener('quick-script-changed', syncAfterEdit);
      cleanupSceneListeners.push(() => editor?.removeEventListener('quick-script-changed', syncAfterEdit));
    } else if (automationUnlocked && getLessonKind()) {
      skillLessonTimer = window.setInterval(syncSkillAutomationLesson, 250);
      const frame = window.requestAnimationFrame(syncSkillAutomationLesson);
      cleanupSceneListeners.push(() => window.cancelAnimationFrame(frame));
    }

    const handleExternalFocus = (event: Event) => {
      const charId = (event as CustomEvent<{ charId?: string }>).detail?.charId;
      if (!charId || (options.soloCharId && options.soloCharId !== charId)) return;
      const previousState = prepState;
      prepState = reducePrepSession(prepState, { type: 'focusCharacter', charId }, buildCharacterSnapshots());
      // Всегда re-render: после loadLevel (#onPartyCreated → exitPlanningMode clears
      // #tab-party) нужно заново заполнить prep-карточки и inspector. wasFocused-оптимизация
      // пропускала этот путь, оставляя #tab-party с battle HP-картами.
      render();
      if (hasPrepSelectionChanged(previousState, prepState)) notifySelectionChanged();
    };
    window.addEventListener(ARENA_PREP_FOCUS_CHARACTER_EVENT, handleExternalFocus);
    cleanupSceneListeners.push(() => window.removeEventListener(ARENA_PREP_FOCUS_CHARACTER_EVENT, handleExternalFocus));

    if (getEnemyCardForEntity) {
      const canvas = document.querySelector('#game-container canvas');
      if (canvas instanceof HTMLCanvasElement) {
        const handleMove = (event: MouseEvent) => {
          if (pinnedEnemyId) return;
          updateInspectedEnemy(findEnemyEntityAtEvent(event, canvas));
        };
        const handleLeave = () => {
          if (!pinnedEnemyId) updateInspectedEnemy(null);
        };
        const handleClick = (event: MouseEvent) => {
          const enemyId = findEnemyEntityAtEvent(event, canvas);
          if (enemyId) {
            pinnedEnemyId = enemyId;
            const selector = getRightFlow()?.querySelector<HTMLSelectElement>('[data-plan-target]');
            const enemy = ecs.getEntity(enemyId);
            const name = enemy && ecs.getComponent<NameComponent>(enemy, 'name')?.name;
            if (selector && name && Array.from(selector.options).some(option => option.value === name)) {
              selector.value = name;
              selector.dispatchEvent(new Event('change'));
            }
            if (name && quickLesson) {
              const choices = document.querySelectorAll<HTMLButtonElement>('#tab-script.active [data-quick-target]');
              const choice = Array.from(choices).find(button => button.dataset.quickTarget === 'enemy_name-' + name);
              if (choice) {
                // In the editor a click assigns the target. Leave the party visible once the pointer moves away.
                pinnedEnemyId = null;
                if (choice.getAttribute('aria-pressed') !== 'true') choice.click();
              }
            }
            updateInspectedEnemy(enemyId);
            return;
          }
          if (pinnedEnemyId) {
            pinnedEnemyId = null;
            updateInspectedEnemy(null);
          }
        };
        canvas.addEventListener('mousemove', handleMove);
        canvas.addEventListener('mouseleave', handleLeave);
        canvas.addEventListener('click', handleClick);
        cleanupSceneListeners.push(() => {
          canvas.removeEventListener('mousemove', handleMove);
          canvas.removeEventListener('mouseleave', handleLeave);
          canvas.removeEventListener('click', handleClick);
        });

        if (enemyCards[0] && !options.planPanel) {
          const initialEnemy = ecs.getEntities().find((entity) => {
            const faction = ecs.getComponent<FactionComponent>(entity, 'faction');
            return faction?.side === 'enemy';
          });
          if (initialEnemy) {
            updateInspectedEnemy(initialEnemy.id);
          }
        }
      }
    }
  });
}
