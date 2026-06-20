import { Application } from 'pixi.js';
import { ecs } from './core/ecs';
import { ActiveSkillsComponent, SkillComponent, CooldownComponent, StatsComponent, HealthComponent } from './core/components';
import { battleSystem } from './core/battleSystem';
import { scriptEngine } from './core/scriptEngine';
import { RenderSystem } from './render/renderSystem';
import { uiManager, PartyMemberInfo } from './ui/uiManager';
import { inputSystem } from './core/inputSystem';
import {
  getLevelEnemyCards,
  getLevelEnemyNames,
  getLevelObjectives,
  getLevelEnemySummary,
  isAutomationTutorialLocked,
  levelManager,
} from './core/levelManager';
import { nodeEditor } from './ui/nodeEditor';
import { showPreparationScreen } from './ui/preparationScreen';
import { worldMap } from './core/worldMap';
import { showWorldMap } from './ui/worldMapScreen';
import { narrativeManager } from './core/narrativeManager';
import { tooltipSystem } from './ui/tooltipSystem';
import { combatLog } from './core/combatLog';
import { combatLogPanel } from './ui/combatLogPanel';
import { showSandboxScreen } from './ui/sandboxScreen';
import { scriptLibrary } from './core/scriptLibrary';
import { playerSettings } from './core/playerSettings';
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

const app = new Application();

let renderSystem: RenderSystem;
let currentParty: PartyMemberInfo[] = [];
let pendingAutoMode = false;
let battleAutomationLocked = false;

function getAutomationLockReason(levelId: number): string {
  if (levelId === 1) {
    return 'Первые два боя проходят вручную: почувствуй цену фокуса и тайминга. Скрипты откроются после лагеря лекаря.';
  }
  return 'Сначала выбери Лекаря целью: нажми Tab или кликни по Лекарю, чтобы вся команда била его. После этой победы откроются скрипты и авто-режим.';
}

async function init() {
  await app.init({
    resizeTo: window,
    backgroundColor: 0x222222,
    antialias: true
  });

  const gameContainer = document.getElementById('game-container');
  if (gameContainer) {
    gameContainer.appendChild(app.canvas);
  }

  renderSystem = new RenderSystem(app);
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
  inputSystem.init(app.canvas, '');

  // Подсказка при первой смерти союзника
  battleSystem.onAllyDefeated = () => tooltipSystem.show(
    'first_death',
    'Потерял союзника! На экране подготовки можно дать Лекарю скрипт лечения.',
  );

  // Когда кликают по союзнику — переключаем UI на его скрипт и навыки
  inputSystem.onAllySelected = (entityId) => {
    const charId = levelManager.getCharIdForEntity(entityId);
    if (!charId) return;
    inputSystem.setSelectedEntity(entityId);
    renderSystem.selectedAllyId = entityId;
    nodeEditor.selectCharacterByEntityId(entityId);
    uiManager.switchToCharacter(charId, entityId);
    if (battleAutomationLocked) {
      uiManager.setBattleScriptLockedState(getAutomationLockReason(levelManager.currentLevel));
    } else {
      uiManager.setScriptPanelContent(nodeEditor.getScriptForChar(charId), charId);
    }
  };

  // Клик по слоту пассивного скилла (Фрея/Эйтан) — ручная активация
  uiManager.onPassiveSkillActivate = (entityId) => battleSystem.activateEntitySkill(entityId);

  // Клик по активному слоту — запуск древесного/активного навыка выбранного героя
  uiManager.onActiveSkillActivate = (entityId, skillIndex) => battleSystem.activateSkill(entityId, skillIndex);

  // Клик по слоту базовой атаки (Лира) — ручная атака
  uiManager.onBasicAttack = (entityId) => battleSystem.triggerBasicAttack(entityId);

  // Клик по союзнику в вкладке E — то же что клик на поле
  uiManager.onPartyMemberSelected = (entityId) => inputSystem.onAllySelected?.(entityId);

  // Инициализируем нодовый редактор
  nodeEditor.init();
  combatLogPanel.init();

  let currentNodeId: string | null = null;

  async function startNodeWithPrep(nodeId: string) {
    levelManager.configureSandbox(false);
    currentNodeId = nodeId;
    const node = worldMap.getNodeById(nodeId)!;
    uiManager.setScreen('preparation', node.levelId);
    const currentScripts = nodeEditor.getCharScripts();
    for (const [charId, rules] of currentScripts) scriptLibrary.ensureCharacter(charId, rules);
    const scripts = new Map([...currentScripts.keys()].map(charId => [charId, scriptLibrary.getActiveRules(charId)]));
    const result = await showPreparationScreen({
      levelId: node.levelId,
      scripts,
      missionName: node.name,
      missionEnemies: node.levelId === 999 ? node.enemies : getLevelEnemySummary(node.levelId),
      enemyCards: getLevelEnemyCards(node.levelId),
      objectives: getLevelObjectives(node.levelId),
      automationUnlocked: !isAutomationTutorialLocked(node.levelId, roster.isAutomationUnlocked()),
      defaultAutoMode: roster.isAutomationUnlocked(),
      automationLockReason: getAutomationLockReason(node.levelId),
      openWorkshop: async (workshopOptions) => {
        uiManager.setScreen('workshop', node.levelId);
        await showWorkshopScreen({
          closeLabel: '← К подготовке',
          initialSection: workshopOptions?.initialSection,
          initialCharId: workshopOptions?.initialCharId,
        });
        uiManager.setScreen('preparation', node.levelId);
      },
    });
    if (result.cancelled) { await goToWorldMap(); return; }
    nodeEditor.setEnemyNames(getLevelEnemyNames(node.levelId));
    nodeEditor.setCharScripts(result.scripts);
    for (const [charId, rules] of result.scripts) scriptLibrary.updateActiveRules(charId, rules);
    pendingAutoMode = result.autoMode;
    if (node.levelId === 999) {
      levelManager.loadEndlessRun(result.selectedCharIds, node.name, nodeId);
      return;
    }
    await narrativeManager.playEvent(nodeId, 'before_level');
    levelManager.loadLevel(node.levelId, result.selectedCharIds, node.name, nodeId);
  }

  async function goToWorldMap() {
    uiManager.setScreen('world_map', null);
    const selection = await showWorldMap();
    await handleWorldMapSelection(selection);
  }

  async function handleWorldMapSelection(selection: string | 'sandbox' | 'workshop') {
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
      levelManager.loadLevel(config.enemySetup, config.selectedCharIds, 'Тест-стенд', '');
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
    onBeforeLoad: () => {
      renderSystem.reset();
      uiManager.resetAllCooldowns();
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
      uiManager.setScreen('battle', levelManager.currentLevel);
      currentParty = party;
      nodeEditor.setEnemyNames(getLevelEnemyNames(levelManager.currentLevel));
      nodeEditor.setParty(party);
      nodeEditor.setReadOnly(true);
      uiManager.initPartyTab(party);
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
          if (!window.confirm('Выйти из боя? Прогресс не сохранится.')) return;
          levelManager.abortBattle();
          await goToWorldMap();
        },
        () => {
          if (levelManager.battleEnded) return;
          if (!window.confirm('Начать уровень заново?')) return;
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

      if (primary) {
        if (battleAutomationLocked) {
          uiManager.setBattleScriptLockedState(getAutomationLockReason(levelManager.currentLevel));
        } else {
          uiManager.setScriptPanelContent(nodeEditor.getScriptForChar(primary.charId), primary.charId);
        }
      }

      const endlessState = levelManager.getEndlessHudState();
      if (endlessState) endlessHud.show(endlessState);

      if (levelManager.currentLevel === 1 && !pendingAutoMode && battleAutomationLocked) {
        tooltipSystem.show(
          'first_battle',
          'Нажми [Пробел] для атаки. [Tab] — сменить цель, [1][2] — скиллы.',
        );
      } else if (levelManager.currentLevel === 2 && !pendingAutoMode && battleAutomationLocked) {
        tooltipSystem.show(
          'healer_unlock',
          'Нажми Tab или кликни по Лекарю, чтобы вся команда била его.',
        );
      }
    },
    onNextLevel: (_levelId) => {
      if (currentNodeId) {
        worldMap.markCompleted(currentNodeId);
      }
      goToWorldMap().catch(console.error);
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
    if (uiManager.timeScale === 0 || levelManager.battleEnded) return;

    const deltaTime = (ticker.deltaMS / 1000) * uiManager.timeScale;
    const currentTime = performance.now() / 1000;

    battleSystem.update(deltaTime, currentTime);
    levelManager.update();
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

  // Титул — первый экран; карта не инициализируется до выбора в титуле (F-9)
  uiManager.setScreen('title', null);
  const titleAction = await showTitleScreen(app, {
    hasSavedProfile: roster.hasSavedProfile(),
  });

  if (isProfileResetAction(titleAction)) {
    roster.reset();
    scriptLibrary.reset();
    playerSettings.reset();
    uiManager.setTimeScale(playerSettings.getBattleSpeed(), false);
    endlessModeManager.reset();
    tooltipSystem.resetSeen();
    worldMap.reset();
  }

  if (titleAction === 'sandbox') {
    // Напрямую обрабатываем sandbox через тот же путь, что и выбор на карте мира.
    // Старый вариант (click по кнопке Тест-стенд) не работал: тайтл-оверлей уже удалён
    // к этому моменту, кнопка не найдена, клик — no-op.
    await handleWorldMapSelection('sandbox');
    return;
  }

  // Титул мог авторезолвиться через MutationObserver, если тест программно открыл
  // мастерскую/подготовку до завершения init(). В этом случае не рендерить карту мира
  // поверх уже активного экрана — она перехватит клики (F-9, регрессия sprint31).
  const screenAlreadyActive =
    document.querySelector('[data-prep-threats="true"]') !== null ||
    document.querySelector('[data-workshop-hero="true"], [data-workshop-tab]') !== null ||
    document.getElementById('bottom-bar')?.classList.contains('battle-mode') === true;

  if (!screenAlreadyActive) {
    await goToWorldMap();
  }

  console.log('💡 Tab / клик — цель | клик по союзнику — выбор | 1 — Точный выстрел | 2 — Залп');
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

init().catch(console.error);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    void analyticsTracker.trackSessionEnd();
    app.ticker.stop();
  } else {
    app.ticker.start();
  }
});

window.addEventListener('beforeunload', () => {
  void analyticsTracker.trackSessionEnd();
});
