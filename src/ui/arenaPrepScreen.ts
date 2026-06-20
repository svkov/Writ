import { ecs } from '../core/ecs';
import { FactionComponent, NameComponent, TransformComponent } from '../core/components';
import { CHARACTER_DEFS, roster } from '../core/roster';
import type { LevelEnemyCard } from '../core/levelManager';
import type { LevelObjective } from '../core/combatStats';
import {
  APPLIED_STATUS_OPTIONS,
  ATTACK_TYPE_OPTIONS,
  CLASS_OPTIONS,
  getDefaultTargetPrioritySelector,
  getRuleLabel,
  getTargetPriorityLabel,
  isPriorityScript,
  normalizeCharacterScript,
  SKILL_TAG_OPTIONS,
  TARGET_PRIORITY_TYPE_OPTIONS,
} from '../core/scriptEngine';
import type {
  CharacterScript,
  CharacterScriptInput,
  TargetPriorityRule,
  TargetPrioritySelectorType,
} from '../core/scriptEngine';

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

let arenaPrepPriorityCounter = 0;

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

    const rightPanel = document.createElement('div');
    rightPanel.style.cssText = [
      'position:absolute',
      'top:66px',
      'right:16px',
      'bottom:196px',
      'width:min(390px, calc(100vw - 32px))',
      'display:flex',
      'flex-direction:column',
      'gap:12px',
      'overflow-y:auto',
      'padding-right:4px',
      'pointer-events:auto',
    ].join(';');
    overlay.appendChild(rightPanel);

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

    const cleanupSceneListeners: Array<() => void> = [];

    const cleanup = () => {
      cleanupSceneListeners.forEach(dispose => dispose());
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
      inspectCard.innerHTML = `
        <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start;">
          <div>
            <div style="font-size:11px;letter-spacing:.08em;color:#7bbcff;font-weight:bold;">УГРОЗА НА АРЕНЕ</div>
            <div style="font-size:20px;font-weight:bold;margin-top:4px;">${enemyName ?? enemyCard.name}</div>
          </div>
          <div style="font-size:11px;font-weight:bold;color:#f0c36a;text-transform:uppercase;letter-spacing:.06em;">${enemyCard.roleLabel}</div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:12px;">
          <div style="padding:8px;border-radius:10px;background:#131c29;border:1px solid #243244;"><div style="font-size:10px;color:#7a8ea9;">HP</div><div style="font-size:15px;font-weight:bold;">${enemyCard.hp}</div></div>
          <div style="padding:8px;border-radius:10px;background:#131c29;border:1px solid #243244;"><div style="font-size:10px;color:#7a8ea9;">ATK</div><div style="font-size:15px;font-weight:bold;">${enemyCard.atk}</div></div>
          <div style="padding:8px;border-radius:10px;background:#131c29;border:1px solid #243244;"><div style="font-size:10px;color:#7a8ea9;">DEF</div><div style="font-size:15px;font-weight:bold;">${enemyCard.def}</div></div>
        </div>
        <div style="font-size:13px;line-height:1.55;color:#d7e5f5;margin-top:12px;">${enemyCard.summary}</div>
        ${enemyCard.focusHint ? `<div style="font-size:12px;font-weight:bold;color:#8fd3ff;margin-top:10px;">${enemyCard.focusHint}</div>` : ''}
        <div style="margin-top:12px;font-size:11px;color:#92a8c2;line-height:1.55;">
          ${(enemyCard.tactics.length > 0 ? `Способности: ${enemyCard.tactics.join(' · ')}` : '')}
        </div>
      `;
    };

    const notifySelectionChanged = () => {
      onSelectionChanged?.([...selectedIds]);
    };

    const persistScript = (charId: string, script: CharacterScript) => {
      updateScriptForChar?.(charId, script);
      render();
    };

    const createPriorityValueSelect = (priority: TargetPriorityRule, enemyNames: string[]): HTMLSelectElement => {
      const valueSel = document.createElement('select');
      valueSel.style.cssText = 'background:#111722;color:#d7e5f5;border:1px solid #39516d;border-radius:7px;padding:7px 8px;font-size:12px;min-width:118px;';
      const addOption = (value: string, label: string) => {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = label;
        option.selected = priority.selector.value === value;
        valueSel.appendChild(option);
      };

      if (priority.selector.type === 'enemy_class') {
        CLASS_OPTIONS.forEach(option => addOption(option.value, option.label));
      } else if (priority.selector.type === 'skill_tag') {
        SKILL_TAG_OPTIONS.forEach(option => addOption(option.value, option.label));
      } else if (priority.selector.type === 'status_effect' || priority.selector.type === 'applies_status') {
        APPLIED_STATUS_OPTIONS.forEach(option => addOption(option.value, option.label));
      } else if (priority.selector.type === 'attack_type') {
        ATTACK_TYPE_OPTIONS.forEach(option => addOption(option.value, option.label));
      } else if (priority.selector.type === 'target_priority') {
        [
          { value: 'any', label: 'Любой враг' },
          { value: 'lowest_hp', label: 'Мин. HP' },
          { value: 'highest_hp', label: 'Макс. HP' },
        ].forEach(option => addOption(option.value, option.label));
      } else {
        [...new Set(priority.selector.value ? [priority.selector.value, ...enemyNames] : enemyNames)]
          .forEach(name => addOption(name, name));
      }
      return valueSel;
    };

    const renderHeroInspector = (): HTMLElement => {
      const section = document.createElement('section');
      section.dataset.heroScriptInspector = focusedCharId;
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

      const priorityTitle = document.createElement('div');
      priorityTitle.style.cssText = 'font-size:10px;font-weight:bold;letter-spacing:.08em;color:#8fd3ff;margin-top:12px;margin-bottom:7px;';
      priorityTitle.textContent = 'ПРИОРИТЕТЫ ЦЕЛЕЙ';
      section.appendChild(priorityTitle);

      if (!isPriorityScript(script)) {
        const legacy = document.createElement('div');
        legacy.style.cssText = 'padding:10px;border-radius:10px;background:#251f16;border:1px solid #6d5729;color:#e8dcc0;font-size:12px;line-height:1.5;';
        legacy.textContent = automationUnlocked
          ? 'У героя старый пресет. Включи P1/P2, чтобы редактировать приоритеты прямо здесь.'
          : 'Скрипты откроются после ручного обучения.';
        section.appendChild(legacy);
        if (automationUnlocked && updateScriptForChar) {
          const convert = document.createElement('button');
          convert.dataset.prepEnablePriority = focusedCharId;
          convert.textContent = 'Включить P1/P2';
          convert.style.cssText = BTN('background:#c6922b;color:#1f1606;margin-top:8px;');
          convert.addEventListener('click', () => persistScript(focusedCharId, createEmptyPriorityScript(script.rules)));
          section.appendChild(convert);
        }
      } else {
        const list = document.createElement('div');
        list.style.cssText = 'display:flex;flex-direction:column;gap:7px;';
        script.targetPriorities.forEach((priority, index) => {
          const row = document.createElement('div');
          row.dataset.prepPriorityRow = String(index + 1);
          row.style.cssText = 'display:grid;grid-template-columns:28px minmax(0,1fr);gap:6px;align-items:center;padding:8px;border-radius:10px;background:#121b29;border:1px solid #2e4360;';

          const badge = document.createElement('div');
          badge.style.cssText = 'font-size:12px;font-weight:bold;color:#8fd3ff;';
          badge.textContent = `P${index + 1}`;
          row.appendChild(badge);

          const controls = document.createElement('div');
          controls.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;align-items:center;min-width:0;';

          const typeSel = document.createElement('select');
          typeSel.style.cssText = 'background:#111722;color:#d7e5f5;border:1px solid #39516d;border-radius:7px;padding:7px 8px;font-size:12px;min-width:132px;';
          typeSel.disabled = !automationUnlocked || !updateScriptForChar;
          TARGET_PRIORITY_TYPE_OPTIONS.forEach(option => {
            const selectOption = document.createElement('option');
            selectOption.value = option.value;
            selectOption.textContent = option.label;
            selectOption.selected = option.value === priority.selector.type;
            typeSel.appendChild(selectOption);
          });
          typeSel.addEventListener('change', () => {
            priority.selector = getDefaultTargetPrioritySelector(typeSel.value as TargetPrioritySelectorType);
            persistScript(focusedCharId, script);
          });
          controls.appendChild(typeSel);

          const valueSel = createPriorityValueSelect(priority, enemyNames);
          valueSel.disabled = !automationUnlocked || !updateScriptForChar;
          valueSel.addEventListener('change', () => {
            priority.selector = { ...priority.selector, value: valueSel.value } as TargetPriorityRule['selector'];
            persistScript(focusedCharId, script);
          });
          controls.appendChild(valueSel);

          const preview = document.createElement('div');
          preview.style.cssText = 'font-size:11px;color:#9fb4cc;line-height:1.35;flex-basis:100%;';
          preview.textContent = getTargetPriorityLabel(priority, index, enemyNames);
          controls.appendChild(preview);

          if (automationUnlocked && updateScriptForChar) {
            const remove = document.createElement('button');
            remove.textContent = '✕';
            remove.style.cssText = BTN('background:#5c2530;color:#fff;padding:6px 9px;');
            remove.addEventListener('click', () => {
              script.targetPriorities.splice(index, 1);
              persistScript(focusedCharId, script);
            });
            controls.appendChild(remove);
          }

          row.appendChild(controls);
          list.appendChild(row);
        });
        section.appendChild(list);

        if (automationUnlocked && updateScriptForChar && script.targetPriorities.length < 3) {
          const add = document.createElement('button');
          add.dataset.prepAddPriority = focusedCharId;
          add.textContent = '+ Добавить P';
          add.style.cssText = BTN('background:#213752;color:#cfe7ff;border:1px dashed #43617f;margin-top:8px;');
          add.addEventListener('click', () => {
            script.targetPriorities.push({
              id: `prep_priority_${++arenaPrepPriorityCounter}`,
              enabled: true,
              selector: getDefaultTargetPrioritySelector(script.targetPriorities.length === 0 ? 'enemy_class' : 'target_priority'),
            });
            persistScript(focusedCharId, script);
          });
          section.appendChild(add);
        }
      }

      const ruleTitle = document.createElement('div');
      ruleTitle.style.cssText = 'font-size:10px;font-weight:bold;letter-spacing:.08em;color:#8fd3ff;margin-top:12px;margin-bottom:7px;';
      ruleTitle.textContent = 'ПРАВИЛА';
      section.appendChild(ruleTitle);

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

      rightPanel.innerHTML = '';

      const header = document.createElement('section');
      header.style.cssText = 'padding:14px 16px;border-radius:16px;background:rgba(9,12,18,0.9);border:1px solid rgba(91,141,184,0.42);box-shadow:0 14px 40px rgba(0,0,0,0.32);backdrop-filter:blur(10px);';

      const topRow = document.createElement('div');
      topRow.style.cssText = 'display:flex;justify-content:space-between;gap:8px;align-items:flex-start;';

      const titleWrap = document.createElement('div');
      titleWrap.innerHTML = `
        <div style="font-size:11px;letter-spacing:.08em;color:#8fd3ff;font-weight:bold;">АРЕНА: ПЛАНИРОВАНИЕ</div>
        <div style="font-size:22px;font-weight:bold;margin-top:4px;">${missionName ?? `Уровень ${levelId}`}</div>
        <div style="font-size:12px;color:#9db1cb;line-height:1.55;margin-top:6px;">Враги уже на позиции. Выбери состав, кликни по союзнику для тактики и нажми <strong>В бой</strong>.</div>
      `;
      topRow.appendChild(titleWrap);

      const backBtn = document.createElement('button');
      backBtn.textContent = '← Назад';
      backBtn.style.cssText = BTN('background:#1d2531;color:#bdd0e8;border:1px solid #324a66;align-self:flex-start;');
      backBtn.addEventListener('click', () => finish({ selectedCharIds: [...selectedIds], autoMode, cancelled: true }));
      topRow.appendChild(backBtn);

      header.appendChild(topRow);

      const summary = document.createElement('div');
      summary.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;';
      [
        `Противники: ${missionEnemies}`,
        automationUnlocked ? 'Автоматизация доступна' : 'Этот бой обучающий: пока вручную',
        'Клик по врагу покажет роль, статы и способности',
      ].forEach((text) => {
        const chip = document.createElement('div');
        chip.style.cssText = 'padding:7px 10px;border-radius:999px;background:#121924;border:1px solid #243244;font-size:11px;color:#d7e5f5;';
        chip.textContent = text;
        summary.appendChild(chip);
      });
      header.appendChild(summary);

      if (openWorkshop) {
        const workshopRow = document.createElement('div');
        workshopRow.style.cssText = 'display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;';

        const workshopChars = document.createElement('button');
        workshopChars.dataset.openWorkshop = 'true';
        workshopChars.textContent = 'Настроить в Мастерской';
        workshopChars.style.cssText = BTN('background:#213752;color:#cfe7ff;border:1px solid #43617f;');
        workshopChars.addEventListener('click', async () => {
          workshopChars.disabled = true;
          overlay.style.visibility = 'hidden';
          await openWorkshop({ initialSection: 'characters', initialCharId: focusedCharId });
          overlay.style.visibility = 'visible';
          render();
          notifySelectionChanged();
        });
        workshopRow.appendChild(workshopChars);

        const workshopGear = document.createElement('button');
        workshopGear.textContent = 'Экипировка и навыки';
        workshopGear.style.cssText = BTN('background:#18263a;color:#bcd1ea;border:1px solid #38516d;');
        workshopGear.addEventListener('click', async () => {
          workshopGear.disabled = true;
          overlay.style.visibility = 'hidden';
          await openWorkshop({ initialSection: 'equipment', initialCharId: focusedCharId });
          overlay.style.visibility = 'visible';
          render();
          notifySelectionChanged();
        });
        workshopRow.appendChild(workshopGear);

        header.appendChild(workshopRow);
      }

      rightPanel.appendChild(header);
      rightPanel.appendChild(renderHeroInspector());

      const threats = document.createElement('section');
      threats.dataset.prepThreats = 'true';
      threats.style.cssText = 'padding:14px 16px;border-radius:16px;background:rgba(9,12,18,0.9);border:1px solid rgba(91,141,184,0.3);overflow:auto;';
      threats.innerHTML = '<div style="font-size:11px;letter-spacing:.08em;color:#8fd3ff;font-weight:bold;margin-bottom:10px;">УГРОЗЫ И ЦЕЛИ</div>';

      const threatLead = document.createElement('div');
      threatLead.style.cssText = 'font-size:12px;color:#d7e5f5;line-height:1.55;margin-bottom:10px;';
      threatLead.textContent = missionEnemies;
      threats.appendChild(threatLead);

      const enemyList = document.createElement('div');
      enemyList.style.cssText = 'display:flex;flex-direction:column;gap:8px;';
      enemyCards.forEach((enemy) => {
        const row = document.createElement('div');
        row.dataset.enemyAiCard = enemy.name;
        row.style.cssText = 'padding:10px 12px;border-radius:12px;background:#121924;border:1px solid #243244;';
        row.innerHTML = `
          <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">
            <div style="font-size:13px;font-weight:bold;">${enemy.name}</div>
            <div style="font-size:10px;font-weight:bold;color:#f0c36a;letter-spacing:.06em;text-transform:uppercase;">${enemy.roleLabel}</div>
          </div>
          <div style="font-size:12px;color:#d7e5f5;line-height:1.55;margin-top:6px;">${enemy.summary}</div>
          ${enemy.focusHint ? `<div style="font-size:11px;font-weight:bold;color:#8fd3ff;margin-top:6px;">${enemy.focusHint}</div>` : ''}
        `;
        enemyList.appendChild(row);
      });
      threats.appendChild(enemyList);
      rightPanel.appendChild(threats);

      const composition = document.createElement('section');
      composition.style.cssText = 'padding:14px 16px;border-radius:16px;background:rgba(9,12,18,0.9);border:1px solid rgba(91,141,184,0.3);overflow:auto;';
      composition.innerHTML = '<div style="font-size:11px;letter-spacing:.08em;color:#8fd3ff;font-weight:bold;margin-bottom:10px;">СОСТАВ ОТРЯДА</div>';

      const partyGrid = document.createElement('div');
      partyGrid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(164px,1fr));gap:10px;';

      for (const def of CHARACTER_DEFS) {
        const state = roster.getState(def.id);
        const isUnlocked = unlockedStates.some(char => char.id === def.id);
        const isSelected = selectedIds.has(def.id);
        const isFocused = focusedCharId === def.id;
        const effectiveStats = isUnlocked ? roster.getEffectiveStats(def.id) : null;

        const card = document.createElement('button');
        card.dataset.arenaPrepChar = def.id;
        card.dataset.prepChar = def.id;
        card.style.cssText = [
          'text-align:left',
          'padding:12px',
          'border-radius:14px',
          `border:1px solid ${isFocused ? '#7bbcff' : isSelected ? '#4f92d5' : '#283646'}`,
          `background:${isFocused ? 'rgba(29, 60, 92, 0.95)' : isSelected ? 'rgba(21, 45, 72, 0.92)' : 'rgba(18, 25, 36, 0.92)'}`,
          `opacity:${isUnlocked ? '1' : '0.55'}`,
          `cursor:${isUnlocked ? 'pointer' : 'default'}`,
          'color:#fff',
        ].join(';');
        card.disabled = !isUnlocked;

        if (isUnlocked && state && effectiveStats) {
          card.innerHTML = `
            <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">
              <div>
                <div style="font-size:15px;font-weight:bold;">${def.name}</div>
                <div style="font-size:11px;color:#8ea6c4;margin-top:2px;">${def.characterClass.toUpperCase()} · ур. ${state.level}</div>
              </div>
              <div style="font-size:18px;color:${isSelected ? '#8fd3ff' : '#41566f'};">${isSelected ? '✓' : '○'}</div>
            </div>
            <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:10px;">
              <div style="padding:6px 7px;border-radius:8px;background:#101724;border:1px solid #253648;font-size:11px;">HP ${Math.round(effectiveStats.maxHp)}</div>
              <div style="padding:6px 7px;border-radius:8px;background:#101724;border:1px solid #253648;font-size:11px;">ATK ${Math.round(effectiveStats.atk * 10) / 10}</div>
              <div style="padding:6px 7px;border-radius:8px;background:#101724;border:1px solid #253648;font-size:11px;">DEF ${Math.round(effectiveStats.def * 10) / 10}</div>
            </div>
            <div style="font-size:11px;color:#d3dfef;line-height:1.5;margin-top:10px;">${def.passiveName}</div>
          `;
          card.addEventListener('click', () => {
            focusedCharId = def.id;
            if (!isSelected) {
              selectedIds.add(def.id);
            }
            if (!selectedIds.has(focusedCharId)) {
              focusedCharId = [...selectedIds][0] ?? focusedCharId;
            }
            onFocusCharacter?.(focusedCharId);
            render();
            notifySelectionChanged();
          });
        } else {
          const lockedText = def.recruitCost
            ? `Нанимается в Мастерской за ${def.recruitCost} эсс.`
            : `Открывается после уровня ${def.unlockAfterLevel}.`;
          card.innerHTML = `
            <div style="font-size:15px;font-weight:bold;color:#7a8899;">🔒 ${def.name}</div>
            <div style="font-size:11px;color:#5f6e80;line-height:1.5;margin-top:10px;">${lockedText}</div>
          `;
        }

        partyGrid.appendChild(card);
      }

      composition.appendChild(partyGrid);
      rightPanel.appendChild(composition);

      const footer = document.createElement('section');
      footer.style.cssText = 'padding:14px 16px;border-radius:16px;background:rgba(9,12,18,0.9);border:1px solid rgba(91,141,184,0.3);';

      const focusedDef = roster.getDef(focusedCharId);
      const focusedStats = roster.getEffectiveStats(focusedCharId);
      const heroInfo = document.createElement('div');
      heroInfo.dataset.prepHeroPreview = 'true';
      heroInfo.innerHTML = focusedDef && focusedStats
        ? `
          <div style="font-size:11px;letter-spacing:.08em;color:#8fd3ff;font-weight:bold;">ФОКУС ГЕРОЯ</div>
          <div style="font-size:18px;font-weight:bold;margin-top:6px;">${focusedDef.name}</div>
          <div style="font-size:12px;color:#c8d7ea;line-height:1.55;margin-top:6px;">
            Экипировка: ${getEquipmentSummary(focusedCharId)}<br>
            Пассив: ${focusedDef.passiveDesc}
          </div>
        `
        : '<div style="font-size:12px;color:#8ea6c4;">Выбери героя из панели состава.</div>';
      footer.appendChild(heroInfo);

      if (objectives.length > 0) {
        const objectiveList = document.createElement('div');
        objectiveList.style.cssText = 'display:flex;flex-direction:column;gap:6px;margin-top:12px;';
        objectives.forEach((objective) => {
          const row = document.createElement('div');
          row.dataset.objectiveId = objective.id;
          row.style.cssText = 'padding:8px 10px;border-radius:10px;background:#121924;border:1px solid #243244;font-size:12px;color:#d7e5f5;line-height:1.5;';
          row.textContent = `○ ${objective.description}`;
          objectiveList.appendChild(row);
        });
        footer.appendChild(objectiveList);
      }

      const modeRow = document.createElement('div');
      modeRow.style.cssText = 'display:flex;gap:8px;margin-top:14px;';

      const manualBtn = document.createElement('button');
      manualBtn.textContent = '🎮 Вручную';
      manualBtn.style.cssText = BTN(
        autoMode
          ? 'flex:1;background:#111722;color:#7d90a8;border:1px solid #243244;'
          : 'flex:1;background:#17304a;color:#8fd3ff;border:1px solid #4f92d5;',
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
          ? 'flex:1;background:#183824;color:#8df0b2;border:1px solid #2f9f63;'
          : `flex:1;background:${automationUnlocked ? '#111722' : '#10131a'};color:${automationUnlocked ? '#95a8bf' : '#5b6b7f'};border:1px solid #243244;`,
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
        lockBox.style.cssText = 'margin-top:12px;padding:10px 12px;border-radius:12px;background:#162233;border:1px solid #324866;font-size:12px;color:#d7e5f5;line-height:1.55;';
        lockBox.textContent = automationLockReason;
        footer.appendChild(lockBox);
      }

      const controls = document.createElement('div');
      controls.style.cssText = 'display:flex;gap:8px;align-items:center;margin-top:14px;';

      const startBtn = document.createElement('button');
      startBtn.textContent = 'В бой';
      startBtn.dataset.startBattle = 'true';
      startBtn.style.cssText = BTN('flex:1;background:#27ae60;color:#fff;font-size:15px;padding:12px 14px;');
      startBtn.disabled = selectedIds.size === 0;
      startBtn.addEventListener('click', () => finish({ selectedCharIds: [...selectedIds], autoMode }));
      controls.appendChild(startBtn);

      const hint = document.createElement('div');
      hint.style.cssText = 'font-size:11px;color:#8ea6c4;line-height:1.45;max-width:132px;';
      hint.textContent = automationUnlocked
        ? 'Клик по союзнику откроет его тактику внизу.'
        : 'Клик по союзнику покажет locked-состояние автоматизации.';
      controls.appendChild(hint);

      footer.appendChild(controls);
      rightPanel.appendChild(footer);
    };

    document.body.appendChild(overlay);
    render();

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
