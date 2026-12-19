import { is3D } from './editionMode';
import { Application } from 'pixi.js';
import { ecs } from './core/ecs';
import { ActiveSkillsComponent, SkillComponent, CooldownComponent, StatsComponent, HealthComponent } from './core/components';
import { battleSystem } from './core/battleSystem';
import { scriptEngine } from './core/scriptEngine';
import { RenderSystem } from './render/renderSystem';
import { uiManager, PartyMemberInfo } from './ui/uiManager';
import { inputSystem } from './core/inputSystem';
import {
  getLevelEncounterViewModel,
  getLevelEnemyCards,
  getLevelEnemyNames,
  getLevelObjectives,
  isAutomationTutorialLocked,
  levelManager,
} from './core/levelManager';
import { nodeEditor } from './ui/nodeEditor';
import { ARENA_PREP_FOCUS_CHARACTER_EVENT, showArenaPrepScreen } from './ui/arenaPrepScreen';
import { worldMap } from './core/worldMap';
import { showWorldMap } from './ui/worldMapScreen';
import { narrativeManager } from './core/narrativeManager';
import { tooltipSystem } from './ui/tooltipSystem';
import { combatLog } from './core/combatLog';
import { combatLogPanel } from './ui/combatLogPanel';
import { showSandboxScreen } from './ui/sandboxScreen';
import { scriptLibrary } from './core/scriptLibrary';
import { playerSettings, type BattleSpeed } from './core/playerSettings';
import { objectiveTracker } from './ui/objectiveTracker';
import { combatStats } from './core/combatStats';
import { showWorkshopScreen } from './ui/workshopScreen';
import { endlessHud } from './ui/endlessHud';
import { replayRecorder } from './core/replayRecorder';
import { roster } from './core/roster';
import { showTitleScreen } from './ui/titleScreen';
import { isProfileResetAction } from './core/titleFlow';
import { analyticsTracker } from './analytics/track';
import { onFunnelEvent } from './analytics/funnelHooks';
import { feedbackButton } from './ui/feedbackButton';
import { endlessModeManager } from './core/endlessModeManager';
import type { CharacterScript, CharacterScriptInput } from './core/scriptEngine';
import { createFirstOrderAttackScript } from './core/ruleTemplates';
import { isVisualGalleryRoute, showVisualGalleryScreen } from './ui/visualGalleryScreen';
import { showDialogue } from './ui/dialogueBox';
import { showBattleStatsScreen } from './ui/battleStatsScreen';
import { showEndlessResultScreen } from './ui/endlessResultScreen';
import { showPostBattleOverlay } from './ui/postBattleOverlay';
import { showReplayScreen } from './ui/replayScreen';
import {
  getBattleHotkeyHintCopy,
  getFirstBattleHotkeyTooltipCopy,
  getHealerTargetingTooltipCopy,
  getHeroSelectionHintCopy,
  getManualControlDebugCopy,
} from './core/hotkeys';
import { syncTextElements, text, textf } from './content/texts';
import { createTutorialSpotlight, type TutorialSpotlight } from './ui/tutorialSpotlight';

const app = new Application();

let renderSystem: RenderSystem;
let currentParty: PartyMemberInfo[] = [];
let pendingAutoMode = false;
let battleAutomationLocked = false;
let planningPreviewActive = false;
let planningScripts = new Map<string, CharacterScriptInput>();
let planningAutomationUnlocked = false;
let planningAutomationLockReason = '';
let planningFocusedCharId: string | null = null;
let firstOrderSpotlight: TutorialSpotlight | null = null;
let firstOrderPromptShownForRun = false;

function focusPartyMember(charId: string) {
  const member = currentParty.find(candidate => candidate.charId === charId);
  if (!member) return;
  inputSystem.setSelectedEntity(member.entityId);
  renderSystem.selectedAllyId = member.entityId;
  nodeEditor.selectCharacterByEntityId(member.entityId);
  uiManager.switchToCharacter(member.charId, member.entityId);

  if (planningPreviewActive) {
    planningFocusedCharId = member.charId;
    window.dispatchEvent(new CustomEvent(ARENA_PREP_FOCUS_CHARACTER_EVENT, { detail: { charId: member.charId } }));
    // Sprint 41: inspector героя в planning-режиме рендерится в `#battle-script-flow`
    // самим `arenaPrepScreen` (через `onFocusCharacter` callback → `render()`).
    // Не вызываем `setScriptPanelContent`/`setBattleScriptLockedState`/`switchTab` тут —
    // иначе flow-скрипт затрёт inspector, а switchTab скроет #tab-party с составом.
    return;
  }

  if (battleAutomationLocked) {
    uiManager.setBattleScriptLockedState(getAutomationLockReason(levelManager.currentLevel));
  } else {
    uiManager.setScriptPanelContent(nodeEditor.getScriptForChar(member.charId), member.charId);
  }
}

function getAutomationLockReason(levelId: number): string {
  if (levelId === 1) {
    return textf('main.automationLock.level1', {});
  }
  if (levelId < 4) {
    return textf('main.automationLock.mid', { hint: getHeroSelectionHintCopy() });
  }
  return textf('main.automationLock.final', { hint: getHeroSelectionHintCopy() });
}

function commitPlanningScript(charId: string, script: CharacterScript) {
  if (planningPreviewActive) {
    planningScripts.set(charId, script);
  }
  scriptLibrary.updateActiveRules(charId, script);
}

function hideFirstOrderPrompt() {
  firstOrderSpotlight?.dispose();
  firstOrderSpotlight = null;
}

function showFirstOrderPrompt() {
  if (firstOrderSpotlight || firstOrderPromptShownForRun) return;
  if (levelManager.currentLevel !== 1) return;
  if (pendingAutoMode || scriptEngine.isRunning()) return;
  if (roster.hasConfirmedFirstOrder()) return;

  firstOrderPromptShownForRun = true;
  uiManager.setTimeScale(0, false);
  uiManager.switchTab('script');

  const script = createFirstOrderAttackScript();
  scriptLibrary.ensureCharacter('archer', script);
  scriptLibrary.updateActiveRules('archer', script);
  const nextScripts = nodeEditor.getCharScripts();
  nextScripts.set('archer', script);
  nodeEditor.setCharScripts(nextScripts);
  uiManager.setScriptPanelContent(script, 'archer');

  const target = document.getElementById('battle-script-panel') ?? document.getElementById('bottom-bar');
  firstOrderSpotlight = createTutorialSpotlight({
    target,
    overlayDataset: 'firstOrderLesson',
    dimDataset: 'firstOrderDim',
    pointerDataset: 'firstOrderPointer',
    cardDataset: 'firstOrderCard',
    zIndex: 900,
    padding: 10,
    cardWidth: 360,
  });
  firstOrderSpotlight.card.innerHTML = `
    <div data-text-id="shell.firstOrder.title" style="font-size:10px;font-weight:bold;letter-spacing:.08em;color:#f0c36a;margin-bottom:5px;">${text('shell.firstOrder.title')}</div>
    <div data-text-id="shell.firstOrder.body">${text('shell.firstOrder.body')}</div>
    <button data-confirm-first-order data-text-id="shell.firstOrder.confirm" style="margin-top:11px;border:none;cursor:pointer;border-radius:8px;background:#27ae60;color:#fff;font-weight:bold;padding:9px 12px;">${text('shell.firstOrder.confirm')}</button>
  `;
  firstOrderSpotlight.card.querySelector('[data-confirm-first-order]')?.addEventListener('click', () => {
    roster.markFirstOrderConfirmed();
    roster.unlockAutomation();
    battleAutomationLocked = false;
    pendingAutoMode = true;
    nodeEditor.setReadOnly(true);
    scriptEngine.start();
    nodeEditor.syncUI();
    uiManager.setBattleHotkeyHint(getBattleHotkeyHintCopy());
    uiManager.setScriptPanelContent(script, 'archer');
    hideFirstOrderPrompt();
    tooltipSystem.show('first_order_saved', text('shell.firstOrder.saved'));
    const saved = playerSettings.getBattleSpeed();
    uiManager.setTimeScale(saved === 0 ? 1 : saved, false);
  });
  document.body.appendChild(firstOrderSpotlight.overlay);
}

async function init() {
  document.title = text('app.title');
  document.querySelector<HTMLMetaElement>('meta[name="description"]')?.setAttribute('content', text('app.meta.description'));
  syncTextElements();

  if (isVisualGalleryRoute()) {
    await showVisualGalleryScreen();
    (window as Window & { __AUTO_RPG_READY__?: boolean }).__AUTO_RPG_READY__ = true;
    return;
  }

  const boot = is3D ? document.createElement('div') : null;
  if (boot) {
    boot.style.cssText = 'position:fixed;inset:0;z-index:2000;display:grid;place-content:center;gap:18px;text-align:center;padding:30px;background:radial-gradient(ellipse at center,#1d3043,#061020);color:#ffdc94;font:600 36px Georgia,serif';
    boot.textContent = 'WRIT';
    document.body.appendChild(boot);
  }
  const edition = is3D ? (await import('./edition/stage')).createStage() : undefined;
  uiManager.onScreenChange = edition?.setScreen;
  await app.init({
    backgroundAlpha: edition ? 0 : 1,
    resizeTo: edition ? undefined : window,
    resolution: 1,
    backgroundColor: edition ? 0x000000 : 0x222222,
    antialias: true
  });

  if (edition) {
    // Resizing the window does not change the actors' original world coordinates.
    const fitOverlay = () => app.renderer.resize(Math.max(840, window.innerWidth),
      Math.max(800, window.innerHeight, app.canvas.height));
    fitOverlay();
    window.addEventListener('resize', fitOverlay);
  }

  const gameContainer = document.getElementById('game-container');
  if (gameContainer) {
    gameContainer.appendChild(app.canvas);
  }

  renderSystem = new RenderSystem(app, edition?.arena);
  uiManager.setScreen('boot', null);
  void analyticsTracker.startSession();
  feedbackButton.init({ uiManager });
  onFunnelEvent((event) => {
    if (event.type === 'editor_opened') {
      void analyticsTracker.trackEditorOpened();
      return;
    }
    if (event.type === 'first_auto_win') {
      void analyticsTracker.trackFirstAutoWin(event.levelId);
      return;
    }
    if (event.type === 'chapter1_complete') {
      void analyticsTracker.trackChapter1Complete();
    }
  });

  // Настраиваем ввод (один раз — слушатели не пересоздаются между уровнями)
  inputSystem.init(app.canvas, '', edition?.acceptsBattleKeys);

  // Подсказка при первой смерти союзника
  battleSystem.onAllyDefeated = () => tooltipSystem.show(
    'first_death',
    text('main.tooltip.firstDeath'),
  );

  // Когда кликают по союзнику — переключаем UI на его скрипт и навыки
  inputSystem.onAllySelected = (entityId) => {
    const charId = levelManager.getCharIdForEntity(entityId);
    if (!charId) return;
    focusPartyMember(charId);
    if (planningPreviewActive && !planningAutomationUnlocked) {
      uiManager.switchTab('skills');
    } else if (planningPreviewActive && planningAutomationUnlocked) {
      // Sprint 42 C: canvas-click по союзнику в planning (automationUnlocked)
      // → провалиться в тактику: открыть вкладку скрипта. Inspector справа
      // уже обновлён через ARENA_PREP_FOCUS_CHARACTER_EVENT из focusPartyMember.
      uiManager.switchTab('script');
    }
  };

  inputSystem.onSpeedControl = (action) => {
    const SPEEDS: BattleSpeed[] = [0, 1, 2, 4, 8];
    uiManager.setPlanningModeActive(false);
    const current = uiManager.timeScale;
    if (action === 'pause') {
      if (current === 0) {
        const saved = playerSettings.getBattleSpeed();
        uiManager.setTimeScale(saved === 0 ? 1 : saved);
      } else {
        uiManager.setTimeScale(0, false);
      }
    } else if (action === 'slowdown') {
      const idx = SPEEDS.indexOf(current);
      const next = idx > 0 ? SPEEDS[idx - 1] : current;
      if (next !== current) uiManager.setTimeScale(next);
    } else {
      const idx = SPEEDS.indexOf(current);
      const next = idx >= 0 && idx < SPEEDS.length - 1 ? SPEEDS[idx + 1] : current;
      if (next !== current) uiManager.setTimeScale(next);
    }
    uiManager.completeSpeedHotkeysLesson();
  };

  const resumeAfterManualOverride = () => {
    showFirstOrderPrompt();
    if (planningPreviewActive) return;
    if (!scriptEngine.isRunning()) return;
    if (uiManager.timeScale !== 0) return;
    const saved = playerSettings.getBattleSpeed();
    uiManager.setTimeScale(saved === 0 ? 1 : saved, false);
  };

  inputSystem.onManualActionExecuted = resumeAfterManualOverride;

  // Клик по слоту пассивного скилла (Фрея/Эйтан) — ручная активация
  uiManager.onPassiveSkillActivate = (entityId) => {
    if (planningPreviewActive) return;
    if (battleSystem.activateEntitySkill(entityId)) resumeAfterManualOverride();
  };

  // Клик по активному слоту — запуск древесного/активного навыка выбранного героя
  uiManager.onActiveSkillActivate = (entityId, skillIndex) => {
    if (planningPreviewActive) return;
    if (battleSystem.activateSkill(entityId, skillIndex)) resumeAfterManualOverride();
  };

  // Клик по слоту базовой атаки (Лира) — ручная атака
  uiManager.onBasicAttack = (entityId) => {
    if (planningPreviewActive) return;
    if (battleSystem.triggerBasicAttack(entityId)) resumeAfterManualOverride();
  };

  // Клик по союзнику в вкладке E — то же что клик на поле
  uiManager.onPartyMemberSelected = (entityId) => inputSystem.onAllySelected?.(entityId);

  // Инициализируем нодовый редактор
  nodeEditor.init();
  nodeEditor.onCharacterSelected = (entityId) => {
    const charId = levelManager.getCharIdForEntity(entityId);
    if (charId) focusPartyMember(charId);
  };
  nodeEditor.onScriptChanged = (charId, script) => {
    commitPlanningScript(charId, script);
  };
  combatLogPanel.init();

  let currentNodeId: string | null = null;

  async function startNodeWithPrep(nodeId: string) {
    levelManager.configureSandbox(false);
    currentNodeId = nodeId;
    const node = worldMap.getNodeById(nodeId)!;
    uiManager.setScreen('preparation', node.levelId);
    const currentScripts = nodeEditor.getCharScripts();
    for (const [charId, rules] of currentScripts) scriptLibrary.ensureCharacter(charId, rules);
    const scriptCharIds = new Set<string>(currentScripts.keys());
    for (const state of roster.getUnlocked()) {
      if (scriptLibrary.getCharacter(state.id)) scriptCharIds.add(state.id);
    }
    const scripts = new Map([...scriptCharIds].map(charId => [charId, scriptLibrary.getActiveRules(charId)]));

    if (node.levelId === 999) {
      // Sprint 42 G: Натиск (endless) использует аренa-prep flow (showArenaPrepScreen),
      // не старый modal (showPreparationScreen). Состав — все разблокированные герои;
      // preview загружается через loadEndlessRun с planningPreviewActive=true (пауза).
      const endlessInitialCharIds = roster.getUnlocked().map(state => state.id);
      const endlessResumeSpeed = uiManager.timeScale === 0 ? 1 : uiManager.timeScale;
      planningAutomationUnlocked = !isAutomationTutorialLocked(node.levelId, roster.isAutomationUnlocked());
      planningAutomationLockReason = getAutomationLockReason(node.levelId);
      planningFocusedCharId = null;
      planningScripts = new Map(scripts);
      planningPreviewActive = true;
      uiManager.setPlanningModeActive(true);
      inputSystem.setManualActionsEnabled(false);
      inputSystem.setBattleMode(false);
      uiManager.setTimeScale(0, false);
      nodeEditor.setEnemyNames(getLevelEnemyNames(node.levelId));
      levelManager.loadEndlessRun(endlessInitialCharIds, node.name, nodeId);

      const endlessResult = await showArenaPrepScreen({
        planPanel: edition?.planPanel,
        levelId: node.levelId,
        missionName: node.name,
        missionEnemies: node.enemies,
        enemyCards: getLevelEnemyCards(node.levelId),
        objectives: getLevelObjectives(node.levelId),
        automationUnlocked: planningAutomationUnlocked,
        defaultAutoMode: roster.isAutomationUnlocked(),
        automationLockReason: planningAutomationLockReason,
        initialSelectedCharIds: endlessInitialCharIds,
        getEnemyCardForEntity: (entityId) => levelManager.getEnemyCardByEntityId(entityId),
        onSelectionChanged: (selectedCharIds) => {
          planningScripts = nodeEditor.getCharScripts();
          uiManager.setTimeScale(0, false);
          levelManager.loadEndlessRun(selectedCharIds, node.name, nodeId);
        },
        onFocusCharacter: (charId) => {
          planningFocusedCharId = charId;
          focusPartyMember(charId);
        },
        getScriptForChar: (charId) => nodeEditor.getScriptForChar(charId),
        updateScriptForChar: (charId, script) => {
          planningScripts = nodeEditor.getCharScripts();
          planningScripts.set(charId, script);
          scriptLibrary.updateActiveRules(charId, script);
          nodeEditor.setCharScripts(planningScripts);
          focusPartyMember(charId);
        },
        openWorkshop: async (workshopOptions) => {
          uiManager.setScreen('workshop', node.levelId);
          await showWorkshopScreen({
            closeLabel: text('workshop.close.arena'),
            initialSection: workshopOptions?.initialSection,
            initialCharId: workshopOptions?.initialCharId,
            enemyNames: getLevelEnemyNames(node.levelId),
            automationUnlocked: planningAutomationUnlocked,
            automationLockReason: planningAutomationLockReason,
            getScriptForChar: (charId) => nodeEditor.getScriptForChar(charId),
            onScriptChanged: (charId, script) => {
              planningScripts = nodeEditor.getCharScripts();
              planningScripts.set(charId, script);
              scriptLibrary.updateActiveRules(charId, script);
              nodeEditor.setCharScripts(planningScripts);
              focusPartyMember(charId);
            },
          });
          uiManager.setScreen('preparation', node.levelId);
        },
      });
      planningPreviewActive = false;
      uiManager.setPlanningModeActive(false);
      uiManager.exitPlanningMode();

      if (endlessResult.cancelled) {
        inputSystem.setManualActionsEnabled(true);
        uiManager.setTimeScale(endlessResumeSpeed, false);
        levelManager.abortBattle();
        await goToWorldMap();
        return;
      }

      planningScripts = nodeEditor.getCharScripts();
      nodeEditor.setCharScripts(planningScripts);
      for (const [charId, rules] of planningScripts) {
        scriptLibrary.updateActiveRules(charId, rules);
      }
      pendingAutoMode = endlessResult.autoMode;
      inputSystem.setManualActionsEnabled(true);
      uiManager.setTimeScale(endlessResumeSpeed, false);
      // Финальный loadEndlessRun с итоговым составом — запускает бой (wave 1).
      levelManager.loadEndlessRun(endlessResult.selectedCharIds, node.name, nodeId);
      return;
    }

    planningScripts = new Map(scripts);
    planningAutomationUnlocked = !isAutomationTutorialLocked(node.levelId, roster.isAutomationUnlocked());
    planningAutomationLockReason = getAutomationLockReason(node.levelId);
    const initialSelectedCharIds = roster.getUnlocked().map(state => state.id);
    const resumeBattleSpeed = uiManager.timeScale === 0 ? 1 : uiManager.timeScale;
    planningPreviewActive = true;
    uiManager.setPlanningModeActive(true);
    inputSystem.setManualActionsEnabled(false);
    inputSystem.setBattleMode(false);
    uiManager.setTimeScale(0, false);
    nodeEditor.setEnemyNames(getLevelEnemyNames(node.levelId));
    levelManager.loadLevel(node.levelId, initialSelectedCharIds, node.name, nodeId, { startBattle: false });
    const encounter = getLevelEncounterViewModel(node.levelId);

    const result = await showArenaPrepScreen({
      planPanel: edition?.planPanel,
      levelId: node.levelId,
      missionName: node.name,
      missionEnemies: encounter.summary,
      enemyCards: encounter.enemies,
      objectives: getLevelObjectives(node.levelId),
      automationUnlocked: planningAutomationUnlocked,
      defaultAutoMode: roster.isAutomationUnlocked(),
      automationLockReason: planningAutomationLockReason,
      initialSelectedCharIds,
      getEnemyCardForEntity: (entityId) => levelManager.getEnemyCardByEntityId(entityId),
      onSelectionChanged: (selectedCharIds) => {
        planningScripts = nodeEditor.getCharScripts();
        uiManager.setTimeScale(0, false);
        levelManager.loadLevel(node.levelId, selectedCharIds, node.name, nodeId, { startBattle: false });
      },
      onFocusCharacter: (charId) => {
        planningFocusedCharId = charId;
        focusPartyMember(charId);
      },
      getScriptForChar: (charId) => nodeEditor.getScriptForChar(charId),
      updateScriptForChar: (charId, script) => {
        planningScripts = nodeEditor.getCharScripts();
        planningScripts.set(charId, script);
        scriptLibrary.updateActiveRules(charId, script);
        nodeEditor.setCharScripts(planningScripts);
        focusPartyMember(charId);
      },
      openWorkshop: async (workshopOptions) => {
        uiManager.setScreen('workshop', node.levelId);
        await showWorkshopScreen({
          closeLabel: text('workshop.close.arena'),
          initialSection: workshopOptions?.initialSection,
          initialCharId: workshopOptions?.initialCharId,
          enemyNames: getLevelEnemyNames(node.levelId),
          automationUnlocked: planningAutomationUnlocked,
          automationLockReason: planningAutomationLockReason,
          getScriptForChar: (charId) => nodeEditor.getScriptForChar(charId),
          onScriptChanged: (charId, script) => {
            planningScripts = nodeEditor.getCharScripts();
            planningScripts.set(charId, script);
            scriptLibrary.updateActiveRules(charId, script);
            nodeEditor.setCharScripts(planningScripts);
            focusPartyMember(charId);
          },
        });
        uiManager.setScreen('preparation', node.levelId);
      },
    });
    planningPreviewActive = false;
    uiManager.setPlanningModeActive(false);
    uiManager.exitPlanningMode();

    if (result.cancelled) {
      inputSystem.setManualActionsEnabled(true);
      uiManager.setTimeScale(resumeBattleSpeed, false);
      levelManager.abortBattle();
      await goToWorldMap();
      return;
    }

    planningScripts = nodeEditor.getCharScripts();
    nodeEditor.setCharScripts(planningScripts);
    for (const [charId, rules] of planningScripts) {
      scriptLibrary.updateActiveRules(charId, rules);
    }
    pendingAutoMode = result.autoMode;
    await narrativeManager.playEvent(nodeId, 'before_level', showDialogue);
    inputSystem.setManualActionsEnabled(true);
    uiManager.setTimeScale(resumeBattleSpeed, false);
    levelManager.loadLevel(node.levelId, result.selectedCharIds, node.name, nodeId);
    return;
  }

  async function goToWorldMap() {
    if (edition) {
      hideFirstOrderPrompt();
      inputSystem.setBattleMode(false);
      inputSystem.setManualActionsEnabled(false);
    }
    uiManager.setScreen('world_map', null);
    const selection = await (edition ? edition.map() : showWorldMap());
    await handleWorldMapSelection(selection);
  }

  async function handleWorldMapSelection(selection: string | 'sandbox' | 'workshop') {
    if (edition && selection === 'title') return goToTitle();
    if (selection === 'workshop') {
      uiManager.setScreen('workshop', null);
      await showWorkshopScreen();
      await goToWorldMap();
      return;
    }
    if (selection === 'sandbox') {
      uiManager.setScreen('sandbox', null);
      const config = await showSandboxScreen();
      if (!config) { await goToWorldMap(); return; }
      currentNodeId = null;
      pendingAutoMode = true;
      uiManager.setTimeScale(config.speed);
      levelManager.configureSandbox(true, config.autoRestart);
      levelManager.loadLevel(config.enemySetup, config.selectedCharIds, text('sandbox.title'), '');
      return;
    }
    await startNodeWithPrep(selection);
  }

  async function retryCurrentNode() {
    if (!currentNodeId) { await goToWorldMap(); return; }
    await startNodeWithPrep(currentNodeId);
  }

  // Инициализируем менеджер уровней
  levelManager.init({
    onSetBackground: (biome, seed) => renderSystem.setBackground(biome, seed),
    onShowTooltip: (id, message) => tooltipSystem.show(id, message),
    onShowPostBattle: (args) => showPostBattleOverlay(args),
    onShowReplay: (replay) => showReplayScreen(replay),
    onShowBattleStats: (args) => showBattleStatsScreen(args),
    onShowEndlessResult: (data, replayAvailable) => showEndlessResultScreen(data, replayAvailable),
    onBeforeLoad: () => {
      hideFirstOrderPrompt();
      firstOrderPromptShownForRun = false;
      renderSystem.reset();
      uiManager.resetAllCooldowns();
      inputSystem.setManualActionsEnabled(true);
      inputSystem.setBattleMode(false);
      inputSystem.setBattleParty([]);
      uiManager.exitPlanningMode();
      uiManager.exitBattleMode();
      battleSystem.reset();
      scriptEngine.stop();
      nodeEditor.syncUI();
      combatLog.clear();
      combatLogPanel.hide();
      objectiveTracker.hide();
      endlessHud.hide();
      battleAutomationLocked = false;
    },
    onHeroCreated: (_id) => {
      // heroId теперь не нужен отдельно — используем onPartyCreated
    },
    onPartyCreated: (party) => {
      if (planningPreviewActive) {
        uiManager.setScreen('preparation', levelManager.currentLevel);
        currentParty = party;
        nodeEditor.setEnemyNames(getLevelEnemyNames(levelManager.currentLevel));
        nodeEditor.setParty(party);
        nodeEditor.setCharScripts(planningScripts);
        nodeEditor.setReadOnly(!planningAutomationUnlocked);
        // Sprint 41: #tab-party в planning-режиме заполняется prep-карточками через
        // arenaPrepScreen.render() → fillPartyTabForPrep. Не вызываем initPartyTab
        // (battle HP-карты) — они затёрли бы prep-карточки. enterPlanningMode
        // навешивает planning-mode класс и открывает party-вкладку.
        uiManager.enterPlanningMode();
        inputSystem.setBattleMode(false);

        // Sprint 42 C: preserve user's focused hero across selection-change reloads.
        // Раньше всегда перефокусировали на archer — toggle состава ломал фокус.
        const preserved = planningFocusedCharId
          ? party.find(p => p.charId === planningFocusedCharId)
          : null;
        const primary = preserved ?? party.find(p => p.charId === 'archer') ?? party[0];
        if (primary) {
          focusPartyMember(primary.charId);
        }
        return;
      }

      uiManager.setScreen('battle', levelManager.currentLevel);
      currentParty = party;
      nodeEditor.setEnemyNames(getLevelEnemyNames(levelManager.currentLevel));
      nodeEditor.setParty(party);
      if (planningScripts.size > 0) {
        nodeEditor.setCharScripts(planningScripts);
      }
      nodeEditor.setReadOnly(true);
      uiManager.initPartyTab(party);
      uiManager.setBattleHotkeyHint(
        levelManager.currentLevel === 1 && !pendingAutoMode && !roster.hasConfirmedFirstOrder()
          ? getFirstBattleHotkeyTooltipCopy()
          : getBattleHotkeyHintCopy(),
      );
      inputSystem.setBattleParty(party.map(member => member.entityId));
      inputSystem.setBattleMode(true);
      battleAutomationLocked = isAutomationTutorialLocked(levelManager.currentLevel, roster.isAutomationUnlocked()) && !pendingAutoMode;
      if (pendingAutoMode) {
        scriptEngine.start();
        nodeEditor.syncUI();
      }

      // По умолчанию выбираем Лиру (или первого в пачке)
      const primary = party.find(p => p.charId === 'archer') ?? party[0];
      if (primary) {
        inputSystem.setSelectedEntity(primary.entityId);
        renderSystem.selectedAllyId = primary.entityId;
        uiManager.switchToCharacter(primary.charId, primary.entityId);
      }

      combatLogPanel.show();
      objectiveTracker.show(combatStats.getStates().map(state => state.objective));

      replayRecorder.startRecording({
        mode: levelManager.getReplayMode(),
        battleLabel: levelManager.getCurrentBattleLabel(),
        participants: levelManager.getReplayParticipants(),
        scriptsByCharId: Object.fromEntries(
          Array.from(nodeEditor.getCharScripts().entries()).map(([charId, rules]) => [charId, rules]),
        ),
        partyOrder: party.map(member => member.charId),
      });
      if (levelManager.isEndlessMode) {
        replayRecorder.record({ type: 'wave_start', wave: 1 });
      }

      uiManager.enterBattleMode(
        async () => {
          if (levelManager.battleEnded) return;
          if (!(edition ? await edition.confirmBattle(false) : window.confirm(text('main.confirm.exitBattle')))) return;
          levelManager.abortBattle();
          await goToWorldMap();
        },
        async () => {
          if (levelManager.battleEnded) return;
          if (!(edition ? await edition.confirmBattle(true) : window.confirm(text('main.confirm.restartLevel')))) return;
          levelManager.abortBattle();
          levelManager.restartLevel();
        },
        levelManager.canSkipBattle()
          ? () => {
            if (levelManager.battleEnded) return;
            levelManager.skipCurrentBattle();
          }
          : null,
      );

      if (levelManager.currentLevel === 3 && !roster.hasSeenSpeedHotkeysLesson()) {
        uiManager.showSpeedHotkeysLesson(() => {
          roster.markSpeedHotkeysLessonSeen();
        });
      }

      if (primary) {
        if (battleAutomationLocked) {
          uiManager.setBattleScriptLockedState(getAutomationLockReason(levelManager.currentLevel));
        } else {
          uiManager.setScriptPanelContent(nodeEditor.getScriptForChar(primary.charId), primary.charId);
        }
      }

      const endlessState = levelManager.getEndlessHudState();
      if (endlessState) endlessHud.show(endlessState);

      if (!edition && levelManager.currentLevel === 1 && !pendingAutoMode && battleAutomationLocked) {
        tooltipSystem.show(
          'first_battle',
          getFirstBattleHotkeyTooltipCopy(),
        );
      } else if (levelManager.currentLevel === 2 && !pendingAutoMode && battleAutomationLocked) {
        tooltipSystem.show(
          'healer_unlock',
          getHealerTargetingTooltipCopy(),
        );
      }
    },
    onNextLevel: (_levelId) => {
      if (currentNodeId) {
        worldMap.markCompleted(currentNodeId);
      }
      goToWorldMap().catch(console.error);
    },
    onOpenWorkshop: async (workshopOptions) => {
      uiManager.setScreen('workshop', levelManager.currentLevel);
      await showWorkshopScreen({
        closeLabel: text('workshop.close.nextBattle'),
        initialSection: workshopOptions?.initialSection,
        initialCharId: workshopOptions?.initialCharId,
      });
    },
    onRetry: (_levelId) => {
      if (currentNodeId) worldMap.markFailed(currentNodeId);
      retryCurrentNode().catch(console.error);
    },
  });

  const isLocalDebugHost = ['localhost', '127.0.0.1'].includes(window.location.hostname);
  if (isLocalDebugHost) {
    (window as Window & {
      __AUTO_RPG_READY__?: boolean;
      __AUTO_RPG_DEBUG__?: { getRenderSystem: () => RenderSystem };
    }).__AUTO_RPG_DEBUG__ = {
      getRenderSystem: () => renderSystem,
    };
  }
  (window as Window & { __AUTO_RPG_READY__?: boolean }).__AUTO_RPG_READY__ = true;

  // Игровой цикл
  app.ticker.add((ticker) => {
    if (levelManager.battleEnded) return;

    const deltaTime = uiManager.timeScale === 0
      ? 0
      : (ticker.deltaMS / 1000) * uiManager.timeScale;
    const currentTime = performance.now() / 1000;

    if (deltaTime > 0) {
      battleSystem.update(deltaTime, currentTime);
      levelManager.update();
    }
    renderSystem.update(deltaTime);
    updateSkillUI();
    updatePartyTab();
    nodeEditor.update();
    combatLogPanel.update();
    objectiveTracker.update();
    const endlessState = levelManager.getEndlessHudState();
    if (endlessState) endlessHud.update(endlessState);
    if (uiManager.currentEntityId) {
      uiManager.tickBattleScriptHighlights(uiManager.currentEntityId);
    }
  });

  async function goToTitle(): Promise<void> {
    uiManager.setScreen('title', null);
    const hasSavedProfile = roster.hasSavedProfile();
    const titleAction = await (edition ? edition.title(hasSavedProfile) : showTitleScreen(app, { hasSavedProfile }));

    if (isProfileResetAction(titleAction)) {
      if (edition) {
        nodeEditor.resetParty();
        planningScripts.clear();
        currentParty = [];
        currentNodeId = null;
      }
      roster.reset();
      scriptLibrary.reset();
      playerSettings.reset();
      uiManager.setTimeScale(playerSettings.getBattleSpeed(), false);
      endlessModeManager.reset();
      tooltipSystem.resetSeen();
      worldMap.reset();
    }

    if (titleAction === 'sandbox') return handleWorldMapSelection('sandbox');

    // The classic title can resolve automatically when a test has already opened a screen (F-9).
    if (!edition && (
      document.querySelector('[data-prep-threats="true"], [data-workshop-hero="true"], [data-workshop-tab]') ||
      document.getElementById('bottom-bar')?.classList.contains('battle-mode')
    )) return;
    await goToWorldMap();
  }

  boot?.remove();
  await goToTitle();
  console.log(`💡 ${getManualControlDebugCopy()}`);
}

function updatePartyTab() {
  for (const member of currentParty) {
    const entity = ecs.getEntity(member.entityId);
    if (!entity) continue;
    const health = ecs.getComponent<HealthComponent>(entity, 'health');
    if (health) uiManager.updatePartyMemberHP(member.entityId, health.current, health.max);
  }
}

function updateSkillUI() {
  const charId = uiManager.currentCharId;
  const entityId = uiManager.currentEntityId;
  if (!charId || !entityId) return;

  const entity = ecs.getEntity(entityId);
  if (!entity) return;

  if (charId === 'archer') {
    const cd = ecs.getComponent<CooldownComponent>(entity, 'cooldown');
    const stats = ecs.getComponent<StatsComponent>(entity, 'stats');
    if (cd && stats) {
      uiManager.updateSkillCooldown('basic_attack', cd.current, stats.attackCooldown);
    }
    const activeSkills = ecs.getComponent<ActiveSkillsComponent>(entity, 'activeSkills');
    if (!activeSkills) return;
    activeSkills.skills.forEach((skill) => {
      uiManager.updateSkillCooldown(skill.id, skill.currentCd, skill.cooldown);
    });
  } else {
    const skill = ecs.getComponent<SkillComponent>(entity, 'skill');
    const slotKey = uiManager.passiveSlotKey;
    if (skill && slotKey) {
      uiManager.updateSkillCooldown(slotKey, skill.currentCd, skill.cooldown);
    }
    const basicObsKey = uiManager.basicAttackObsSlotKey;
    if (basicObsKey) {
      const cd = ecs.getComponent<CooldownComponent>(entity, 'cooldown');
      const stats = ecs.getComponent<StatsComponent>(entity, 'stats');
      if (cd && stats) {
        uiManager.updateSkillCooldown(basicObsKey, cd.current, stats.attackCooldown);
      }
    }

    const activeSkills = ecs.getComponent<ActiveSkillsComponent>(entity, 'activeSkills');
    if (activeSkills) {
      activeSkills.skills.forEach((skill) => {
        uiManager.updateSkillCooldown(skill.id, skill.currentCd, skill.cooldown);
      });
    }
  }
}

init().catch(error => {
  console.error(error);
  if (!is3D || document.body.dataset.scene) return;
  const message = document.createElement('div');
  message.style.cssText = 'position:fixed;inset:0;display:grid;place-content:center;padding:36px;gap:18px;background:#091628;color:#fff4db';
  message.textContent = text('app.3d.failed');
  const classic = document.createElement('a');
  classic.href = '/';
  classic.style.color = '#7ce5cd';
  classic.textContent = text('app.3d.classic');
  message.appendChild(classic);
  document.body.replaceChildren(message);
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    void analyticsTracker.trackSessionEnd();
    app.ticker?.stop();
  } else {
    app.ticker?.start();
  }
});

window.addEventListener('beforeunload', () => {
  void analyticsTracker.trackSessionEnd();
});
