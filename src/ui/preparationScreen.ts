import { roster, CHARACTER_DEFS } from '../core/roster';
import {
  Rule, ConditionSubject, ConditionPredicate, ActionType, ActionParam,
  SUBJECT_OPTIONS, PREDICATES_FOR_SUBJECT, CLASS_OPTIONS, ACTION_TYPE_OPTIONS,
  getSwitchTargetParamOptions, PERCENTAGE_OPTIONS, SKILL_TAG_OPTIONS, APPLIED_STATUS_OPTIONS,
  ATTACK_TYPE_OPTIONS, getCharacterSkillDefs, getConditionStatusOptions, getDefaultParam, getRuleConditions,
  TARGET_PRIORITY_TYPE_OPTIONS, getDefaultTargetPrioritySelector, getTargetPriorityLabel,
  isPriorityScript, migrateLegacyRulesToPriorityScript, normalizeCharacterScript,
} from '../core/scriptEngine';
import type { CharacterScript, CharacterScriptInput, TargetPriorityRule, TargetPrioritySelectorType } from '../core/scriptEngine';
import { CharacterClass, SkillTag, StatusEffect, AttackType } from '../core/components';
import { renderFlowDiagram } from './flowRenderer';
import { tooltipSystem } from './tooltipSystem';
import { scriptLibrary } from '../core/scriptLibrary';
import { getLevelEnemyNames, type LevelEnemyCard } from '../core/levelManager';
import type { LevelObjective } from '../core/combatStats';
import { createTemplateScript, RULE_TEMPLATES } from '../core/ruleTemplates';
import type { RuleTemplateId } from '../core/ruleTemplates';
import { emitEditorOpened } from '../analytics/funnelHooks';

let prepCounter = 5000;
function makePrepRuleId(): string { return `pr_${++prepCounter}`; }

function makeDefaultArcherScript(): CharacterScript {
  return createTemplateScript('starter_focus', 'archer', makePrepRuleId);
}

const LEVEL_INFO: Record<number, { name: string; enemies: string }> = {
  1: { name: 'Первая стычка',        enemies: '1 Громила' },
  2: { name: 'Логово бандитов',      enemies: 'Громила + Лекарь' },
  3: { name: 'Разбойничий лагерь',   enemies: 'Громила + Страж + Лекарь' },
  4: { name: 'Логово главаря',       enemies: 'Громила ×2 + Колдун + Лекарь ×2' },
};

export interface PrepResult {
  selectedCharIds: string[];
  scripts: Map<string, CharacterScript>;
  autoMode: boolean;
  cancelled?: boolean;
}

interface PreparationWorkshopOptions {
  initialSection?: 'characters' | 'skills' | 'equipment' | 'recruits';
  initialCharId?: string;
}

const SBTN = (extra = '') =>
  `border:none;cursor:pointer;border-radius:4px;font-weight:bold;font-size:11px;padding:3px 8px;${extra}`;

function appendSkillOptions(select: HTMLSelectElement, charId: string, selectedSkillId: string | null) {
  const skills = getCharacterSkillDefs(charId);
  skills.forEach(skill => {
    const option = document.createElement('option');
    option.value = skill.id;
    option.textContent = `${skill.icon} ${skill.name}`;
    option.selected = selectedSkillId === skill.id;
    select.appendChild(option);
  });

  if (selectedSkillId && !skills.some(skill => skill.id === selectedSkillId)) {
    const locked = document.createElement('option');
    locked.value = selectedSkillId;
    locked.textContent = `🔒 ${selectedSkillId}`;
    locked.selected = true;
    locked.disabled = true;
    locked.title = 'Навык больше недоступен';
    select.appendChild(locked);
  }
}

export function showPreparationScreen(options: {
  levelId: number;
  scripts: Map<string, CharacterScriptInput>;
  missionName?: string;
  missionEnemies?: string;
  enemyCards?: LevelEnemyCard[];
  objectives?: LevelObjective[];
  automationUnlocked?: boolean;
  defaultAutoMode?: boolean;
  automationLockReason?: string;
  openWorkshop?: (options?: PreparationWorkshopOptions) => Promise<void>;
}): Promise<PrepResult> {
  return new Promise<PrepResult>((resolve) => {
    const {
      levelId,
      scripts,
      missionName,
      missionEnemies,
      enemyCards = [],
      objectives = [],
      automationUnlocked = true,
      defaultAutoMode = true,
      automationLockReason = 'Сначала пройди этот бой вручную. После победы откроются скрипты и авто-режим.',
      openWorkshop,
    } = options;
    const base = LEVEL_INFO[levelId] ?? { name: `Уровень ${levelId}`, enemies: '?' };
    const levelInfo = {
      name: missionName ?? base.name,
      enemies: missionEnemies ?? base.enemies,
    };
    const switchTargetOptions = getSwitchTargetParamOptions(getLevelEnemyNames(levelId));

    // Deep-copy scripts so edits don't mutate the caller's map
    const localScripts = new Map<string, CharacterScript>();
    for (const [k, v] of scripts) {
      localScripts.set(k, normalizeCharacterScript(v));
    }
    // Ensure every unlocked char has an entry (with sensible defaults)
    for (const ch of roster.getUnlocked()) {
      if (!localScripts.has(ch.id)) {
        localScripts.set(ch.id, ch.id === 'archer' ? makeDefaultArcherScript() : normalizeCharacterScript([]));
      }
    }

    let unlockedStates = roster.getUnlocked();
    const selectedIds = new Set<string>(unlockedStates.map(c => c.id));
    let viewingCharId: string = unlockedStates[0]?.id ?? 'archer';
    let autoMode = automationUnlocked ? defaultAutoMode : false;
    let scriptViewMode: 'list' | 'flow' = 'list';
    let dragSourceRuleId: string | null = null;
    const appliedTemplates = new Map<string, RuleTemplateId>();
    const showFirstEditorTutorial = automationUnlocked && !roster.hasSeenFirstEditorTutorial();
    let firstEditorTutorialMarked = false;

    const overlay = document.createElement('div');
    overlay.style.cssText = [
      'position:fixed', 'inset:0', 'background:rgba(0,0,0,0.88)', 'z-index:400',
      'display:flex', 'align-items:center', 'justify-content:center',
      'font-family:system-ui,-apple-system,sans-serif',
    ].join(';');
    emitEditorOpened();

    function doResolve() {
      overlay.remove();
      resolve({ selectedCharIds: [...selectedIds], scripts: localScripts, autoMode });
    }

    function doCancel() {
      overlay.remove();
      resolve({ selectedCharIds: [...selectedIds], scripts: localScripts, autoMode, cancelled: true });
    }

    function syncUnlockedState() {
      unlockedStates = roster.getUnlocked();
      for (const state of unlockedStates) {
        if (!localScripts.has(state.id)) {
          localScripts.set(state.id, state.id === 'archer' ? makeDefaultArcherScript() : normalizeCharacterScript([]));
        }
      }

      if (!unlockedStates.some(state => state.id === viewingCharId)) {
        viewingCharId = unlockedStates[0]?.id ?? 'archer';
      }
      if (selectedIds.size === 0 && unlockedStates[0]) {
        selectedIds.add(unlockedStates[0].id);
      }
    }

    function getPreviewCharId(): string | null {
      if (selectedIds.has(viewingCharId)) return viewingCharId;
      return [...selectedIds][0] ?? unlockedStates[0]?.id ?? null;
    }

    function getCharacterEquipmentSummary(charId: string): string {
      const equipped = roster.getEquippedItems(charId);
      if (equipped.length === 0) return 'Без экипировки';
      return equipped.map(item => item.name).join(' · ');
    }

    // ── Script editor list view (editable) ──────────────────────────────
    const SEL_P = (extra = '') =>
      `background:#2d2d2d;color:#ddd;border:1px solid #555;padding:3px 5px;` +
      `border-radius:4px;font-size:11px;cursor:pointer;${extra}`;
    const LBL_IF = 'color:#5b8db8;font-size:9px;font-weight:bold;letter-spacing:.5px;flex-shrink:0;';
    const LBL_TO = 'color:#5baa7a;font-size:9px;font-weight:bold;letter-spacing:.5px;flex-shrink:0;';

    function setPrepCondition(rule: Rule, index: number, condition: Rule['condition']) {
      const conditions = [...getRuleConditions(rule)];
      conditions[index] = condition;
      rule.condition = conditions[0];
      rule.conditions = conditions.length > 1 ? conditions : undefined;
    }

    function buildPrepConditionParam(rule: Rule, conditionIndex: number, condition: Rule['condition'], charId: string): HTMLElement | null {
      const { subject, predicate, param } = condition;
      if (subject === 'skill' && (predicate === 'is_ready' || predicate === 'is_recharging')) {
        const sel = document.createElement('select');
        sel.style.cssText = SEL_P();
        const e = document.createElement('option'); e.value = ''; e.textContent = '— скилл —'; e.selected = !param; sel.appendChild(e);
        appendSkillOptions(sel, charId, param?.type === 'skill_id' ? param.value : null);
        sel.addEventListener('change', () => { condition.param = sel.value ? { type: 'skill_id', value: sel.value } : null; setPrepCondition(rule, conditionIndex, condition); });
        return sel;
      }
      if (predicate === 'has_class') {
        const sel = document.createElement('select'); sel.style.cssText = SEL_P();
        CLASS_OPTIONS.forEach(opt => { const o = document.createElement('option'); o.value = opt.value; o.textContent = opt.label; o.selected = param?.type === 'enemy_class' && param.value === opt.value; sel.appendChild(o); });
        sel.addEventListener('change', () => { condition.param = { type: 'enemy_class', value: sel.value as CharacterClass }; setPrepCondition(rule, conditionIndex, condition); });
        return sel;
      }
      if (predicate === 'hp_below' || predicate === 'hp_above') {
        const sel = document.createElement('select'); sel.style.cssText = SEL_P();
        PERCENTAGE_OPTIONS.forEach(pct => { const o = document.createElement('option'); o.value = String(pct); o.textContent = `${pct}%`; o.selected = param?.type === 'percentage' && param.value === pct; sel.appendChild(o); });
        sel.addEventListener('change', () => { condition.param = { type: 'percentage', value: +sel.value }; setPrepCondition(rule, conditionIndex, condition); });
        return sel;
      }
      if (predicate === 'has_skill_tag') {
        const sel = document.createElement('select'); sel.style.cssText = SEL_P();
        SKILL_TAG_OPTIONS.forEach(opt => { const o = document.createElement('option'); o.value = opt.value; o.textContent = opt.label; o.selected = param?.type === 'skill_tag' && param.value === opt.value; sel.appendChild(o); });
        sel.addEventListener('change', () => { condition.param = { type: 'skill_tag', value: sel.value as SkillTag }; setPrepCondition(rule, conditionIndex, condition); });
        return sel;
      }
      if (predicate === 'applies_status') {
        const sel = document.createElement('select'); sel.style.cssText = SEL_P();
        APPLIED_STATUS_OPTIONS.forEach(opt => {
          const option = document.createElement('option');
          option.value = opt.value;
          option.textContent = opt.label;
          option.selected = param?.type === 'status_effect' && param.value === opt.value;
          sel.appendChild(option);
        });
        sel.addEventListener('change', () => { condition.param = { type: 'status_effect', value: sel.value as StatusEffect }; setPrepCondition(rule, conditionIndex, condition); });
        return sel;
      }
      if (predicate === 'has_status') {
        const sel = document.createElement('select'); sel.style.cssText = SEL_P();
        getConditionStatusOptions(charId, subject).forEach(opt => {
          const option = document.createElement('option');
          option.value = opt.value;
          option.textContent = opt.disabled ? `${opt.label} 🔒` : opt.label;
          option.selected = param?.type === 'status_effect' && param.value === opt.value;
          option.disabled = opt.disabled;
          if (opt.title) option.title = opt.title;
          sel.appendChild(option);
        });
        sel.addEventListener('change', () => { condition.param = { type: 'status_effect', value: sel.value as StatusEffect }; setPrepCondition(rule, conditionIndex, condition); });
        return sel;
      }
      if (predicate === 'has_attack_type') {
        const sel = document.createElement('select'); sel.style.cssText = SEL_P();
        ATTACK_TYPE_OPTIONS.forEach(opt => { const o = document.createElement('option'); o.value = opt.value; o.textContent = opt.label; o.selected = param?.type === 'attack_type' && param.value === opt.value; sel.appendChild(o); });
        sel.addEventListener('change', () => { condition.param = { type: 'attack_type', value: sel.value as AttackType }; setPrepCondition(rule, conditionIndex, condition); });
        return sel;
      }
      return null;
    }

    function buildPrepActionParam(rule: Rule, charId: string): HTMLElement | null {
      const { type, param } = rule.action;
      if (type === 'use_skill') {
        const sel = document.createElement('select'); sel.style.cssText = SEL_P();
        const e = document.createElement('option'); e.value = ''; e.textContent = '— скилл —'; e.selected = !param; sel.appendChild(e);
        appendSkillOptions(sel, charId, param?.type === 'skill_id' ? param.value : null);
        sel.addEventListener('change', () => { rule.action.param = sel.value ? { type: 'skill_id', value: sel.value } : null; });
        return sel;
      }
      if (type === 'switch_target') {
        const sel = document.createElement('select'); sel.style.cssText = SEL_P();
        switchTargetOptions.forEach((opt) => { const o = document.createElement('option'); o.value = opt.key; o.textContent = opt.label; o.selected = param?.type === opt.param?.type && (param as any)?.value === (opt.param as any)?.value; sel.appendChild(o); });
        if ([...sel.options].every(o => !o.selected)) sel.selectedIndex = 0;
        sel.addEventListener('change', () => { const found = switchTargetOptions.find(o => o.key === sel.value); if (found) rule.action.param = { ...found.param } as ActionParam; });
        return sel;
      }
      return null;
    }

    function renderScriptEditor(charId: string, container: HTMLElement) {
      container.innerHTML = '';
      const script = normalizeCharacterScript(localScripts.get(charId));
      localScripts.set(charId, script);
      const rules = script.rules;
      const priorityMode = isPriorityScript(script);

      scriptLibrary.ensureCharacter(charId, script);
      const library = scriptLibrary.getCharacter(charId);
      if (library) {
        const libraryBar = document.createElement('div');
        libraryBar.style.cssText = 'display:flex;gap:6px;align-items:center;margin-bottom:8px;';
        const presetSelect = document.createElement('select');
        presetSelect.style.cssText = SEL_P('flex:1;');
        library.presets.forEach(preset => {
          const option = document.createElement('option');
          option.value = preset.id;
          option.textContent = preset.name;
          option.selected = preset.id === library.active;
          presetSelect.appendChild(option);
        });
        presetSelect.addEventListener('change', () => {
          scriptLibrary.updateActiveRules(charId, localScripts.get(charId) ?? normalizeCharacterScript([]));
          scriptLibrary.setActive(charId, presetSelect.value);
          localScripts.set(charId, scriptLibrary.getActiveRules(charId));
          renderScriptEditor(charId, container);
        });
        const duplicateBtn = document.createElement('button');
        duplicateBtn.textContent = 'Дублировать';
        duplicateBtn.style.cssText = SBTN('background:#8e44ad;color:#fff;');
        duplicateBtn.disabled = library.presets.length >= 5;
        duplicateBtn.addEventListener('click', () => {
          scriptLibrary.updateActiveRules(charId, localScripts.get(charId) ?? normalizeCharacterScript([]));
          const preset = scriptLibrary.duplicateActive(charId);
          if (!preset) return;
          localScripts.set(charId, scriptLibrary.getActiveRules(charId));
          renderScriptEditor(charId, container);
        });
        libraryBar.append(presetSelect, duplicateBtn);
        container.appendChild(libraryBar);
      }

      const appliedTemplate = appliedTemplates.get(charId);
      if (appliedTemplate && (rules.length > 0 || (priorityMode && script.targetPriorities.length > 0))) {
        const resetRow = document.createElement('div');
        resetRow.style.cssText = 'display:flex;justify-content:flex-end;margin-bottom:8px;';
        const resetBtn = document.createElement('button');
        resetBtn.textContent = 'Сбросить к шаблону';
        resetBtn.style.cssText = SBTN('background:#3a3a4a;color:#bbb;border:1px solid #555;');
        resetBtn.addEventListener('click', () => {
          localScripts.set(charId, createTemplateScript(appliedTemplate, charId, makePrepRuleId));
          renderScriptEditor(charId, container);
          container.style.outline = '2px solid #27ae60';
          setTimeout(() => { container.style.outline = ''; }, 500);
        });
        resetRow.appendChild(resetBtn);
        container.appendChild(resetRow);
      }

      const rulesList = document.createElement('div');
      rulesList.style.cssText = 'display:flex;flex-direction:column;gap:5px;margin-bottom:8px;';

      if (!priorityMode && charId === 'archer' && showFirstEditorTutorial) {
        const starterPanel = document.createElement('section');
        starterPanel.dataset.editorTemplate = 'starter_focus';
        starterPanel.style.cssText = 'border:1px solid #365b83;border-radius:10px;padding:12px;background:#182538;';

        const starterTitle = document.createElement('div');
        starterTitle.style.cssText = 'font-size:11px;font-weight:bold;color:#8fd3ff;letter-spacing:.06em;margin-bottom:6px;';
        starterTitle.textContent = 'СТАРТОВЫЙ ШАБЛОН ЛИРЫ';
        starterPanel.appendChild(starterTitle);

        const starterBody = document.createElement('div');
        starterBody.style.cssText = 'font-size:12px;color:#dce6f4;line-height:1.55;margin-bottom:10px;';
        starterBody.textContent = 'Переведи старый пресет в новую модель: P1 лечащий враг, P2 любой живой враг, затем приём и атака.';
        starterPanel.appendChild(starterBody);

        const starterBtn = document.createElement('button');
        starterBtn.dataset.editorTemplate = 'starter_focus';
        starterBtn.textContent = 'Применить шаблон P1/P2';
        starterBtn.style.cssText = SBTN('background:#2f8cff;color:#fff;padding:7px 12px;font-size:12px;');
        starterBtn.addEventListener('click', () => {
          localScripts.set(charId, createTemplateScript('starter_focus', charId, makePrepRuleId));
          appliedTemplates.set(charId, 'starter_focus');
          renderScriptEditor(charId, container);
        });
        starterPanel.appendChild(starterBtn);
        rulesList.appendChild(starterPanel);
      }

      if (priorityMode && rules.length === 0 && script.targetPriorities.length === 0) {
        const templatePanel = document.createElement('section');
        templatePanel.dataset.templatePanel = charId;
        templatePanel.style.cssText = 'border:1px dashed #4a5b70;border-radius:7px;padding:10px;background:#202733;';
        const title = document.createElement('div');
        title.style.cssText = 'font-size:12px;font-weight:bold;color:#8ab4d8;margin-bottom:8px;';
        title.textContent = 'Начни с шаблона:';
        templatePanel.appendChild(title);
        const buttons = document.createElement('div');
        buttons.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;';
        for (const template of RULE_TEMPLATES) {
          const button = document.createElement('button');
          button.textContent = template.name;
          button.title = template.description;
          button.style.cssText = SBTN('background:#2d4057;color:#d7e8f7;border:1px solid #4b6b8d;padding:7px 9px;');
          button.addEventListener('click', () => {
            localScripts.set(charId, createTemplateScript(template.id, charId, makePrepRuleId));
            appliedTemplates.set(charId, template.id);
            renderScriptEditor(charId, container);
          });
          buttons.appendChild(button);
        }
        templatePanel.appendChild(buttons);
        rulesList.appendChild(templatePanel);
      }

      const rerender = () => renderScriptEditor(charId, container);

      if (!priorityMode) {
        const legacyPanel = document.createElement('section');
        legacyPanel.dataset.legacyCompat = 'true';
        legacyPanel.style.cssText = 'border:1px solid #775f2b;border-radius:10px;padding:12px;background:#2a2417;margin-bottom:10px;';
        const legacyTitle = document.createElement('div');
        legacyTitle.style.cssText = 'font-size:11px;font-weight:bold;color:#f0c36a;letter-spacing:.05em;margin-bottom:6px;';
        legacyTitle.textContent = 'СОВМЕСТИМЫЙ ПРЕСЕТ';
        legacyPanel.appendChild(legacyTitle);
        const legacyBody = document.createElement('div');
        legacyBody.style.cssText = 'font-size:12px;color:#e8dcc0;line-height:1.5;margin-bottom:10px;';
        legacyBody.textContent = 'Старые правила со «Сменить цель» продолжают работать. Для новой модели перенеси фокус в отдельный блок приоритета.';
        legacyPanel.appendChild(legacyBody);
        const migrated = migrateLegacyRulesToPriorityScript(rules);
        if (migrated) {
          const migrateBtn = document.createElement('button');
          migrateBtn.dataset.migrateLegacy = 'true';
          migrateBtn.textContent = 'Мигрировать в P1/P2';
          migrateBtn.style.cssText = SBTN('background:#c6922b;color:#1f1606;padding:7px 12px;font-size:12px;');
          migrateBtn.addEventListener('click', () => {
            localScripts.set(charId, migrated);
            renderScriptEditor(charId, container);
          });
          legacyPanel.appendChild(migrateBtn);
        }
        container.appendChild(legacyPanel);
      } else {
        const prioritySection = document.createElement('section');
        prioritySection.style.cssText = 'margin-bottom:12px;padding:12px;border-radius:10px;background:#182538;border:1px solid #365b83;';

        const title = document.createElement('div');
        title.style.cssText = 'font-size:11px;font-weight:bold;color:#8fd3ff;letter-spacing:.06em;margin-bottom:8px;';
        title.textContent = 'ПРИОРИТЕТ АТАКИ';
        prioritySection.appendChild(title);

        const lead = document.createElement('div');
        lead.style.cssText = 'font-size:12px;color:#dce6f4;line-height:1.5;margin-bottom:8px;';
        lead.textContent = 'Кого герой бьёт первым. Если P1 недоступен, берётся следующий приоритет.';
        prioritySection.appendChild(lead);

        const priorityList = document.createElement('div');
        priorityList.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
        script.targetPriorities.forEach((priority, index) => {
          const row = document.createElement('div');
          row.className = 'priority-row';
          row.dataset.priorityRow = String(index + 1);
          row.style.cssText = 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:8px 10px;background:#202e45;border:1px solid #355273;border-radius:8px;';

          const badge = document.createElement('span');
          badge.style.cssText = 'min-width:24px;font-size:11px;font-weight:bold;color:#8fd3ff;';
          badge.textContent = `P${index + 1}`;
          row.appendChild(badge);

          const typeSel = document.createElement('select');
          typeSel.style.cssText = SEL_P();
          TARGET_PRIORITY_TYPE_OPTIONS.forEach((option) => {
            const selectOption = document.createElement('option');
            selectOption.value = option.value;
            selectOption.textContent = option.label;
            selectOption.selected = option.value === priority.selector.type;
            typeSel.appendChild(selectOption);
          });
          typeSel.addEventListener('change', () => {
            priority.selector = getDefaultTargetPrioritySelector(typeSel.value as TargetPrioritySelectorType);
            rerender();
          });
          row.appendChild(typeSel);

          const valueSel = document.createElement('select');
          valueSel.style.cssText = SEL_P();
          if (priority.selector.type === 'enemy_class') {
            CLASS_OPTIONS.forEach((option) => {
              const selectOption = document.createElement('option');
              selectOption.value = option.value;
              selectOption.textContent = option.label;
              selectOption.selected = option.value === priority.selector.value;
              valueSel.appendChild(selectOption);
            });
          } else if (priority.selector.type === 'skill_tag') {
            SKILL_TAG_OPTIONS.forEach((option) => {
              const selectOption = document.createElement('option');
              selectOption.value = option.value;
              selectOption.textContent = option.label;
              selectOption.selected = option.value === priority.selector.value;
              valueSel.appendChild(selectOption);
            });
          } else if (priority.selector.type === 'status_effect' || priority.selector.type === 'applies_status') {
            APPLIED_STATUS_OPTIONS.forEach((option) => {
              const selectOption = document.createElement('option');
              selectOption.value = option.value;
              selectOption.textContent = option.label;
              selectOption.selected = option.value === priority.selector.value;
              valueSel.appendChild(selectOption);
            });
          } else if (priority.selector.type === 'attack_type') {
            ATTACK_TYPE_OPTIONS.forEach((option) => {
              const selectOption = document.createElement('option');
              selectOption.value = option.value;
              selectOption.textContent = option.label;
              selectOption.selected = option.value === priority.selector.value;
              valueSel.appendChild(selectOption);
            });
          } else if (priority.selector.type === 'target_priority') {
            [
              { value: 'any', label: 'Любой враг' },
              { value: 'lowest_hp', label: 'Мин. HP' },
              { value: 'highest_hp', label: 'Макс. HP' },
            ].forEach((option) => {
              const selectOption = document.createElement('option');
              selectOption.value = option.value;
              selectOption.textContent = option.label;
              selectOption.selected = option.value === priority.selector.value;
              valueSel.appendChild(selectOption);
            });
          } else {
            const names = enemyCards.map(enemy => enemy.name);
            [...new Set(priority.selector.value ? [priority.selector.value, ...names] : names)].forEach((name) => {
              const selectOption = document.createElement('option');
              selectOption.value = name;
              selectOption.textContent = name;
              selectOption.selected = name === priority.selector.value;
              valueSel.appendChild(selectOption);
            });
          }
          valueSel.addEventListener('change', () => {
            priority.selector = { ...priority.selector, value: valueSel.value } as TargetPriorityRule['selector'];
            rerender();
          });
          row.appendChild(valueSel);

          const preview = document.createElement('span');
          preview.style.cssText = 'color:#c8d7ea;font-size:12px;';
          preview.textContent = getTargetPriorityLabel(priority, index, enemyCards.map(enemy => enemy.name));
          row.appendChild(preview);

          const upBtn = document.createElement('button');
          upBtn.textContent = '↑';
          upBtn.disabled = index === 0;
          upBtn.style.cssText = SBTN('background:#2b3d58;color:#cfe7ff;');
          upBtn.addEventListener('click', () => {
            const [moved] = script.targetPriorities.splice(index, 1);
            script.targetPriorities.splice(index - 1, 0, moved);
            localScripts.set(charId, script);
            rerender();
          });
          row.appendChild(upBtn);

          const downBtn = document.createElement('button');
          downBtn.textContent = '↓';
          downBtn.disabled = index === script.targetPriorities.length - 1;
          downBtn.style.cssText = SBTN('background:#2b3d58;color:#cfe7ff;');
          downBtn.addEventListener('click', () => {
            const [moved] = script.targetPriorities.splice(index, 1);
            script.targetPriorities.splice(index + 1, 0, moved);
            localScripts.set(charId, script);
            rerender();
          });
          row.appendChild(downBtn);

          const delBtn = document.createElement('button');
          delBtn.textContent = '✕';
          delBtn.style.cssText = SBTN('background:#6b2d2d;color:#fff;');
          delBtn.addEventListener('click', () => {
            script.targetPriorities.splice(index, 1);
            localScripts.set(charId, script);
            rerender();
          });
          row.appendChild(delBtn);

          priorityList.appendChild(row);
        });
        prioritySection.appendChild(priorityList);

        if (script.targetPriorities.length < 3) {
          const addPriorityBtn = document.createElement('button');
          addPriorityBtn.textContent = '+ Добавить P';
          addPriorityBtn.style.cssText = SBTN('background:#213752;color:#cfe7ff;border:1px dashed #43617f;padding:8px 12px;font-size:12px;margin-top:8px;');
          addPriorityBtn.addEventListener('click', () => {
            script.targetPriorities.push({
              id: makePrepRuleId(),
              enabled: true,
              selector: getDefaultTargetPrioritySelector(script.targetPriorities.length === 0 ? 'enemy_class' : 'target_priority'),
            });
            localScripts.set(charId, script);
            rerender();
          });
          prioritySection.appendChild(addPriorityBtn);
        }

        container.appendChild(prioritySection);
      }

      rules.forEach((rule, idx) => {
        const row = document.createElement('div');
        row.className = 'rule-row';
        row.style.cssText = [
          'display:flex', 'flex-wrap:wrap', 'align-items:center', 'gap:4px', 'padding:6px 8px',
          'background:#252525', 'border-radius:6px', 'border:1.5px solid #3d3d3d',
          'transition:border-color .1s,background .1s', 'align-self:flex-start', 'max-width:100%',
        ].join(';');

        row.draggable = true;

        row.addEventListener('dragstart', (e) => {
          dragSourceRuleId = rule.id;
          e.dataTransfer!.effectAllowed = 'move';
          setTimeout(() => { row.style.opacity = '0.4'; }, 0);
        });

        row.addEventListener('dragend', () => {
          row.style.opacity = '';
          dragSourceRuleId = null;
          rulesList.querySelectorAll<HTMLElement>('[draggable]').forEach(r => {
            r.style.borderColor = '#3d3d3d';
            r.style.background = '#252525';
          });
        });

        row.addEventListener('dragover', (e) => {
          e.preventDefault();
          e.dataTransfer!.dropEffect = 'move';
          if (rule.id !== dragSourceRuleId) {
            row.style.borderColor = '#3498db';
            row.style.background = 'rgba(52,152,219,0.08)';
          }
        });

        row.addEventListener('dragleave', () => {
          if (rule.id !== dragSourceRuleId) {
            row.style.borderColor = '#3d3d3d';
            row.style.background = '#252525';
          }
        });

        row.addEventListener('drop', (e) => {
          e.preventDefault();
          if (!dragSourceRuleId || dragSourceRuleId === rule.id) return;
          const fi = rules.findIndex(r => r.id === dragSourceRuleId);
          const ti = rules.findIndex(r => r.id === rule.id);
          if (fi !== -1 && ti !== -1) {
            const [moved] = rules.splice(fi, 1);
            rules.splice(ti, 0, moved);
            localScripts.set(charId, script);
            rerender();
          }
        });

        const dragHandle = document.createElement('span');
        dragHandle.textContent = '⠿';
        dragHandle.style.cssText = 'cursor:grab;color:#555;font-size:14px;flex-shrink:0;user-select:none;';
        row.appendChild(dragHandle);

        const num = document.createElement('span');
        num.style.cssText = 'color:#555;font-size:10px;min-width:14px;text-align:right;flex-shrink:0;';
        num.textContent = String(idx + 1);
        row.appendChild(num);

        const labelInput = document.createElement('input');
        labelInput.type = 'text';
        labelInput.value = rule.label ?? '';
        labelInput.placeholder = '✏ Название правила...';
        labelInput.style.cssText =
          'flex-basis:calc(100% - 42px);margin-left:38px;background:#1d1d1d;color:#ddd;' +
          'border:1px solid #444;border-radius:4px;padding:4px 7px;font-size:11px;';
        labelInput.addEventListener('input', () => { rule.label = labelInput.value.trim() || undefined; });
        row.appendChild(labelInput);

        const conditions = getRuleConditions(rule);
        conditions.forEach((condition, conditionIndex) => {
          const conditionRow = document.createElement('div');
          conditionRow.style.cssText = 'display:flex;align-items:center;gap:4px;flex-wrap:wrap;' +
            (conditionIndex > 0 ? 'flex-basis:100%;margin-left:38px;' : '');
          const ifL = document.createElement('span');
          ifL.textContent = conditionIndex === 0 ? 'ЕСЛИ' : 'И';
          ifL.style.cssText = LBL_IF;
          conditionRow.appendChild(ifL);

          const subjSel = document.createElement('select'); subjSel.style.cssText = SEL_P();
          SUBJECT_OPTIONS.forEach(opt => { const o = document.createElement('option'); o.value = opt.value; o.textContent = opt.label; o.selected = opt.value === condition.subject; subjSel.appendChild(o); });
          subjSel.addEventListener('change', () => {
            const newSubj = subjSel.value as ConditionSubject;
            const firstPred = PREDICATES_FOR_SUBJECT[newSubj][0];
            setPrepCondition(rule, conditionIndex, { subject: newSubj, predicate: firstPred.value, param: getDefaultParam(newSubj, firstPred.value) });
            localScripts.set(charId, script);
            rerender();
          });
          conditionRow.appendChild(subjSel);

          const predicates = PREDICATES_FOR_SUBJECT[condition.subject] ?? [];
          if (predicates.length > 1) {
            const predSel = document.createElement('select'); predSel.style.cssText = SEL_P();
            predicates.forEach(p => { const o = document.createElement('option'); o.value = p.value; o.textContent = p.label; o.selected = p.value === condition.predicate; predSel.appendChild(o); });
            predSel.addEventListener('change', () => {
              const newPred = predSel.value as ConditionPredicate;
              setPrepCondition(rule, conditionIndex, { ...condition, predicate: newPred, param: getDefaultParam(condition.subject, newPred) });
              localScripts.set(charId, script);
              rerender();
            });
            conditionRow.appendChild(predSel);
          } else if (predicates.length === 1) {
            const pl = document.createElement('span'); pl.textContent = predicates[0].label; pl.style.cssText = 'color:#888;font-size:11px;flex-shrink:0;'; conditionRow.appendChild(pl);
          }

          const condParamEl = buildPrepConditionParam(rule, conditionIndex, condition, charId);
          if (condParamEl) conditionRow.appendChild(condParamEl);
          if (conditionIndex > 0) {
            const removeBtn = document.createElement('button'); removeBtn.textContent = '−'; removeBtn.style.cssText = SBTN('background:#633;color:#ddd;');
            removeBtn.addEventListener('click', () => {
              rule.conditions = getRuleConditions(rule).filter((_, index) => index !== conditionIndex);
              rule.condition = rule.conditions[0];
              localScripts.set(charId, script);
              rerender();
            });
            conditionRow.appendChild(removeBtn);
          }
          row.appendChild(conditionRow);
        });

        if (conditions.length < 2) {
          const addConditionBtn = document.createElement('button'); addConditionBtn.textContent = '+ Условие'; addConditionBtn.style.cssText = SBTN('background:#25364a;color:#8ab4d8;');
          addConditionBtn.addEventListener('click', () => {
            rule.conditions = [...getRuleConditions(rule), { subject: 'current_enemy', predicate: 'exists', param: null }];
            localScripts.set(charId, script);
            rerender();
          });
          row.appendChild(addConditionBtn);
        }

        const arrow = document.createElement('span'); arrow.style.cssText = 'color:#3498db;font-size:13px;flex-shrink:0;'; arrow.textContent = '→'; row.appendChild(arrow);
        const toL = document.createElement('span'); toL.textContent = 'ТО'; toL.style.cssText = LBL_TO; row.appendChild(toL);

        const actSel = document.createElement('select'); actSel.style.cssText = SEL_P('min-width:150px;max-width:230px;');
        const availableActions = priorityMode
          ? ACTION_TYPE_OPTIONS.filter(option => option.value !== 'switch_target')
          : ACTION_TYPE_OPTIONS;
        availableActions.forEach(opt => { const o = document.createElement('option'); o.value = opt.value; o.textContent = opt.label; o.selected = opt.value === rule.action.type; actSel.appendChild(o); });
        actSel.addEventListener('change', () => {
          const newType = actSel.value as ActionType;
          rule.action = { type: newType, param: newType === 'switch_target' ? { type: 'target_priority', value: 'lowest_hp' } : null };
          localScripts.set(charId, script);
          rerender();
        });
        row.appendChild(actSel);

        const actParamEl = buildPrepActionParam(rule, charId);
        if (actParamEl) row.appendChild(actParamEl);

        const delBtn = document.createElement('button');
        delBtn.textContent = '✕';
        delBtn.style.cssText = 'border:none;cursor:pointer;border-radius:4px;font-size:12px;padding:3px 7px;background:#a93226;color:#fff;flex-shrink:0;';
        delBtn.addEventListener('click', () => {
          rules.splice(idx, 1);
          localScripts.set(charId, script);
          rerender();
        });
        row.appendChild(delBtn);

        rulesList.appendChild(row);
      });

      container.appendChild(rulesList);

      const addBtn = document.createElement('button');
      addBtn.textContent = '+ Добавить правило';
      addBtn.style.cssText = 'border:1px dashed #555;cursor:pointer;border-radius:5px;font-size:12px;padding:6px;background:#252525;color:#aaa;width:100%;';
      addBtn.addEventListener('click', () => {
        rules.push({ id: makePrepRuleId(), enabled: true, condition: { subject: 'current_enemy', predicate: 'exists', param: null }, action: { type: 'attack', param: null } });
        localScripts.set(charId, script);
        tooltipSystem.show('first_rule', 'Первое сработавшее правило выполняется, остальные пропускаются.', addBtn);
        rerender();
      });
      container.appendChild(addBtn);
    }

    // ── Full overlay re-render ────────────────────────────────────────────
    function render() {
      syncUnlockedState();
      overlay.innerHTML = '';
      const box = document.createElement('div');
      box.style.cssText = [
        'background:#1e1e2e', 'border:2px solid #3498db', 'border-radius:14px',
        'padding:28px 32px', 'max-width:860px', 'width:95%', 'max-height:88vh',
        'overflow-y:auto', 'box-sizing:border-box', 'color:#fff',
      ].join(';');

      // ── Заголовок ──────────────────────────────────────────────────────
      const header = document.createElement('div');
      header.style.cssText = 'margin-bottom:18px;padding-bottom:14px;border-bottom:1px solid #333;';

      const headerTop = document.createElement('div');
      headerTop.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;';

      const title = document.createElement('div');
      title.style.cssText = 'font-size:20px;font-weight:bold;color:#3498db;';
      title.textContent = missionName ? levelInfo.name : `Уровень ${levelId} — ${levelInfo.name}`;

      const backBtn = document.createElement('button');
      backBtn.textContent = '← Назад';
      backBtn.style.cssText = SBTN('background:#252535;color:#888;border:1px solid #444;font-size:12px;padding:5px 10px;');
      backBtn.addEventListener('click', doCancel);

      headerTop.append(backBtn, title);
      header.appendChild(headerTop);

      const enemyDesc = document.createElement('div');
      enemyDesc.style.cssText = 'font-size:13px;color:#8fa4bf;line-height:1.45;';
      enemyDesc.textContent = `Сценарий боя: ${levelInfo.enemies}`;
      header.appendChild(enemyDesc);

      if (openWorkshop) {
        const workshopRow = document.createElement('div');
        workshopRow.style.cssText = 'display:flex;justify-content:flex-start;margin-top:12px;';
        const workshopBtn = document.createElement('button');
        workshopBtn.dataset.openWorkshop = 'true';
        workshopBtn.textContent = 'Настроить в Мастерской';
        workshopBtn.style.cssText = SBTN('background:#213752;color:#cfe7ff;border:1px solid #43617f;padding:8px 12px;font-size:12px;');
        workshopBtn.addEventListener('click', async () => {
          workshopBtn.disabled = true;
          workshopBtn.style.opacity = '0.6';
          overlay.style.visibility = 'hidden';
          await openWorkshop({ initialSection: 'characters', initialCharId: getPreviewCharId() ?? undefined });
          overlay.style.visibility = 'visible';
          render();
        });
        workshopRow.appendChild(workshopBtn);
        header.appendChild(workshopRow);
      }
      box.appendChild(header);

      const preflightGrid = document.createElement('div');
      preflightGrid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px;margin-bottom:20px;';

      const threatBox = document.createElement('section');
      threatBox.dataset.prepThreats = 'true';
      threatBox.style.cssText = 'background:#20202f;border:1px solid #3b3b4f;border-radius:10px;padding:12px 14px;';
      const threatTitle = document.createElement('div');
      threatTitle.style.cssText = 'font-size:12px;font-weight:bold;color:#8ab4d8;letter-spacing:.05em;margin-bottom:10px;';
      threatTitle.textContent = 'УГРОЗЫ И ЦЕЛИ';
      threatBox.appendChild(threatTitle);

      const threatLead = document.createElement('div');
      threatLead.style.cssText = 'font-size:12px;color:#d9e1f0;line-height:1.5;margin-bottom:8px;';
      threatLead.textContent = levelInfo.enemies;
      threatBox.appendChild(threatLead);

      if (enemyCards.length > 0) {
        const threatList = document.createElement('div');
        threatList.style.cssText = 'display:flex;flex-direction:column;gap:8px;';
        enemyCards.forEach(enemy => {
          const row = document.createElement('div');
          row.dataset.enemyAiCard = enemy.name;
          row.style.cssText = 'display:flex;flex-direction:column;gap:6px;font-size:12px;padding:10px;border-radius:8px;background:#26293a;border:1px solid #313b53;';

          const top = document.createElement('div');
          top.style.cssText = 'display:flex;justify-content:space-between;gap:10px;align-items:flex-start;';
          const name = document.createElement('span');
          name.style.cssText = 'font-weight:bold;color:#fff;';
          name.textContent = enemy.name;
          const role = document.createElement('span');
          role.style.cssText = 'color:#f0c36a;font-size:11px;font-weight:bold;white-space:nowrap;';
          role.textContent = enemy.roleLabel;
          top.append(name, role);
          row.appendChild(top);

          const summary = document.createElement('div');
          summary.style.cssText = 'color:#d9e1f0;line-height:1.5;';
          summary.textContent = enemy.summary;
          row.appendChild(summary);

          if (enemy.focusHint) {
            const focus = document.createElement('div');
            focus.style.cssText = 'color:#8fd3ff;font-size:11px;font-weight:bold;';
            focus.textContent = enemy.focusHint;
            row.appendChild(focus);
          }

          threatList.appendChild(row);
        });
        threatBox.appendChild(threatList);
      }

      if (objectives.length > 0) {
        const objectiveTitle = document.createElement('div');
        objectiveTitle.style.cssText = 'font-size:11px;font-weight:bold;color:#f1c40f;letter-spacing:.05em;margin:12px 0 6px;';
        objectiveTitle.textContent = 'ДОП. ЦЕЛИ';
        threatBox.appendChild(objectiveTitle);
        objectives.forEach(objective => {
          const row = document.createElement('div');
          row.dataset.objectiveId = objective.id;
          row.style.cssText = 'display:flex;justify-content:space-between;gap:10px;font-size:12px;color:#ddd;margin:5px 0;';
          const description = document.createElement('span');
          description.textContent = `○ ${objective.description}`;
          const reward = document.createElement('span');
          reward.style.cssText = 'color:#f1c40f;white-space:nowrap;';
          reward.textContent = `+${objective.reward.xpBonus ?? 0} XP`;
          row.append(description, reward);
          threatBox.appendChild(row);
        });
      }
      preflightGrid.appendChild(threatBox);

      const previewCharId = getPreviewCharId();
      const previewState = previewCharId ? roster.getState(previewCharId) : null;
      const previewDef = previewCharId ? roster.getDef(previewCharId) : null;
      const previewStats = previewCharId ? roster.getEffectiveStats(previewCharId) : null;
      const previewBox = document.createElement('section');
      previewBox.dataset.prepHeroPreview = 'true';
      previewBox.style.cssText = 'background:#171e2b;border:1px solid #2f4d68;border-radius:10px;padding:12px 14px;';
      const previewTitle = document.createElement('div');
      previewTitle.style.cssText = 'font-size:12px;font-weight:bold;color:#8ab4d8;letter-spacing:.05em;margin-bottom:10px;';
      previewTitle.textContent = 'ФОКУС ГЕРОЯ';
      previewBox.appendChild(previewTitle);

      if (previewCharId && previewState && previewDef && previewStats) {
        const heroName = document.createElement('div');
        heroName.style.cssText = 'font-size:17px;font-weight:bold;color:#fff;';
        heroName.textContent = previewDef.name;
        previewBox.appendChild(heroName);

        const heroMeta = document.createElement('div');
        heroMeta.style.cssText = 'font-size:12px;color:#8fa4bf;margin:4px 0 10px;';
        heroMeta.textContent = `${previewDef.characterClass.toUpperCase()} · ур. ${previewState.level}`;
        previewBox.appendChild(heroMeta);

        const statGrid = document.createElement('div');
        statGrid.style.cssText = 'display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-bottom:10px;';
        [
          ['HP', String(Math.round(previewStats.maxHp))],
          ['ATK', String(Math.round(previewStats.atk * 10) / 10)],
          ['DEF', String(Math.round(previewStats.def * 10) / 10)],
          ['КД', `${Math.round(previewStats.attackCooldown * 10) / 10}с`],
        ].forEach(([labelText, valueText]) => {
          const cell = document.createElement('div');
          cell.style.cssText = 'background:#101724;border:1px solid #28364a;border-radius:8px;padding:8px;';
          const label = document.createElement('div');
          label.style.cssText = 'font-size:10px;color:#7084a2;font-weight:bold;';
          label.textContent = labelText;
          const value = document.createElement('div');
          value.style.cssText = 'font-size:13px;color:#fff;margin-top:2px;';
          value.textContent = valueText;
          cell.append(label, value);
          statGrid.appendChild(cell);
        });
        previewBox.appendChild(statGrid);

        const equipLine = document.createElement('div');
        equipLine.style.cssText = 'font-size:12px;color:#d4dced;line-height:1.45;margin-bottom:8px;';
        equipLine.textContent = `Экипировка: ${getCharacterEquipmentSummary(previewCharId)}`;
        previewBox.appendChild(equipLine);

        const passiveLine = document.createElement('div');
        passiveLine.style.cssText = 'font-size:12px;color:#f0c36a;line-height:1.45;';
        passiveLine.innerHTML = `<strong>${previewDef.passiveName}</strong><br><span style="color:#aeb9cf">${previewDef.passiveDesc}</span>`;
        previewBox.appendChild(passiveLine);
      } else {
        const empty = document.createElement('div');
        empty.style.cssText = 'font-size:12px;color:#8fa4bf;';
        empty.textContent = 'Выбери героя, чтобы быстро проверить состав.';
        previewBox.appendChild(empty);
      }
      preflightGrid.appendChild(previewBox);

      box.appendChild(preflightGrid);

      // ── Выбор пачки ────────────────────────────────────────────────────
      const partyLabel = document.createElement('div');
      partyLabel.style.cssText = 'font-size:12px;font-weight:bold;color:#aaa;letter-spacing:.05em;margin-bottom:10px;';
      partyLabel.textContent = 'ВЫБЕРИ ПАЧКУ:';
      box.appendChild(partyLabel);

      const cardsRow = document.createElement('div');
      cardsRow.style.cssText = 'display:flex;gap:10px;flex-wrap:wrap;margin-bottom:20px;';

      const unlockedIds = new Set(unlockedStates.map(state => state.id));
      for (const def of CHARACTER_DEFS) {
        const isUnlocked = unlockedIds.has(def.id);
        const isSelected = selectedIds.has(def.id);
        const charState  = roster.getState(def.id);
        const colorHex   = '#' + def.color.toString(16).padStart(6, '0');

        const card = document.createElement('div');
        card.dataset.prepChar = def.id;
        card.style.cssText = [
          'width:145px', 'padding:12px', 'border-radius:8px', 'box-sizing:border-box',
          `border:2px solid ${isSelected ? '#3498db' : isUnlocked ? '#555' : '#333'}`,
          `background:${isSelected ? 'rgba(52,152,219,0.12)' : isUnlocked ? '#252535' : '#1a1a1f'}`,
          `opacity:${isUnlocked ? '1' : '0.5'}`,
          'transition:border-color .15s,background .15s',
          isUnlocked ? 'cursor:pointer' : '',
        ].join(';');

        if (isUnlocked && charState) {
          const nameRow = document.createElement('div');
          nameRow.style.cssText = 'display:flex;align-items:center;gap:8px;margin-bottom:8px;';

          const dot = document.createElement('div');
          dot.style.cssText = `width:14px;height:14px;border-radius:3px;background:${colorHex};flex-shrink:0;`;
          nameRow.appendChild(dot);

          const nameEl = document.createElement('div');
          nameEl.style.cssText = 'font-weight:bold;font-size:14px;flex:1;';
          nameEl.textContent = def.name;
          nameRow.appendChild(nameEl);

          const check = document.createElement('div');
          check.style.cssText = `color:${isSelected ? '#3498db' : 'transparent'};font-size:16px;transition:color .15s;`;
          check.textContent = '✓';
          nameRow.appendChild(check);

          card.appendChild(nameRow);

          const effectiveStats = roster.getEffectiveStats(def.id);
          for (const text of [
            `Уровень ${charState.level}`,
            `HP ${effectiveStats?.maxHp ?? charState.maxHp}`,
            `ATK ${(effectiveStats?.atk ?? charState.atk).toFixed(1)}`,
          ]) {
            const el = document.createElement('div');
            el.style.cssText = 'font-size:11px;color:#888;';
            el.textContent = text;
            card.appendChild(el);
          }

          if (
            charState.equipment.weapon ||
            charState.equipment.armor ||
            charState.equipment.relic
          ) {
            const equipLine = document.createElement('div');
            equipLine.style.cssText = 'font-size:10px;color:#6fb4ff;margin-top:6px;';
            equipLine.textContent = 'Экипировка активна';
            card.appendChild(equipLine);
          }

          const passiveLine = document.createElement('div');
          passiveLine.style.cssText = [
            'margin-top:8px', 'padding-top:6px', 'border-top:1px solid #333',
            'font-size:10px', 'color:#f39c12', 'line-height:1.4',
          ].join(';');
          passiveLine.innerHTML = `<strong>${def.passiveName}</strong><br><span style="color:#999">${def.passiveDesc}</span>`;
          card.appendChild(passiveLine);

          card.addEventListener('click', () => {
            if (isSelected) {
              if (selectedIds.size > 1) selectedIds.delete(def.id);
            } else {
              selectedIds.add(def.id);
            }
            if (!selectedIds.has(viewingCharId)) {
              viewingCharId = [...selectedIds][0]!;
            }
            render();
          });
        } else {
          const lockName = document.createElement('div');
          lockName.style.cssText = 'font-weight:bold;font-size:14px;margin-bottom:8px;color:#777;';
          lockName.textContent = `🔒 ${def.name}`;
          card.appendChild(lockName);

          const lockedTexts = def.recruitCost
            ? ['Нанимается', `в Мастерской за ${def.recruitCost} эсс.`]
            : ['Открывается', `после ур. ${def.unlockAfterLevel}`];
          for (const text of lockedTexts) {
            const el = document.createElement('div');
            el.style.cssText = 'font-size:11px;color:#555;';
            el.textContent = text;
            card.appendChild(el);
          }
        }

        cardsRow.appendChild(card);
      }
      box.appendChild(cardsRow);

      // ── Режим игры ──────────────────────────────────────────────────────
      const modeLabel = document.createElement('div');
      modeLabel.style.cssText = 'font-size:12px;font-weight:bold;color:#aaa;letter-spacing:.05em;margin-bottom:8px;';
      modeLabel.textContent = 'РЕЖИМ ИГРЫ:';
      box.appendChild(modeLabel);

      const modeRow = document.createElement('div');
      modeRow.style.cssText = 'display:flex;gap:8px;margin-bottom:16px;';

      const manualBtn = document.createElement('button');
      manualBtn.style.cssText = [
        'flex:1', 'padding:11px 8px', 'border-radius:8px', 'font-size:13px', 'font-weight:bold',
        'cursor:pointer', 'transition:all .15s', 'text-align:center', 'line-height:1.4',
        autoMode
          ? 'background:#1c1c28;color:#666;border:2px solid #333;'
          : 'background:rgba(52,152,219,0.12);color:#3498db;border:2px solid #3498db;',
      ].join(';');
      manualBtn.innerHTML = '🎮 Вручную<br><span style="font-size:10px;font-weight:normal;opacity:.75;">Пробел · 1/2 · Tab</span>';

      const autoBtn = document.createElement('button');
      autoBtn.style.cssText = [
        'flex:1', 'padding:11px 8px', 'border-radius:8px', 'font-size:13px', 'font-weight:bold',
        `cursor:${automationUnlocked ? 'pointer' : 'not-allowed'}`,
        'transition:all .15s', 'text-align:center', 'line-height:1.4',
        autoMode
          ? 'background:rgba(39,174,96,0.12);color:#27ae60;border:2px solid #27ae60;'
          : `background:${automationUnlocked ? '#1c1c28' : '#141722'};color:${automationUnlocked ? '#666' : '#52637d'};border:2px solid ${automationUnlocked ? '#333' : '#2f415c'};`,
        automationUnlocked ? '' : 'opacity:0.85;',
      ].join(';');
      autoBtn.innerHTML = automationUnlocked
        ? '⚡ Скрипты<br><span style="font-size:10px;font-weight:normal;opacity:.75;">Автоматизация</span>'
        : '🔒 Скрипты<br><span style="font-size:10px;font-weight:normal;opacity:.75;">Откроются после первой победы</span>';

      manualBtn.addEventListener('click', () => { autoMode = false; scriptViewMode = 'list'; render(); });
      if (automationUnlocked) {
        autoBtn.addEventListener('click', () => { autoMode = true; render(); });
      }

      modeRow.appendChild(manualBtn);
      modeRow.appendChild(autoBtn);
      box.appendChild(modeRow);

      if (!automationUnlocked) {
        const lockBox = document.createElement('section');
        lockBox.dataset.automationLocked = 'true';
        lockBox.style.cssText = 'margin-bottom:18px;padding:12px 14px;border-radius:10px;background:#182235;border:1px solid #304866;color:#cbd7e8;';

        const lockTitle = document.createElement('div');
        lockTitle.style.cssText = 'font-size:12px;font-weight:bold;letter-spacing:.06em;color:#7bbcff;margin-bottom:6px;';
        lockTitle.textContent = 'РУЧНОЙ ОБУЧАЮЩИЙ БОЙ';

        const lockBody = document.createElement('div');
        lockBody.style.cssText = 'font-size:13px;line-height:1.55;';
        lockBody.textContent = automationLockReason;

        lockBox.append(lockTitle, lockBody);
        box.appendChild(lockBox);
      }

      // ── Скрипты (только в режиме Авто) ────────────────────────────────
      if (autoMode && automationUnlocked) {
        if (showFirstEditorTutorial && !firstEditorTutorialMarked) {
          roster.markFirstEditorTutorialSeen();
          firstEditorTutorialMarked = true;
        }

        if (showFirstEditorTutorial) {
          const onboarding = document.createElement('section');
          onboarding.dataset.editorOnboarding = 'true';
          onboarding.style.cssText = 'margin-bottom:14px;padding:14px 16px;border-radius:12px;background:#152337;border:1px solid #2f8cff;';

          const onboardingTitle = document.createElement('div');
          onboardingTitle.style.cssText = 'font-size:12px;font-weight:bold;letter-spacing:.06em;color:#8fd3ff;margin-bottom:8px;';
          onboardingTitle.textContent = 'ПЕРВОЕ ПРАВИЛО';
          onboarding.appendChild(onboardingTitle);

          const onboardingBody = document.createElement('div');
          onboardingBody.style.cssText = 'display:flex;flex-direction:column;gap:6px;font-size:13px;color:#dce6f4;line-height:1.55;';
          [
            'Правило отвечает на вопрос: когда сделать действие?',
            'Приоритет атаки отвечает на вопрос: кого бьём первым.',
            'Атака и боевые приёмы применяются к приоритетной цели.',
            'Правила идут сверху вниз: сработало первое — остальные пропускаются.',
          ].forEach((line) => {
            const row = document.createElement('div');
            row.textContent = line;
            onboardingBody.appendChild(row);
          });
          onboarding.appendChild(onboardingBody);
          box.appendChild(onboarding);
        }

        // Заголовок секции + переключатель Список/Поток
        const scriptHeader = document.createElement('div');
        scriptHeader.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;';

        const scriptLbl = document.createElement('div');
        scriptLbl.style.cssText = 'font-size:12px;font-weight:bold;color:#aaa;letter-spacing:.05em;';
        scriptLbl.textContent = 'СКРИПТЫ:';
        scriptHeader.appendChild(scriptLbl);

        const viewToggle = document.createElement('div');
        viewToggle.style.cssText = 'display:flex;gap:3px;';

        const listBtn = document.createElement('button');
        listBtn.textContent = '≡ Список';
        listBtn.style.cssText = scriptViewMode === 'list'
          ? SBTN('background:#3498db;color:#fff;')
          : SBTN('background:#252525;color:#888;border:1px solid #444;');

        const flowBtn = document.createElement('button');
        flowBtn.textContent = '⤷ Поток';
        flowBtn.style.cssText = scriptViewMode === 'flow'
          ? SBTN('background:#3498db;color:#fff;')
          : SBTN('background:#252525;color:#888;border:1px solid #444;');

        listBtn.addEventListener('click', () => { scriptViewMode = 'list'; render(); });
        flowBtn.addEventListener('click', () => { scriptViewMode = 'flow'; render(); });

        viewToggle.appendChild(listBtn);
        viewToggle.appendChild(flowBtn);
        scriptHeader.appendChild(viewToggle);
        box.appendChild(scriptHeader);

        const selectedList = [...selectedIds];

        // Вкладки персонажей (при > 1 выбранном)
        if (selectedList.length > 1) {
          const charTabs = document.createElement('div');
          charTabs.style.cssText = 'display:flex;gap:4px;flex-wrap:wrap;margin-bottom:10px;';
          for (const charId of selectedList) {
            const def = CHARACTER_DEFS.find(d => d.id === charId);
            const isViewing = charId === viewingCharId;
            const tabBtn = document.createElement('button');
            tabBtn.textContent = def?.name ?? charId;
            tabBtn.style.cssText = [
              'border:none', 'cursor:pointer', 'border-radius:4px', 'font-size:12px',
              'font-weight:bold', 'padding:5px 12px',
              isViewing
                ? 'background:#3498db;color:#fff;'
                : 'background:#252525;color:#888;border:1px solid #444;',
            ].join(';');
            tabBtn.addEventListener('click', () => { viewingCharId = charId; render(); });
            charTabs.appendChild(tabBtn);
          }
          box.appendChild(charTabs);
        }

        const activeCharId = selectedList.includes(viewingCharId)
          ? viewingCharId
          : (selectedList[0] ?? null);

        if (!activeCharId) {
          const noCharHint = document.createElement('div');
          noCharHint.style.cssText = 'color:#e74c3c;font-size:13px;padding:8px 0;';
          noCharHint.textContent = 'Выбери хотя бы 1 персонажа чтобы редактировать скрипт.';
          box.appendChild(noCharHint);
        } else if (scriptViewMode === 'flow') {
          const flowContainer = document.createElement('div');
          flowContainer.style.cssText = 'display:flex;flex-direction:column;gap:0;margin-bottom:8px;';
          box.appendChild(flowContainer);
          renderFlowDiagram(localScripts.get(activeCharId) ?? [], flowContainer, activeCharId);
        } else {
          const scriptContainer = document.createElement('div');
          box.appendChild(scriptContainer);
          renderScriptEditor(activeCharId, scriptContainer);
        }
      }

      // ── Кнопка старта ──────────────────────────────────────────────────
      const footer = document.createElement('div');
      footer.style.cssText = 'display:flex;flex-direction:column;align-items:center;margin-top:20px;gap:8px;';

      const canStart = selectedIds.size > 0;
      const startBtn = document.createElement('button');
      startBtn.textContent = autoMode ? '⚡ НАЧАТЬ БОЙ' : '🎮 НАЧАТЬ БОЙ';
      startBtn.disabled = !canStart;
      startBtn.style.cssText = [
        `background:${canStart ? (autoMode ? '#27ae60' : '#3498db') : '#555'}`, 'color:#fff',
        'border:none', 'padding:14px 40px', 'border-radius:8px', 'font-size:16px',
        'font-weight:bold', `cursor:${canStart ? 'pointer' : 'not-allowed'}`, 'transition:background .15s',
      ].join(';');
      if (canStart) {
        const hoverColor = autoMode ? '#229954' : '#2980b9';
        startBtn.addEventListener('mouseover', () => { startBtn.style.background = hoverColor; });
        startBtn.addEventListener('mouseout',  () => { startBtn.style.background = autoMode ? '#27ae60' : '#3498db'; });
        startBtn.addEventListener('click', doResolve);
      }
      footer.appendChild(startBtn);

      if (!canStart) {
        const hint = document.createElement('div');
        hint.style.cssText = 'color:#e74c3c;font-size:12px;';
        hint.textContent = 'Выбери хотя бы 1 персонажа';
        footer.appendChild(hint);
      }

      if (openWorkshop) {
        const workshopHint = document.createElement('button');
        workshopHint.textContent = 'Экипировка, навыки и рекруты — в Мастерской';
        workshopHint.style.cssText = SBTN('background:transparent;color:#87a8c6;border:1px solid #38516d;padding:8px 12px;font-size:12px;');
        workshopHint.addEventListener('click', async () => {
          footer.style.pointerEvents = 'none';
          overlay.style.visibility = 'hidden';
          await openWorkshop({ initialSection: 'equipment', initialCharId: getPreviewCharId() ?? undefined });
          overlay.style.visibility = 'visible';
          footer.style.pointerEvents = '';
          render();
        });
        footer.appendChild(workshopHint);
      }

      box.appendChild(footer);
      overlay.appendChild(box);
    }

    render();
    document.body.appendChild(overlay);
  });
}
