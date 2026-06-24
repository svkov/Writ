import { ecs } from '../core/ecs';
import { FactionComponent, NameComponent, TransformComponent } from '../core/components';
import { CHARACTER_DEFS, roster } from '../core/roster';
import type { LevelEnemyCard } from '../core/levelManager';
import type { LevelObjective } from '../core/combatStats';
import {
  getRuleConditions,
  getRuleLabel,
  isPriorityScript,
  normalizeCharacterScript,
} from '../core/scriptEngine';
import type {
  CharacterScript,
  CharacterScriptInput,
  Rule,
  TargetPriorityRule,
} from '../core/scriptEngine';
import {
  appendActionControls,
  appendConditionControls,
  appendRuleAnalyzerFeedback,
  createEditablePriorityList,
  createRuleArbitrationNote,
} from './scriptEditorControls';
import { createThreatCard } from './prepSharedControls';
import { RULE_TEMPLATES, createTemplateScript } from '../core/ruleTemplates';
import type { RuleTemplateId } from '../core/ruleTemplates';
import type { PrepPartyCard } from './uiManager';
import { uiManager } from './uiManager';
import { isSkillReadyUseSkillRule } from '../core/scriptRuleAnalyzer';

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
  enemyCards?: LevelEnemyCard[];
  objectives?: LevelObjective[];
  automationUnlocked?: boolean;
  defaultAutoMode?: boolean;
  automationLockReason?: string;
  initialSelectedCharIds?: string[];
  getEnemyCardForEntity?: (entityId: string) => LevelEnemyCard | null;
  onSelectionChanged?: (selectedCharIds: string[]) => void;
  onFocusCharacter?: (charId: string) => void;
  getScriptForChar?: (charId: string) => CharacterScriptInput;
  updateScriptForChar?: (charId: string, script: CharacterScript) => void;
  openWorkshop?: (options?: ArenaPrepWorkshopOptions) => Promise<void>;
}

const BTN = (extra = '') =>
  `border:none;cursor:pointer;border-radius:10px;font-weight:bold;font-size:12px;padding:9px 12px;${extra}`;
const COMPACT_SELECT = 'background:#111722;color:#d7e5f5;border:1px solid #39516d;border-radius:7px;padding:7px 8px;font-size:12px;min-width:126px;';
const COMPACT_SMALL_BTN = (extra = '') =>
  `border:none;cursor:pointer;border-radius:7px;font-weight:bold;font-size:11px;padding:5px 8px;${extra}`;

let arenaPrepPriorityCounter = 0;

function setsEqual<T>(a: Set<T>, b: Set<T>): boolean {
  if (a.size !== b.size) return false;
  for (const item of a) if (!b.has(item)) return false;
  return true;
}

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

function getEquipmentSummary(charId: string): string {
  const equipped = roster.getEquippedItems(charId);
  if (equipped.length === 0) return 'Без экипировки';
  return equipped.map(item => item.name).join(' · ');
}

function createEmptyPriorityScript(rules: CharacterScript['rules'] = []): CharacterScript {
  return {
    version: 2,
    targetPriorities: [
      { id: `prep_priority_${++arenaPrepPriorityCounter}`, enabled: true, selector: { type: 'target_priority', value: 'any' } },
    ],
    rules: [...rules],
  };
}

function createGuidedSkillRule(): Rule {
  return {
    id: `prep_rule_${++arenaPrepPriorityCounter}`,
    enabled: true,
    condition: { subject: 'current_enemy', predicate: 'exists', param: null },
    action: { type: 'attack', param: null },
  };
}

function scriptHasSkillAutomationRule(script: CharacterScript): boolean {
  return script.rules.some(isSkillReadyUseSkillRule);
}

function isClassPriority(priority: TargetPriorityRule | undefined, characterClass: string): boolean {
  return !!priority && priority.enabled && priority.selector.type === 'enemy_class' && priority.selector.value === characterClass;
}

function hasSupportPriorityFirst(script: CharacterScript): boolean {
  return isPriorityScript(script) && isClassPriority(script.targetPriorities[0], 'support');
}

function ensureGuidedPriorityOrder(priorities: TargetPriorityRule[], makePriorityId: () => string) {
  const support = priorities.find(priority => isClassPriority(priority, 'support')) ?? {
    id: makePriorityId(),
    enabled: true,
    label: 'P1: Лекарь',
    selector: { type: 'enemy_class' as const, value: 'support' as const },
  };
  support.enabled = true;
  support.label = 'P1: Лекарь';

  const withoutSupport = priorities.filter(priority => priority !== support && !isClassPriority(priority, 'support'));
  let warriorIndex = withoutSupport.findIndex(priority => isClassPriority(priority, 'warrior'));
  if (warriorIndex === -1) {
    withoutSupport.unshift({
      id: makePriorityId(),
      enabled: true,
      label: 'P2: Громила',
      selector: { type: 'enemy_class', value: 'warrior' },
    });
    warriorIndex = 0;
  } else {
    withoutSupport[warriorIndex].label = 'P2: Громила';
  }

  withoutSupport.splice(warriorIndex, 0, support);
  const hasAnyFallback = withoutSupport.some(priority =>
    priority.selector.type === 'target_priority' && priority.selector.value === 'any',
  );
  if (!hasAnyFallback) {
    withoutSupport.push({
      id: makePriorityId(),
      enabled: true,
      selector: { type: 'target_priority', value: 'any' },
    });
  }

  withoutSupport.forEach((priority, index) => {
    if (isClassPriority(priority, 'support')) priority.label = `P${index + 1}: Лекарь`;
    else if (isClassPriority(priority, 'warrior')) priority.label = `P${index + 1}: Громила`;
    else if (priority.selector.type === 'target_priority' && priority.selector.value === 'any') {
      priority.label = `P${index + 1}: любой враг`;
    }
  });

  priorities.splice(0, priorities.length, ...withoutSupport);
}

function isHealerEnemyCard(enemy: LevelEnemyCard): boolean {
  return enemy.characterClass === 'support' || enemy.name.includes('Лекарь') || enemy.roleLabel.toLowerCase().includes('леч');
}

function isBruteEnemyCard(enemy: LevelEnemyCard): boolean {
  return enemy.characterClass === 'warrior' || enemy.name.includes('Громила');
}

export function showArenaPrepScreen(options: ArenaPrepScreenOptions): Promise<ArenaPrepResult> {
  return new Promise<ArenaPrepResult>((resolve) => {
    const {
      levelId,
      missionName,
      missionEnemies = '?',
      enemyCards = [],
      objectives = [],
      automationUnlocked = true,
      defaultAutoMode = true,
      automationLockReason = 'Сначала пройди бой вручную.',
      initialSelectedCharIds,
      getEnemyCardForEntity,
      onSelectionChanged,
      onFocusCharacter,
      getScriptForChar,
      updateScriptForChar,
      openWorkshop,
    } = options;

    const syncUnlocked = () => roster.getUnlocked();
    const initialUnlocked = syncUnlocked();
    const selectedIds = new Set(
      (initialSelectedCharIds?.length ? initialSelectedCharIds : initialUnlocked.map(char => char.id))
        .filter(charId => initialUnlocked.some(char => char.id === charId)),
    );
    if (selectedIds.size === 0 && initialUnlocked[0]) {
      selectedIds.add(initialUnlocked[0].id);
    }

    let focusedCharId = [...selectedIds][0] ?? initialUnlocked[0]?.id ?? 'archer';
    let autoMode = automationUnlocked ? defaultAutoMode : false;
    let pinnedEnemyId: string | null = null;
    let prevSelectedIds: Set<string> = new Set(selectedIds);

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
      if (!force && setsEqual(prevSelectedIds, selectedIds)) return;
      prevSelectedIds = new Set(selectedIds);
      // Состав меняется → levelManager.loadLevel пере-загрузит ECS; старый entityId больше не валиден.
      pinnedEnemyId = null;
      onSelectionChanged?.([...selectedIds]);
    };

    const persistScript = (charId: string, script: CharacterScript) => {
      updateScriptForChar?.(charId, script);
      render();
    };

    const buildPartyCards = (unlockedStates: ReturnType<typeof syncUnlocked>): PrepPartyCard[] => {
      const cards: PrepPartyCard[] = [];
      for (const def of CHARACTER_DEFS) {
        const state = roster.getState(def.id);
        const isUnlocked = unlockedStates.some(char => char.id === def.id);
        const isSelected = selectedIds.has(def.id);
        const isFocused = focusedCharId === def.id;
        const effectiveStats = isUnlocked ? roster.getEffectiveStats(def.id) : null;
        const lockedText = def.recruitCost
          ? `Нанимается в Мастерской за ${def.recruitCost} эсс.`
          : `Открывается после ур. ${def.unlockAfterLevel}.`;

        cards.push({
          charId: def.id,
          name: def.name,
          characterClass: def.characterClass,
          level: state?.level ?? 1,
          stats: effectiveStats
            ? { maxHp: effectiveStats.maxHp, atk: effectiveStats.atk, def: effectiveStats.def }
            : { maxHp: def.baseHp, atk: def.baseAtk, def: def.baseDef },
          passiveName: def.passiveName,
          unlocked: isUnlocked,
          selected: isSelected,
          focused: isFocused,
          lockedText: isUnlocked ? undefined : lockedText,
        });
      }
      return cards;
    };

    const handlePartyCardClick = (charId: string, unlocked: boolean) => {
      if (!unlocked) return;
      // Toggle состава (Sprint 42 C): повторный клик по выбранному герою убирает
      // его из отряда, если после удаления останется хотя бы один (size > 1).
      // Клик по невыбранному — добавляет. focusedCharId всегда обновляется на
      // кликнутого, если он остался в составе; иначе на любого оставшегося.
      if (selectedIds.has(charId)) {
        if (selectedIds.size > 1) {
          selectedIds.delete(charId);
        }
      } else {
        selectedIds.add(charId);
      }
      if (selectedIds.has(charId)) {
        focusedCharId = charId;
      } else {
        focusedCharId = [...selectedIds][0] ?? focusedCharId;
      }
      onFocusCharacter?.(focusedCharId);
      render();
      notifySelectionChanged();
    };

    const renderHeroInspector = (): HTMLElement => {
      const section = document.createElement('section');
      const inspectorMode = autoMode && automationUnlocked ? 'auto' : 'manual';
      section.dataset.heroScriptInspector = focusedCharId;
      section.dataset.prepInspectorMode = inspectorMode;
      section.style.cssText = 'padding:14px 16px;border-radius:16px;background:rgba(8,12,18,0.94);border:1px solid rgba(127,188,255,0.5);box-shadow:0 14px 40px rgba(0,0,0,0.32);';

      const def = roster.getDef(focusedCharId);
      const state = roster.getState(focusedCharId);
      const stats = roster.getEffectiveStats(focusedCharId);
      if (!def || !state || !stats) {
        section.textContent = 'Выбери доступного героя.';
        return section;
      }

      const script = normalizeCharacterScript(getScriptForChar?.(focusedCharId) ?? []);
      const enemyNames = enemyCards.map(enemy => enemy.name);
      const skillLessonActive = automationUnlocked && !roster.hasSeenSkillAutomationLesson();
      const supportEnemy = enemyCards.find(isHealerEnemyCard) ?? (
        missionEnemies.includes('Лекарь')
          ? { name: 'Лекарь', roleLabel: 'Лечит', summary: 'Возвращает здоровье союзникам.' }
          : undefined
      );
      const warriorEnemy = enemyCards.find(isBruteEnemyCard) ?? (
        missionEnemies.includes('Громила')
          ? { name: 'Громила', roleLabel: 'Крепкий фронт', summary: 'Давит фронт и забирает время героя.' }
          : undefined
      );
      const priorityLessonActive = automationUnlocked && !skillLessonActive && isPriorityScript(script) && !!supportEnemy && !!warriorEnemy;
      const title = document.createElement('div');
      title.style.cssText = 'display:flex;justify-content:space-between;gap:10px;align-items:flex-start;';
      title.innerHTML = `
        <div>
          <div style="font-size:11px;letter-spacing:.08em;color:#8fd3ff;font-weight:bold;">НАСТРОЙКА ГЕРОЯ</div>
          <div style="font-size:19px;font-weight:bold;margin-top:4px;">${def.name}</div>
          <div style="font-size:11px;color:#8ea6c4;margin-top:2px;">${def.characterClass.toUpperCase()} · ур. ${state.level}</div>
        </div>
        <div style="font-size:11px;color:#d7e5f5;text-align:right;line-height:1.45;">HP ${Math.round(stats.maxHp)}<br>ATK ${Math.round(stats.atk * 10) / 10}<br>DEF ${Math.round(stats.def * 10) / 10}</div>
      `;
      section.appendChild(title);

      const equip = document.createElement('div');
      equip.style.cssText = 'font-size:12px;color:#c8d7ea;line-height:1.5;margin-top:10px;';
      equip.textContent = `Экипировка: ${getEquipmentSummary(focusedCharId)}`;
      section.appendChild(equip);

      const passive = document.createElement('div');
      passive.style.cssText = 'font-size:12px;color:#d3dfef;line-height:1.5;margin-top:6px;';
      passive.innerHTML = `<strong style="color:#8fd3ff;">${def.passiveName}:</strong> ${def.passiveDesc}`;
      section.appendChild(passive);

      if (inspectorMode !== 'auto') {
        const manualNote = document.createElement('div');
        manualNote.style.cssText = 'margin-top:12px;font-size:11px;color:#8ea6c4;line-height:1.5;';
        manualNote.textContent = automationUnlocked
          ? 'Переключи режим на «⚡ Скрипты», чтобы открыть приоритеты целей, правила и шаблоны.'
          : (automationLockReason || 'Скрипты откроются после ручного обучения.');
        section.appendChild(manualNote);
        return section;
      }

      if (skillLessonActive) {
        const lesson = document.createElement('div');
        lesson.dataset.skillAutomationLesson = 'true';
        lesson.style.cssText = 'margin-top:12px;padding:10px 11px;border-radius:11px;background:#10243a;border:1px solid #2f8cff;color:#d7eaff;font-size:12px;line-height:1.45;';
        lesson.innerHTML = `
          <div style="font-size:10px;font-weight:bold;letter-spacing:.08em;color:#8fd3ff;margin-bottom:4px;">ПЕРВАЯ АВТОМАТИЗАЦИЯ</div>
          <div>Собери правило: <strong>если скилл готов</strong> → <strong>использовать этот скилл</strong>. Подсказка ниже предложит вторую половину.</div>
        `;
        section.appendChild(lesson);
      }

      if (priorityLessonActive) {
        const lesson = document.createElement('div');
        lesson.dataset.targetPriorityLesson = hasSupportPriorityFirst(script) ? 'complete' : 'active';
        lesson.style.cssText = 'margin-top:12px;padding:10px 11px;border-radius:11px;background:#10243a;border:1px solid #2f8cff;color:#d7eaff;font-size:12px;line-height:1.45;';
        const supportName = supportEnemy.name.replace(/\s+×\d+$/, '');
        const warriorName = warriorEnemy.name.replace(/\s+×\d+$/, '');
        lesson.innerHTML = `
          <div style="font-size:10px;font-weight:bold;letter-spacing:.08em;color:#8fd3ff;margin-bottom:4px;">ПРИОРИТЕТ АТАКИ</div>
          <div><strong>${supportName}</strong> — ${supportEnemy.roleLabel.toLowerCase()}: ${supportEnemy.summary}</div>
          <div style="margin-top:5px;color:#bcd1ea;">Ожидаемая цель: сначала ${supportName}, потом ${warriorName}. Поэтому ${supportName} должен стоять выше ${warriorName} в P-списке.</div>
        `;
        if (!hasSupportPriorityFirst(script) && isPriorityScript(script)) {
          const addPriority = document.createElement('button');
          addPriority.dataset.guidedAddHealerPriority = focusedCharId;
          addPriority.textContent = 'Добавить Лекаря выше Громилы';
          addPriority.style.cssText = BTN('background:#2f8cff;color:#fff;margin-top:8px;');
          addPriority.addEventListener('click', () => {
            ensureGuidedPriorityOrder(script.targetPriorities, () => `prep_priority_${++arenaPrepPriorityCounter}`);
            persistScript(focusedCharId, script);
          });
          lesson.appendChild(addPriority);
        }
        section.appendChild(lesson);
      }

      const priorityTitle = document.createElement('div');
      priorityTitle.style.cssText = 'font-size:10px;font-weight:bold;letter-spacing:.08em;color:#8fd3ff;margin-top:12px;margin-bottom:7px;';
      priorityTitle.textContent = 'ПРИОРИТЕТЫ ЦЕЛЕЙ';
      section.appendChild(priorityTitle);

      if (!isPriorityScript(script)) {
        const legacy = document.createElement('div');
        legacy.style.cssText = 'padding:10px;border-radius:10px;background:#251f16;border:1px solid #6d5729;color:#e8dcc0;font-size:12px;line-height:1.5;';
        legacy.textContent = 'У героя старый пресет. Включи P1/P2, чтобы редактировать приоритеты прямо здесь.';
        section.appendChild(legacy);
        if (updateScriptForChar) {
          const convert = document.createElement('button');
          convert.dataset.prepEnablePriority = focusedCharId;
          convert.textContent = 'Включить P1/P2';
          convert.style.cssText = BTN('background:#c6922b;color:#1f1606;margin-top:8px;');
          convert.addEventListener('click', () => persistScript(focusedCharId, createEmptyPriorityScript(script.rules)));
          section.appendChild(convert);
        }
      } else {
        const list = createEditablePriorityList({
          priorities: script.targetPriorities,
          enemyNames,
          mode: 'compact',
          disabled: !updateScriptForChar,
          makePriorityId: () => `prep_priority_${++arenaPrepPriorityCounter}`,
          onChange: () => persistScript(focusedCharId, script),
        });
        list.querySelector<HTMLElement>('[data-prep-add-priority]')?.setAttribute('data-prep-add-priority', focusedCharId);
        section.appendChild(list);
      }

      const ruleTitle = document.createElement('div');
      ruleTitle.style.cssText = 'font-size:10px;font-weight:bold;letter-spacing:.08em;color:#8fd3ff;margin-top:12px;margin-bottom:7px;';
      ruleTitle.textContent = 'ПРАВИЛА';
      section.appendChild(ruleTitle);

      if (updateScriptForChar && isPriorityScript(script)) {
        const list = document.createElement('div');
        list.style.cssText = 'display:flex;flex-direction:column;gap:7px;';
        const rules = script.rules;

        if (rules.length === 0 && skillLessonActive) {
          rules.push(createGuidedSkillRule());
        }

        rules.slice(0, 3).forEach((rule, index) => {
          const row = document.createElement('div');
          row.className = 'rule-row action-rule-card';
          row.dataset.ruleId = rule.id;
          row.dataset.prepRule = String(index + 1);
          row.dataset.actionCard = String(index + 1);
          row.style.cssText = 'display:flex;align-items:center;gap:5px;flex-wrap:wrap;padding:9px;border-radius:12px;background:#111722;border:1px solid #2e4360;box-shadow:0 8px 18px rgba(0,0,0,0.16);';

          const num = document.createElement('span');
          num.style.cssText = 'flex-basis:100%;color:#8fd3ff;font-size:10px;font-weight:bold;letter-spacing:.08em;';
          num.textContent = `КАРТОЧКА ДЕЙСТВИЯ ${index + 1}`;
          row.appendChild(num);

          const conditions = getRuleConditions(rule);
          conditions.forEach((condition, conditionIndex) => {
            const conditionRow = document.createElement('div');
            conditionRow.style.cssText = 'display:flex;align-items:center;gap:5px;flex-wrap:wrap;' +
              (conditionIndex > 0 ? 'flex-basis:100%;margin-left:19px;' : '');

            const ifLabel = document.createElement('span');
            ifLabel.textContent = conditionIndex === 0 ? 'ЕСЛИ' : 'И';
            ifLabel.style.cssText = 'color:#5b8db8;font-size:10px;font-weight:bold;letter-spacing:.05em;';
            conditionRow.appendChild(ifLabel);

            appendConditionControls(conditionRow, {
              rule,
              conditionIndex,
              condition,
              charId: focusedCharId,
              selectStyle: COMPACT_SELECT,
              lockedSkillTitle: 'Навык больше не доступен для этого персонажа',
              onChange: ({ rerender: shouldRerender } = {}) => {
                updateScriptForChar(focusedCharId, script);
                void shouldRerender;
                render();
              },
            });

            if (conditionIndex > 0) {
              const removeBtn = document.createElement('button');
              removeBtn.textContent = '−';
              removeBtn.style.cssText = COMPACT_SMALL_BTN('background:#5c2530;color:#fff;');
              removeBtn.addEventListener('click', () => {
                const nextConditions = getRuleConditions(rule).filter((_, candidateIndex) => candidateIndex !== conditionIndex);
                rule.condition = nextConditions[0];
                rule.conditions = nextConditions.length > 1 ? nextConditions : undefined;
                persistScript(focusedCharId, script);
              });
              conditionRow.appendChild(removeBtn);
            }
            row.appendChild(conditionRow);
          });

          if (conditions.length < 2) {
            const addCondition = document.createElement('button');
            addCondition.textContent = '+ Условие';
            addCondition.style.cssText = COMPACT_SMALL_BTN('background:#25364a;color:#8ab4d8;');
            addCondition.addEventListener('click', () => {
              rule.conditions = [...getRuleConditions(rule), { subject: 'current_enemy', predicate: 'exists', param: null }];
              persistScript(focusedCharId, script);
            });
            row.appendChild(addCondition);
          }

          const arrow = document.createElement('span');
          arrow.style.cssText = 'color:#3498db;font-size:13px;';
          arrow.textContent = '→';
          row.appendChild(arrow);

          const toLabel = document.createElement('span');
          toLabel.textContent = 'ТО';
          toLabel.style.cssText = 'color:#5baa7a;font-size:10px;font-weight:bold;letter-spacing:.05em;';
          row.appendChild(toLabel);

          appendActionControls(row, {
            rule,
            charId: focusedCharId,
            enemyNames,
            priorityMode: true,
            selectStyle: COMPACT_SELECT,
            lockedSkillTitle: 'Навык больше не доступен для этого персонажа',
            onChange: ({ rerender: shouldRerender } = {}) => {
              updateScriptForChar(focusedCharId, script);
              void shouldRerender;
              render();
            },
          });

          appendRuleAnalyzerFeedback(row, {
            rule,
            charId: focusedCharId,
            compact: true,
            onChange: ({ rerender: shouldRerender } = {}) => {
              updateScriptForChar(focusedCharId, script);
              if (skillLessonActive && scriptHasSkillAutomationRule(script)) {
                roster.markSkillAutomationLessonSeen();
              }
              if (shouldRerender) render();
            },
          });

          if (!skillLessonActive || rules.length > 1) {
            const deleteBtn = document.createElement('button');
            deleteBtn.textContent = '✕';
            deleteBtn.style.cssText = COMPACT_SMALL_BTN('background:#7d2c2c;color:#fff;');
            deleteBtn.addEventListener('click', () => {
              rules.splice(index, 1);
              persistScript(focusedCharId, script);
            });
            row.appendChild(deleteBtn);
          }

          list.appendChild(row);
        });

        list.appendChild(createRuleArbitrationNote(true));

        if (!skillLessonActive && rules.length < 3) {
          const addRule = document.createElement('button');
          addRule.dataset.prepAddRule = focusedCharId;
          addRule.textContent = '+ Добавить правило';
          addRule.style.cssText = BTN('background:#213752;color:#cfe7ff;border:1px dashed #43617f;padding:8px 10px;');
          addRule.addEventListener('click', () => {
            rules.push(createGuidedSkillRule());
            persistScript(focusedCharId, script);
          });
          list.appendChild(addRule);
        }

        section.appendChild(list);
      } else {
        const rules = script.rules.slice(0, 3);
        if (rules.length === 0) {
          const empty = document.createElement('div');
          empty.style.cssText = 'font-size:12px;color:#8ea6c4;line-height:1.45;';
          empty.textContent = 'Правил пока нет. Полный список открыт во вкладке W.';
          section.appendChild(empty);
        } else {
          rules.forEach((rule, index) => {
            const row = document.createElement('div');
            row.style.cssText = 'padding:7px 9px;border-radius:8px;background:#111722;border:1px solid #26384f;color:#d7e5f5;font-size:12px;line-height:1.4;margin-top:5px;';
            row.textContent = `${index + 1}. ${getRuleLabel(rule, focusedCharId)}`;
            section.appendChild(row);
          });
        }
      }

      if (!skillLessonActive) {
        const advanced = document.createElement('details');
        advanced.dataset.advancedSequence = 'true';
        advanced.style.cssText = 'margin-top:10px;padding:9px 10px;border-radius:10px;background:#101722;border:1px solid #26384f;color:#c8d7ea;font-size:11px;line-height:1.5;';
        const summary = document.createElement('summary');
        summary.textContent = 'Продвинутые последовательности';
        summary.style.cssText = 'cursor:pointer;color:#8ea6c4;font-weight:bold;';
        advanced.appendChild(summary);

        const text = document.createElement('div');
        text.style.cssText = 'margin-top:7px;';
        text.textContent = 'Обычный путь — независимые карточки выше. Если нужен точный порядок строк или совместимость старых switch-target правил, открой список правил во вкладке W.';
        advanced.appendChild(text);

        const openAdvanced = document.createElement('button');
        openAdvanced.dataset.openAdvancedSequence = focusedCharId;
        openAdvanced.textContent = 'Открыть список W';
        openAdvanced.style.cssText = BTN('background:#1d2531;color:#bdd0e8;border:1px solid #324a66;margin-top:8px;font-size:11px;padding:7px 10px;');
        openAdvanced.addEventListener('click', () => uiManager.switchTab('script'));
        advanced.appendChild(openAdvanced);
        section.appendChild(advanced);
      }

      if (skillLessonActive) {
        const templateHint = document.createElement('div');
        templateHint.dataset.prepTemplatesHidden = 'first-skill-lesson';
        templateHint.style.cssText = 'font-size:11px;color:#8ea6c4;line-height:1.5;margin-top:8px;';
        templateHint.textContent = 'Готовые шаблоны останутся в библиотеке, но первый авто-успех собирается вручную.';
        section.appendChild(templateHint);
      } else {
        const templatesTitle = document.createElement('div');
        templatesTitle.style.cssText = 'font-size:10px;font-weight:bold;letter-spacing:.08em;color:#8fd3ff;margin-top:14px;margin-bottom:7px;';
        templatesTitle.textContent = 'ШАБЛОНЫ СКРИПТОВ';
        section.appendChild(templatesTitle);

        const templateRow = document.createElement('div');
        templateRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;';
        for (const template of RULE_TEMPLATES) {
          const button = document.createElement('button');
          button.dataset.prepTemplate = template.id;
          button.textContent = template.name;
          button.title = template.description;
          button.style.cssText = BTN('background:#213752;color:#cfe7ff;border:1px solid #43617f;padding:8px 10px;');
          button.addEventListener('click', () => {
            const newScript = createTemplateScript(template.id as RuleTemplateId, focusedCharId, () => `prep_priority_${++arenaPrepPriorityCounter}`);
            persistScript(focusedCharId, newScript);
          });
          templateRow.appendChild(button);
        }
        section.appendChild(templateRow);
      }

      return section;
    };

    const render = () => {
      const unlockedStates = syncUnlocked();
      if (!unlockedStates.some(char => char.id === focusedCharId)) {
        focusedCharId = [...selectedIds][0] ?? unlockedStates[0]?.id ?? 'archer';
      }
      if (!selectedIds.has(focusedCharId)) {
        focusedCharId = [...selectedIds][0] ?? unlockedStates[0]?.id ?? focusedCharId;
      }

      // Состав отряда — в нижнюю панель E — Отряд (через uiManager.fillPartyTabForPrep).
      // Импортируем лениво, чтобы не плодить цикл на старте модуля.
      const flow = getRightFlow();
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
      uiManager.fillPartyTabForPrep(buildPartyCards(unlockedStates), {
        onCardClick: handlePartyCardClick,
      });

      if (!flow) return;

      const header = document.createElement('section');
      header.style.cssText = 'padding:12px 14px;border-radius:14px;background:rgba(9,12,18,0.92);border:1px solid rgba(91,141,184,0.42);';

      const topRow = document.createElement('div');
      topRow.style.cssText = 'display:flex;justify-content:space-between;gap:8px;align-items:flex-start;';

      const titleWrap = document.createElement('div');
      titleWrap.innerHTML = `
        <div style="font-size:10px;letter-spacing:.08em;color:#8fd3ff;font-weight:bold;">АРЕНА: ПЛАНИРОВАНИЕ</div>
        <div style="font-size:18px;font-weight:bold;margin-top:3px;">${missionName ?? `Уровень ${levelId}`}</div>
        <div style="font-size:11px;color:#9db1cb;line-height:1.5;margin-top:4px;">Состав во вкладке <strong>E — Отряд</strong>. Клик по союзнику — тактика здесь.</div>
      `;
      topRow.appendChild(titleWrap);

      const backBtn = document.createElement('button');
      backBtn.textContent = '← Назад';
      backBtn.style.cssText = BTN('background:#1d2531;color:#bdd0e8;border:1px solid #324a66;align-self:flex-start;');
      backBtn.addEventListener('click', () => finish({ selectedCharIds: [...selectedIds], autoMode, cancelled: true }));
      topRow.appendChild(backBtn);

      header.appendChild(topRow);

      const summary = document.createElement('div');
      summary.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;';
      [
        `Противники: ${missionEnemies}`,
        automationUnlocked ? 'Автоматизация доступна' : 'Этот бой обучающий: пока вручную',
        'Клик по врагу на арене покажет его роль',
      ].forEach((text) => {
        const chip = document.createElement('div');
        chip.style.cssText = 'padding:6px 9px;border-radius:999px;background:#121924;border:1px solid #243244;font-size:10px;color:#d7e5f5;';
        chip.textContent = text;
        summary.appendChild(chip);
      });
      header.appendChild(summary);

      if (openWorkshop) {
        const workshopRow = document.createElement('div');
        workshopRow.style.cssText = 'display:flex;gap:6px;margin-top:10px;flex-wrap:wrap;';

        const workshopChars = document.createElement('button');
        workshopChars.dataset.openWorkshop = 'true';
        workshopChars.textContent = 'Настроить в Мастерской';
        workshopChars.style.cssText = BTN('background:#213752;color:#cfe7ff;border:1px solid #43617f;font-size:11px;padding:7px 10px;');
        workshopChars.addEventListener('click', async () => {
          workshopChars.disabled = true;
          overlay.style.visibility = 'hidden';
          await openWorkshop({ initialSection: 'characters', initialCharId: focusedCharId });
          overlay.style.visibility = 'visible';
          render();
          notifySelectionChanged({ force: true });
        });
        workshopRow.appendChild(workshopChars);

        const workshopGear = document.createElement('button');
        workshopGear.textContent = 'Экипировка и навыки';
        workshopGear.style.cssText = BTN('background:#18263a;color:#bcd1ea;border:1px solid #38516d;font-size:11px;padding:7px 10px;');
        workshopGear.addEventListener('click', async () => {
          workshopGear.disabled = true;
          overlay.style.visibility = 'hidden';
          await openWorkshop({ initialSection: 'equipment', initialCharId: focusedCharId });
          overlay.style.visibility = 'visible';
          render();
          notifySelectionChanged({ force: true });
        });
        workshopRow.appendChild(workshopGear);

        header.appendChild(workshopRow);
      }

      flow.appendChild(header);

      // Sprint 42 D: стационарный блок «Угрозы и цели» убран из правой панели —
      // canvas-hover (inspectCard / createThreatCard scene mode) остаётся единственным
      // источником карточек врагов. Шип «Противники: …» живёт в header выше.

      // Inspector героя — сразу под header.
      flow.appendChild(renderHeroInspector());

      const footer = document.createElement('section');
      footer.style.cssText = 'padding:12px 14px;border-radius:14px;background:rgba(9,12,18,0.92);border:1px solid rgba(91,141,184,0.3);';

      if (objectives.length > 0) {
        const objectiveList = document.createElement('div');
        objectiveList.style.cssText = 'display:flex;flex-direction:column;gap:5px;margin-top:10px;';
        objectives.forEach((objective) => {
          const row = document.createElement('div');
          row.dataset.objectiveId = objective.id;
          row.style.cssText = 'padding:7px 9px;border-radius:9px;background:#121924;border:1px solid #243244;font-size:11px;color:#d7e5f5;line-height:1.45;';
          row.textContent = `○ ${objective.description}`;
          objectiveList.appendChild(row);
        });
        footer.appendChild(objectiveList);
      }

      const modeRow = document.createElement('div');
      modeRow.style.cssText = 'display:flex;gap:6px;margin-top:10px;';

      const manualBtn = document.createElement('button');
      manualBtn.textContent = '🎮 Вручную';
      manualBtn.style.cssText = BTN(
        autoMode
          ? 'flex:1;background:#111722;color:#7d90a8;border:1px solid #243244;font-size:11px;padding:8px 10px;'
          : 'flex:1;background:#17304a;color:#8fd3ff;border:1px solid #4f92d5;font-size:11px;padding:8px 10px;',
      );
      manualBtn.addEventListener('click', () => {
        autoMode = false;
        render();
      });
      modeRow.appendChild(manualBtn);

      const autoBtn = document.createElement('button');
      autoBtn.textContent = automationUnlocked ? '⚡ Скрипты' : '🔒 Скрипты';
      autoBtn.style.cssText = BTN(
        autoMode
          ? 'flex:1;background:#183824;color:#8df0b2;border:1px solid #2f9f63;font-size:11px;padding:8px 10px;'
          : `flex:1;background:${automationUnlocked ? '#111722' : '#10131a'};color:${automationUnlocked ? '#95a8bf' : '#5b6b7f'};border:1px solid #243244;font-size:11px;padding:8px 10px;`,
      );
      autoBtn.disabled = !automationUnlocked;
      if (automationUnlocked) {
        autoBtn.addEventListener('click', () => {
          autoMode = true;
          render();
        });
      }
      modeRow.appendChild(autoBtn);
      footer.appendChild(modeRow);

      if (!automationUnlocked) {
        const lockBox = document.createElement('div');
        lockBox.dataset.automationLocked = 'true';
        lockBox.style.cssText = 'margin-top:10px;padding:9px 11px;border-radius:11px;background:#162233;border:1px solid #324866;font-size:11px;color:#d7e5f5;line-height:1.5;';
        lockBox.textContent = automationLockReason;
        footer.appendChild(lockBox);
      }

      const controls = document.createElement('div');
      controls.style.cssText = 'display:flex;gap:8px;align-items:center;margin-top:12px;';

      const startBtn = document.createElement('button');
      startBtn.textContent = 'В бой';
      startBtn.dataset.startBattle = 'true';
      startBtn.style.cssText = BTN('flex:1;background:#27ae60;color:#fff;font-size:14px;padding:11px 13px;');
      startBtn.disabled = selectedIds.size === 0;
      startBtn.addEventListener('click', () => {
        if (autoMode && automationUnlocked && !roster.hasSeenSkillAutomationLesson()) {
          const hasCompletedSkillRule = [...selectedIds]
            .map(charId => normalizeCharacterScript(getScriptForChar?.(charId) ?? []))
            .some(scriptHasSkillAutomationRule);
          if (hasCompletedSkillRule) roster.markSkillAutomationLessonSeen();
        }
        finish({ selectedCharIds: [...selectedIds], autoMode });
      });
      controls.appendChild(startBtn);

      const hint = document.createElement('div');
      hint.style.cssText = 'font-size:10px;color:#8ea6c4;line-height:1.4;max-width:120px;';
      hint.textContent = automationUnlocked
        ? 'Клик по союзнику в E — Отряд раскроет тактику здесь.'
        : 'Клик по союзнику покажет locked-состояние автоматизации.';
      controls.appendChild(hint);

      footer.appendChild(controls);
      flow.appendChild(footer);
    };

    document.body.appendChild(overlay);
    render();

    const handleExternalFocus = (event: Event) => {
      const charId = (event as CustomEvent<{ charId?: string }>).detail?.charId;
      if (!charId) return;
      const isUnlocked = roster.getUnlocked().some(char => char.id === charId);
      if (!isUnlocked) return;
      const wasSelected = selectedIds.has(charId);
      const wasFocused = focusedCharId === charId;
      focusedCharId = charId;
      selectedIds.add(charId);
      // Всегда re-render: после loadLevel (#onPartyCreated → exitPlanningMode clears
      // #tab-party) нужно заново заполнить prep-карточки и inspector. wasFocused-оптимизация
      // пропускала этот путь, оставляя #tab-party с battle HP-картами.
      void wasFocused;
      render();
      if (!wasSelected) notifySelectionChanged();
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
