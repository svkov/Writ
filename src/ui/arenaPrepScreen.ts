import { ecs } from '../core/ecs';
import { FactionComponent, NameComponent, TransformComponent } from '../core/components';
import { CHARACTER_DEFS, roster } from '../core/roster';
import type { EnemyViewModel } from '../core/enemyViewModel';
import type { LevelObjective } from '../core/combatStats';
import {
  normalizeCharacterScript,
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
  type PrepSessionState,
} from '../core/prepViewModel';
import { text, textf } from '../content/texts';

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

interface ArenaPrepScreenOptions {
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

function getCanvasPoint(event: MouseEvent, canvas: HTMLCanvasElement) {
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) * (window.innerWidth / rect.width);
  const y = (event.clientY - rect.top) * (window.innerHeight / rect.height);
  return { x, y };
}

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
      openWorkshop,
    } = options;

    const syncUnlocked = () => roster.getUnlocked();
    const buildCharacterSnapshots = (): PrepCharacterSnapshot[] => {
      const unlockedStates = syncUnlocked();
      return CHARACTER_DEFS.map((def) => {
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
    let prepState: PrepSessionState = createPrepSession({
      levelId: options.levelId,
      characters: buildCharacterSnapshots(),
      initialSelectedCharIds,
      automationUnlocked,
      defaultAutoMode,
      automationLockReason: options.automationLockReason ?? '',
    });
    let lastNotifiedPrepState = prepState;
    let pinnedEnemyId: string | null = null;
    let skillLessonOverlay: HTMLElement | null = null;
    let skillLessonTimer: number | null = null;
    let skillLessonRenderedStep: 'tab' | 'add-rule' | 'rule' | null = null;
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

    // Правая панель — это `#battle-script-panel.planning-mode` (Sprint 41 layout ownership).
    // `enterPlanningMode` навешивает класс; inspector/header/threats/footer рендерятся
    // в `#battle-script-flow`. Состав отряда уехал в `#tab-party` через `fillPartyTabForPrep`.
    const getRightFlow = (): HTMLElement | null =>
      document.getElementById('battle-script-flow');

    const cleanupSceneListeners: Array<() => void> = [];

    const cleanup = () => {
      cleanupSceneListeners.forEach(dispose => dispose());
      if (skillLessonTimer !== null) {
        window.clearInterval(skillLessonTimer);
        skillLessonTimer = null;
      }
      skillLessonOverlay?.remove();
      completionHint?.remove();
      const flow = document.getElementById('battle-script-flow');
      if (flow) delete flow.dataset.prepThreats;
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

    const notifySelectionChanged = (options: { force?: boolean } = {}) => {
      const { force = false } = options;
      if (!force && !hasPrepSelectionChanged(lastNotifiedPrepState, prepState)) return;
      lastNotifiedPrepState = prepState;
      // Состав меняется → levelManager.loadLevel пере-загрузит ECS; старый entityId больше не валиден.
      pinnedEnemyId = null;
      onSelectionChanged?.([...prepState.selectedCharIds]);
    };

    const hasCompletedSkillLessonRule = () =>
      prepState.selectedCharIds
        .map(charId => normalizeCharacterScript(getScriptForChar?.(charId) ?? []))
        .some(scriptHasSkillAutomationRule);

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

    const getLessonTarget = (step: 'tab' | 'add-rule' | 'rule'): HTMLElement | null => {
      if (step === 'tab') return document.querySelector<HTMLElement>('.tab-btn[data-tab="script"]');
      if (step === 'add-rule') return document.getElementById('add-rule-btn');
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
      if (!automationUnlocked || roster.hasSeenSkillAutomationLesson()) {
        skillLessonOverlay?.remove();
        skillLessonOverlay = null;
        skillLessonRenderedStep = null;
        restoreBottomBar();
        return;
      }

      if (hasCompletedSkillLessonRule()) {
        roster.markSkillAutomationLessonSeen();
        skillLessonOverlay?.remove();
        skillLessonOverlay = null;
        skillLessonRenderedStep = null;
        restoreBottomBar();
        showCompletionHint();
        return;
      }

      const scriptTabActive = document.getElementById('tab-script')?.classList.contains('active') ?? false;
      const hasRule = document.querySelectorAll('#tab-script .rule-row').length > 0;
      const step: 'tab' | 'add-rule' | 'rule' = !scriptTabActive ? 'tab' : (hasRule ? 'rule' : 'add-rule');
      const target = getLessonTarget(step);

      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });

      const rect = target?.getBoundingClientRect();

      if (!skillLessonOverlay) {
        skillLessonOverlay = document.createElement('div');
        skillLessonOverlay.dataset.skillAutomationLesson = 'true';
        skillLessonOverlay.style.cssText = [
          'position:fixed',
          'inset:0',
          'z-index:700',
          'pointer-events:none',
          'font-family:system-ui,-apple-system,sans-serif',
        ].join(';');
        skillLessonOverlay.innerHTML = `
          <div data-lesson-dim style="position:absolute;inset:0;background:rgba(0,0,0,0.58);"></div>
          <div data-lesson-pointer style="position:absolute;border:2px solid #8fd3ff;border-radius:10px;box-shadow:0 0 24px rgba(143,211,255,0.7);"></div>
          <div data-lesson-card style="position:absolute;max-width:340px;padding:13px 15px;border-radius:13px;background:#101722;border:1px solid #4f92d5;color:#d7eaff;box-shadow:0 18px 52px rgba(0,0,0,0.48);font-size:13px;line-height:1.45;pointer-events:auto;"></div>
        `;
        document.body.appendChild(skillLessonOverlay);
        expandBottomBarForLesson();
      }

      const pointer = skillLessonOverlay.querySelector<HTMLElement>('[data-lesson-pointer]');
      const card = skillLessonOverlay.querySelector<HTMLElement>('[data-lesson-card]');
      if (!pointer || !card) return;

      if (rect) {
        pointer.style.display = 'block';
        pointer.style.left = `${Math.max(8, rect.left - 6)}px`;
        pointer.style.top = `${Math.max(8, rect.top - 6)}px`;
        pointer.style.width = `${rect.width + 12}px`;
        pointer.style.height = `${rect.height + 12}px`;
        const cardLeft = Math.min(window.innerWidth - 356, Math.max(12, rect.left));
        const above = rect.top > 190;
        card.style.left = `${cardLeft}px`;
        card.style.top = above
          ? `${Math.max(12, rect.top - 154)}px`
          : `${Math.min(window.innerHeight - 170, rect.bottom + 14)}px`;
      } else {
        pointer.style.display = 'none';
        card.style.left = '50%';
        card.style.top = '50%';
        card.style.transform = 'translate(-50%, -50%)';
      }
      card.dataset.skillAutomationStep = step;
      card.style.transform = rect ? '' : 'translate(-50%, -50%)';

      if (skillLessonRenderedStep === step) return;
      skillLessonRenderedStep = step;

      if (step === 'tab') {
        card.innerHTML = `
          <div data-text-id="prep.lesson.automation.title" style="font-size:10px;font-weight:bold;letter-spacing:.08em;color:#8fd3ff;margin-bottom:4px;">${text('prep.lesson.automation.title')}</div>
          <div data-text-id="prep.lesson.automation.body">${text('prep.lesson.automation.body')}</div>
          <button data-open-script-tab data-text-id="prep.lesson.openScript" style="${BTN('margin-top:10px;background:#2f8cff;color:#fff;padding:8px 11px;font-size:12px;')}">${text('prep.lesson.openScript')}</button>
        `;
        card.querySelector('[data-open-script-tab]')?.addEventListener('click', () => {
          uiManager.switchTab('script');
          window.setTimeout(syncSkillAutomationLesson, 40);
        });
      } else if (step === 'add-rule') {
        card.innerHTML = `
          <div data-text-id="prep.lesson.step1.title" style="font-size:10px;font-weight:bold;letter-spacing:.08em;color:#8fd3ff;margin-bottom:4px;">${text('prep.lesson.step1.title')}</div>
          <div data-text-id="prep.lesson.step1.body">${text('prep.lesson.step1.body')}</div>
          <button data-add-skill-rule data-text-id="prep.lesson.addRule" style="${BTN('margin-top:10px;background:#2f8cff;color:#fff;padding:8px 11px;font-size:12px;')}">${text('prep.lesson.addRule')}</button>
        `;
        card.querySelector('[data-add-skill-rule]')?.addEventListener('click', () => {
          document.getElementById('add-rule-btn')?.click();
          window.setTimeout(syncSkillAutomationLesson, 80);
        });
      } else {
        card.innerHTML = `
          <div data-text-id="prep.lesson.step2.title" style="font-size:10px;font-weight:bold;letter-spacing:.08em;color:#8fd3ff;margin-bottom:4px;">${text('prep.lesson.step2.title')}</div>
          <div data-text-id="prep.lesson.step2.body">${text('prep.lesson.step2.body')}</div>
        `;
      }
    };

    const handlePartyCardClick = (charId: string, unlocked: boolean) => {
      if (!unlocked) return;
      prepState = reducePrepSession(prepState, { type: 'togglePartyMember', charId }, buildCharacterSnapshots());
      if (prepState.focusedCharId) onFocusCharacter?.(prepState.focusedCharId);
      render();
      notifySelectionChanged();
    };

    const render = () => {
      const characters = buildCharacterSnapshots();
      prepState = reducePrepSession(prepState, { type: 'refreshCharacters' }, characters);
      const viewModel = buildPrepViewModel(prepState, characters, { enemyCards, objectives });

      // Состав отряда — в нижнюю вкладку «Отряд» (через uiManager.fillPartyTabForPrep).
      // Импортируем лениво, чтобы не плодить цикл на старте модуля.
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

      // Состав — в #tab-party.
      uiManager.fillPartyTabForPrep(viewModel.partyCards, {
        onCardClick: handlePartyCardClick,
      });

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
        if (prepState.autoMode && prepState.automationUnlocked && !roster.hasSeenSkillAutomationLesson()) {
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

      // Sprint 42 D: стационарный блок «Угрозы и цели» убран из правой панели —
      // canvas-hover (inspectCard / createThreatCard scene mode) остаётся единственным
      // источником карточек врагов.

      if (viewModel.objectives.length > 0) {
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
    if (automationUnlocked && !roster.hasSeenSkillAutomationLesson()) {
      skillLessonTimer = window.setInterval(syncSkillAutomationLesson, 250);
      window.requestAnimationFrame(syncSkillAutomationLesson);
    }

    const handleExternalFocus = (event: Event) => {
      const charId = (event as CustomEvent<{ charId?: string }>).detail?.charId;
      if (!charId) return;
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
      const canvas = document.querySelector('canvas');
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

        if (enemyCards[0]) {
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
