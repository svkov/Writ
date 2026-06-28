import {
  ACTION_TYPE_OPTIONS,
  APPLIED_STATUS_OPTIONS,
  ATTACK_TYPE_OPTIONS,
  CLASS_OPTIONS,
  createParallelMigrationPreview,
  getCharacterSkillDefs,
  getSkillDisplayName,
  getConditionPercentageOptions,
  getConditionStatusOptions,
  getDefaultParam,
  getDefaultTargetPrioritySelector,
  getRuleConditions,
  getRuleLabel,
  getSwitchTargetParamOptions,
  getTargetPriorityLabel,
  PREDICATES_FOR_SUBJECT,
  SKILL_TAG_OPTIONS,
  SUBJECT_OPTIONS,
  TARGET_PRIORITY_TYPE_OPTIONS,
} from '../core/scriptEngine';
import {
  analyzeRule,
  applyRuleSuggestion,
  applyRuleWarning,
} from '../core/scriptRuleAnalyzer';
import type {
  ActionParam,
  ActionType,
  ConditionBlock,
  ConditionPredicate,
  ConditionSubject,
  Rule,
  TargetPriorityRule,
  TargetPrioritySelectorType,
  CharacterScript,
} from '../core/scriptEngine';
import type { AttackType, CharacterClass, SkillTag, StatusEffect } from '../core/components';
import { text, textf } from '../content/texts';

const TARGET_PRIORITY_VALUE_OPTIONS = [
  { value: 'any', label: text('editor.action.anyEnemy') },
  { value: 'lowest_hp', label: text('editor.action.lowestHealth') },
  { value: 'highest_hp', label: text('editor.action.highestHealth') },
];

const MAX_TARGET_PRIORITIES = 10;

function appendOption(select: HTMLSelectElement, value: string, label: string, selected: boolean) {
  const option = document.createElement('option');
  option.value = value;
  option.textContent = label;
  option.selected = selected;
  select.appendChild(option);
}

function appendSkillOptions(
  select: HTMLSelectElement,
  charId: string,
  selectedSkillId: string | null,
  lockedTitle: string,
) {
  const skills = getCharacterSkillDefs(charId);
  skills.forEach(skill => {
    appendOption(select, skill.id, `${skill.icon} ${skill.name}`, selectedSkillId === skill.id);
  });

  if (selectedSkillId && !skills.some(skill => skill.id === selectedSkillId)) {
    const locked = document.createElement('option');
    locked.value = selectedSkillId;
    locked.textContent = `🔒 ${getSkillDisplayName(selectedSkillId, charId)}`;
    locked.selected = true;
    locked.disabled = true;
    locked.title = lockedTitle;
    select.appendChild(locked);
  }
}

function createSelect(style: string, disabled = false): HTMLSelectElement {
  const select = document.createElement('select');
  select.style.cssText = style;
  select.disabled = disabled;
  return select;
}

function createPriorityValueSelect(options: {
  priority: TargetPriorityRule;
  enemyNames: string[];
  selectStyle: string;
  disabled?: boolean;
}): HTMLSelectElement {
  const { priority, enemyNames, selectStyle, disabled = false } = options;
  const valueSelect = createSelect(selectStyle, disabled);
  valueSelect.dataset.control = 'priority-value';

  if (priority.selector.type === 'enemy_class') {
    CLASS_OPTIONS.forEach(option => appendOption(valueSelect, option.value, option.label, priority.selector.value === option.value));
  } else if (priority.selector.type === 'skill_tag') {
    SKILL_TAG_OPTIONS.forEach(option => appendOption(valueSelect, option.value, option.label, priority.selector.value === option.value));
  } else if (priority.selector.type === 'status_effect' || priority.selector.type === 'applies_status') {
    APPLIED_STATUS_OPTIONS.forEach(option => appendOption(valueSelect, option.value, option.label, priority.selector.value === option.value));
  } else if (priority.selector.type === 'attack_type') {
    ATTACK_TYPE_OPTIONS.forEach(option => appendOption(valueSelect, option.value, option.label, priority.selector.value === option.value));
  } else if (priority.selector.type === 'target_priority') {
    TARGET_PRIORITY_VALUE_OPTIONS.forEach(option => appendOption(valueSelect, option.value, option.label, priority.selector.value === option.value));
  } else {
    [...new Set(priority.selector.value ? [priority.selector.value, ...enemyNames] : enemyNames)]
      .forEach(name => appendOption(valueSelect, name, name, priority.selector.value === name));
  }

  return valueSelect;
}

export function createEditablePriorityList(options: {
  priorities: TargetPriorityRule[];
  enemyNames: string[];
  mode: 'compact' | 'full';
  disabled?: boolean;
  makePriorityId: () => string;
  onChange: () => void;
}): HTMLElement {
  const { priorities, enemyNames, mode, disabled = false, makePriorityId, onChange } = options;
  const list = document.createElement('div');
  list.style.cssText = mode === 'compact'
    ? 'display:flex;flex-direction:column;gap:7px;'
    : 'display:flex;flex-direction:column;gap:6px;';

  const selectStyle = mode === 'compact'
    ? 'background:#111722;color:#d7e5f5;border:1px solid #39516d;border-radius:7px;padding:7px 8px;font-size:12px;min-width:118px;'
    : 'background:#2d2d2d;color:#ddd;border:1px solid #555;padding:3px 5px;border-radius:4px;font-size:11px;cursor:pointer;';
  const buttonStyle = mode === 'compact'
    ? 'border:none;cursor:pointer;border-radius:10px;font-weight:bold;font-size:12px;padding:6px 9px;'
    : 'border:none;cursor:pointer;border-radius:4px;font-weight:bold;font-size:11px;padding:3px 8px;';

  priorities.forEach((priority, index) => {
    const row = document.createElement('div');
    row.className = mode === 'full' ? 'script-priority-row priority-row' : 'script-priority-row';
    row.dataset.priorityId = priority.id;
    row.dataset.priorityIndex = String(index);
    row.dataset.scriptMode = 'editable';
    row.dataset.prepPriorityRow = String(index + 1);
    row.dataset.priorityRow = String(index + 1);
    row.style.cssText = mode === 'compact'
      ? 'display:grid;grid-template-columns:28px minmax(0,1fr);gap:6px;align-items:center;padding:8px;border-radius:10px;background:#121b29;border:1px solid #2e4360;'
      : 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:8px 10px;background:#202e45;border:1px solid #355273;border-radius:8px;';

    const badge = document.createElement(mode === 'compact' ? 'div' : 'span');
    badge.style.cssText = mode === 'compact'
      ? 'font-size:12px;font-weight:bold;color:#8fd3ff;'
      : 'min-width:24px;font-size:11px;font-weight:bold;color:#8fd3ff;';
    badge.textContent = `P${index + 1}`;
    row.appendChild(badge);

    const controls = mode === 'compact' ? document.createElement('div') : row;
    if (mode === 'compact') {
      controls.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;align-items:center;min-width:0;';
    }

    const typeSelect = createSelect(
      mode === 'compact' ? `${selectStyle}min-width:132px;` : selectStyle,
      disabled,
    );
    typeSelect.dataset.control = 'priority-type';
    TARGET_PRIORITY_TYPE_OPTIONS.forEach(option => {
      appendOption(typeSelect, option.value, option.label, option.value === priority.selector.type);
    });
    typeSelect.addEventListener('change', () => {
      priority.selector = getDefaultTargetPrioritySelector(typeSelect.value as TargetPrioritySelectorType);
      priority.label = undefined;
      preview.textContent = getTargetPriorityLabel(priority, index, enemyNames);
      onChange();
    });
    controls.appendChild(typeSelect);

    const valueSelect = createPriorityValueSelect({
      priority,
      enemyNames,
      selectStyle,
      disabled,
    });
    valueSelect.addEventListener('change', () => {
      priority.selector = { ...priority.selector, value: valueSelect.value } as TargetPriorityRule['selector'];
      priority.label = undefined;
      preview.textContent = getTargetPriorityLabel(priority, index, enemyNames);
      onChange();
    });
    controls.appendChild(valueSelect);

    const preview = document.createElement(mode === 'compact' ? 'div' : 'span');
    preview.style.cssText = mode === 'compact'
      ? 'font-size:11px;color:#9fb4cc;line-height:1.35;flex-basis:100%;'
      : 'color:#c8d7ea;font-size:12px;';
    preview.textContent = getTargetPriorityLabel(priority, index, enemyNames);
    controls.appendChild(preview);

    if (!disabled) {
      const upButton = document.createElement('button');
      upButton.textContent = '↑';
      upButton.disabled = index === 0;
      upButton.style.cssText = `${buttonStyle}background:#2b3d58;color:#cfe7ff;`;
      upButton.addEventListener('click', () => {
        const [moved] = priorities.splice(index, 1);
        priorities.splice(index - 1, 0, moved);
        onChange();
      });
      controls.appendChild(upButton);

      const downButton = document.createElement('button');
      downButton.textContent = '↓';
      downButton.disabled = index === priorities.length - 1;
      downButton.style.cssText = `${buttonStyle}background:#2b3d58;color:#cfe7ff;`;
      downButton.addEventListener('click', () => {
        const [moved] = priorities.splice(index, 1);
        priorities.splice(index + 1, 0, moved);
        onChange();
      });
      controls.appendChild(downButton);

      const removeButton = document.createElement('button');
      removeButton.textContent = '✕';
      removeButton.style.cssText = `${buttonStyle}background:${mode === 'compact' ? '#5c2530' : '#6b2d2d'};color:#fff;`;
      removeButton.addEventListener('click', () => {
        priorities.splice(index, 1);
        onChange();
      });
      controls.appendChild(removeButton);
    }

    if (mode === 'compact') row.appendChild(controls);
    list.appendChild(row);
  });

  if (!disabled && priorities.length < MAX_TARGET_PRIORITIES) {
    const addButton = document.createElement('button');
    addButton.dataset.prepAddPriority = 'true';
    addButton.textContent = text('editor.priority.add');
    addButton.dataset.textId = 'editor.priority.add';
    addButton.style.cssText = mode === 'compact'
      ? 'border:none;cursor:pointer;border-radius:10px;font-weight:bold;font-size:12px;padding:9px 12px;background:#213752;color:#cfe7ff;border:1px dashed #43617f;margin-top:8px;'
      : 'border:none;cursor:pointer;border-radius:4px;font-weight:bold;font-size:12px;padding:8px 12px;background:#213752;color:#cfe7ff;border:1px dashed #43617f;margin-top:8px;';
    addButton.addEventListener('click', () => {
      priorities.push({
        id: makePriorityId(),
        enabled: true,
        selector: getDefaultTargetPrioritySelector(priorities.length === 0 ? 'enemy_class' : 'target_priority'),
      });
      onChange();
    });
    list.appendChild(addButton);
  }

  return list;
}

export function createReadonlyPriorityRow(options: {
  priority: TargetPriorityRule;
  index: number;
  enemyNames?: string[];
  compact?: boolean;
}): HTMLElement {
  const { priority, index, enemyNames = [], compact = false } = options;
  const row = document.createElement('div');
  row.className = compact ? 'script-priority-row' : 'script-priority-row flow-priority';
  row.dataset.priorityId = priority.id;
  row.dataset.priorityIndex = String(index);
  row.dataset.scriptMode = 'readonly';
  row.dataset.priorityLabel = getTargetPriorityLabel(priority, index, enemyNames);
  row.style.cssText = compact
    ? 'padding:7px 9px;border-radius:7px;background:#1b2334;border:1px solid #324562;color:#dce6f4;font-size:12px;'
    : 'display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:8px;background:#1b2334;border:1.5px solid #324562;transition:border-color .15s,background .15s;';

  if (compact) {
    row.textContent = getTargetPriorityLabel(priority, index, enemyNames);
    return row;
  }

  const badge = document.createElement('span');
  badge.style.cssText = 'min-width:28px;color:#8fd3ff;font-size:11px;font-weight:bold;';
  badge.textContent = `P${index + 1}`;

  const text = document.createElement('span');
  text.style.cssText = 'color:#dce6f4;font-size:12px;';
  text.textContent = getTargetPriorityLabel(priority, index, enemyNames);

  row.append(badge, text);
  return row;
}

export function createRuleArbitrationNote(compact = false, scriptVersion: 2 | 3 = 3): HTMLElement {
  const note = document.createElement('div');
  note.dataset.ruleArbitration = 'true';
  note.style.cssText = compact
    ? 'padding:9px 10px;border-radius:10px;background:#162233;border:1px solid #324866;color:#d7e5f5;font-size:11px;line-height:1.5;'
    : 'padding:10px 12px;border-radius:8px;background:#182235;border:1px solid #304866;color:#cbd7e8;font-size:12px;line-height:1.5;';
  note.textContent = scriptVersion === 3
    ? text('editor.arbitration.v3')
    : text('editor.arbitration.legacy');
  note.dataset.textId = scriptVersion === 3 ? 'editor.arbitration.v3' : 'editor.arbitration.legacy';
  return note;
}

export function createCompatMigrationBanner(options: {
  script: CharacterScript;
  charId: string;
  compact?: boolean;
  onApply?: (script: CharacterScript) => void;
}): HTMLElement | null {
  const { script, charId, compact = false, onApply } = options;
  if (script.version === 3) return null;

  const preview = createParallelMigrationPreview(script);
  const panel = document.createElement('section');
  panel.dataset.legacyCompat = 'true';
  panel.dataset.scriptVersion = String(script.version);
  panel.style.cssText = compact
    ? 'border:1px solid #775f2b;border-radius:10px;padding:10px;background:#2a2417;margin-bottom:8px;color:#e8dcc0;font-size:11px;line-height:1.45;'
    : 'border:1px solid #775f2b;border-radius:10px;padding:12px;background:#2a2417;margin-bottom:10px;color:#e8dcc0;font-size:12px;line-height:1.5;';

  const title = document.createElement('div');
  title.style.cssText = 'font-size:11px;font-weight:bold;color:#f0c36a;letter-spacing:.05em;margin-bottom:6px;';
  title.textContent = `${text('editor.compat.title')} v${script.version}`;
  panel.appendChild(title);

  const body = document.createElement('div');
  body.textContent = script.version === 1
    ? text('editor.compat.v1.body')
    : text('editor.compat.v2.body');
  body.dataset.textId = script.version === 1 ? 'editor.compat.v1.body' : 'editor.compat.v2.body';
  panel.appendChild(body);

  const previewBox = document.createElement('div');
  previewBox.dataset.migrationPreview = 'true';
  previewBox.style.cssText = 'margin-top:8px;padding:8px;border-radius:8px;background:#1b1a14;border:1px solid #5f4d25;color:#f3dfab;';
  const priorityCount = preview.targetPriorities.length;
  const ruleLabels = preview.rules.slice(0, 3).map(rule => getRuleLabel(rule, charId));
  previewBox.textContent = textf('editor.compat.preview', {
    priorityCount,
    ruleCount: preview.rules.length,
    labels: ruleLabels.join('; '),
  });
  panel.appendChild(previewBox);

  if (onApply) {
    const apply = document.createElement('button');
    apply.dataset.migrateLegacy = 'true';
    apply.textContent = text('editor.compat.apply');
    apply.dataset.textId = 'editor.compat.apply';
    apply.style.cssText = 'margin-top:8px;border:none;cursor:pointer;border-radius:7px;font-weight:bold;font-size:11px;padding:6px 9px;background:#c6922b;color:#1f1606;';
    apply.addEventListener('click', () => onApply(preview));
    panel.appendChild(apply);
  }

  return panel;
}

function setRuleCondition(rule: Rule, index: number, condition: ConditionBlock) {
  const conditions = [...getRuleConditions(rule)];
  conditions[index] = condition;
  rule.condition = conditions[0];
  rule.conditions = conditions.length > 1 ? conditions : undefined;
}

export function autogrowUseSkillActionFromCondition(rule: Rule): boolean {
  const readySkillCondition = getRuleConditions(rule).find(condition =>
    condition.subject === 'skill' &&
    condition.predicate === 'is_ready' &&
    condition.param?.type === 'skill_id',
  );
  const skillId = readySkillCondition?.param?.type === 'skill_id'
    ? readySkillCondition.param.value
    : null;
  if (!skillId) return false;

  const actionSkillId = rule.action.param?.type === 'skill_id' ? rule.action.param.value : null;
  const canAutogrow =
    rule.action.type === 'attack' ||
    rule.action.type === 'wait' ||
    (rule.action.type === 'use_skill' && (!actionSkillId || actionSkillId === skillId));
  if (!canAutogrow) return false;

  const nextAction = { type: 'use_skill' as const, param: { type: 'skill_id' as const, value: skillId } };
  const changed = rule.action.type !== nextAction.type ||
    rule.action.param?.type !== nextAction.param.type ||
    rule.action.param.value !== nextAction.param.value;
  rule.action = nextAction;
  return changed;
}

function setRuleConditionAndAutogrow(rule: Rule, index: number, condition: ConditionBlock) {
  setRuleCondition(rule, index, condition);
  autogrowUseSkillActionFromCondition(rule);
}

export function appendConditionControls(
  container: HTMLElement,
  options: {
    rule: Rule;
    conditionIndex: number;
    condition: ConditionBlock;
    charId: string;
    disabled?: boolean;
    selectStyle: string;
    lockedSkillTitle: string;
    onChange: (options?: { rerender?: boolean }) => void;
  },
) {
  const { rule, conditionIndex, condition, charId, disabled = false, selectStyle, lockedSkillTitle, onChange } = options;

  const subjectSelect = createSelect(selectStyle, disabled);
  subjectSelect.dataset.control = 'condition-subject';
  SUBJECT_OPTIONS.forEach(option => appendOption(subjectSelect, option.value, option.label, option.value === condition.subject));
  subjectSelect.addEventListener('change', () => {
    const newSubject = subjectSelect.value as ConditionSubject;
    const firstPredicate = PREDICATES_FOR_SUBJECT[newSubject][0];
    setRuleConditionAndAutogrow(rule, conditionIndex, {
      subject: newSubject,
      predicate: firstPredicate.value,
      param: getDefaultParam(newSubject, firstPredicate.value),
    });
    onChange({ rerender: true });
  });
  container.appendChild(subjectSelect);

  const predicates = PREDICATES_FOR_SUBJECT[condition.subject] ?? [];
  if (predicates.length > 1) {
    const predicateSelect = createSelect(selectStyle, disabled);
    predicateSelect.dataset.control = 'condition-predicate';
    predicates.forEach(predicate => {
      appendOption(predicateSelect, predicate.value, predicate.label, predicate.value === condition.predicate);
    });
    predicateSelect.addEventListener('change', () => {
      const newPredicate = predicateSelect.value as ConditionPredicate;
      setRuleConditionAndAutogrow(rule, conditionIndex, {
        ...condition,
        predicate: newPredicate,
        param: getDefaultParam(condition.subject, newPredicate),
      });
      onChange({ rerender: true });
    });
    container.appendChild(predicateSelect);
  } else if (predicates.length === 1) {
    const predicateLabel = document.createElement('span');
    predicateLabel.dataset.control = 'condition-predicate';
    predicateLabel.textContent = predicates[0].label;
    predicateLabel.style.cssText = 'color:#888;font-size:11px;flex-shrink:0;';
    container.appendChild(predicateLabel);
  }

  const paramElement = createConditionParamControl({
    rule,
    conditionIndex,
    condition,
    charId,
    disabled,
    selectStyle,
    lockedSkillTitle,
    onChange,
  });
  if (paramElement) container.appendChild(paramElement);
}

function createConditionParamControl(options: {
  rule: Rule;
  conditionIndex: number;
  condition: ConditionBlock;
  charId: string;
  disabled: boolean;
  selectStyle: string;
  lockedSkillTitle: string;
  onChange: (options?: { rerender?: boolean }) => void;
}): HTMLElement | null {
  const { rule, conditionIndex, condition, charId, disabled, selectStyle, lockedSkillTitle, onChange } = options;
  const { subject, predicate, param } = condition;

  if (subject === 'skill' && (predicate === 'is_ready' || predicate === 'is_recharging')) {
    const select = createSelect(selectStyle, disabled);
    select.dataset.control = 'condition-param';
    appendOption(select, '', text('editor.select.skillPlaceholder'), !param);
    appendSkillOptions(select, charId, param?.type === 'skill_id' ? param.value : null, lockedSkillTitle);
    select.addEventListener('change', () => {
      condition.param = select.value ? { type: 'skill_id', value: select.value } : null;
      setRuleConditionAndAutogrow(rule, conditionIndex, condition);
      onChange();
    });
    return select;
  }

  if (predicate === 'has_class') {
    const select = createSelect(selectStyle, disabled);
    select.dataset.control = 'condition-param';
    CLASS_OPTIONS.forEach(option => appendOption(select, option.value, option.label, param?.type === 'enemy_class' && param.value === option.value));
    select.addEventListener('change', () => {
      condition.param = { type: 'enemy_class', value: select.value as CharacterClass };
      setRuleConditionAndAutogrow(rule, conditionIndex, condition);
      onChange();
    });
    return select;
  }

  if (predicate === 'hp_below' || predicate === 'hp_above') {
    const select = createSelect(selectStyle, disabled);
    select.dataset.control = 'condition-param';
    getConditionPercentageOptions(charId, subject, predicate).forEach(option => {
      const item = document.createElement('option');
      item.value = String(option.value);
      item.textContent = option.disabled ? `${option.label} 🔒` : option.label;
      item.selected = param?.type === 'percentage' && param.value === option.value;
      item.disabled = option.disabled;
      if (option.title) item.title = option.title;
      select.appendChild(item);
    });
    select.addEventListener('change', () => {
      condition.param = { type: 'percentage', value: +select.value };
      setRuleConditionAndAutogrow(rule, conditionIndex, condition);
      onChange();
    });
    return select;
  }

  if (predicate === 'has_skill_tag') {
    const select = createSelect(selectStyle, disabled);
    select.dataset.control = 'condition-param';
    SKILL_TAG_OPTIONS.forEach(option => appendOption(select, option.value, option.label, param?.type === 'skill_tag' && param.value === option.value));
    select.addEventListener('change', () => {
      condition.param = { type: 'skill_tag', value: select.value as SkillTag };
      setRuleConditionAndAutogrow(rule, conditionIndex, condition);
      onChange();
    });
    return select;
  }

  if (predicate === 'applies_status') {
    const select = createSelect(selectStyle, disabled);
    select.dataset.control = 'condition-param';
    APPLIED_STATUS_OPTIONS.forEach(option => appendOption(select, option.value, option.label, param?.type === 'status_effect' && param.value === option.value));
    select.addEventListener('change', () => {
      condition.param = { type: 'status_effect', value: select.value as StatusEffect };
      setRuleConditionAndAutogrow(rule, conditionIndex, condition);
      onChange();
    });
    return select;
  }

  if (predicate === 'has_status') {
    const select = createSelect(selectStyle, disabled);
    select.dataset.control = 'condition-param';
    getConditionStatusOptions(charId, subject).forEach(option => {
      const item = document.createElement('option');
      item.value = option.value;
      item.textContent = option.disabled ? `${option.label} 🔒` : option.label;
      item.selected = param?.type === 'status_effect' && param.value === option.value;
      item.disabled = option.disabled;
      if (option.title) item.title = option.title;
      select.appendChild(item);
    });
    select.addEventListener('change', () => {
      condition.param = { type: 'status_effect', value: select.value as StatusEffect };
      setRuleConditionAndAutogrow(rule, conditionIndex, condition);
      onChange();
    });
    return select;
  }

  if (predicate === 'has_attack_type') {
    const select = createSelect(selectStyle, disabled);
    select.dataset.control = 'condition-param';
    ATTACK_TYPE_OPTIONS.forEach(option => appendOption(select, option.value, option.label, param?.type === 'attack_type' && param.value === option.value));
    select.addEventListener('change', () => {
      condition.param = { type: 'attack_type', value: select.value as AttackType };
      setRuleConditionAndAutogrow(rule, conditionIndex, condition);
      onChange();
    });
    return select;
  }

  return null;
}

export function appendActionControls(
  container: HTMLElement,
  options: {
    rule: Rule;
    charId: string;
    enemyNames: string[];
    priorityMode: boolean;
    disabled?: boolean;
    selectStyle: string;
    lockedSkillTitle: string;
    onChange: (options?: { rerender?: boolean }) => void;
  },
) {
  const { rule, charId, enemyNames, priorityMode, disabled = false, selectStyle, lockedSkillTitle, onChange } = options;

  const actionSelect = createSelect(`${selectStyle}min-width:150px;max-width:230px;`, disabled);
  actionSelect.dataset.control = 'action-type';
  const actionOptions = priorityMode
    ? ACTION_TYPE_OPTIONS.filter(option => option.value !== 'switch_target')
    : ACTION_TYPE_OPTIONS;
  actionOptions.forEach(option => appendOption(actionSelect, option.value, option.label, option.value === rule.action.type));
  actionSelect.addEventListener('change', () => {
    const newType = actionSelect.value as ActionType;
    rule.action = { type: newType, param: getDefaultActionParam(newType) };
    onChange({ rerender: true });
  });
  container.appendChild(actionSelect);

  const paramElement = createActionParamControl({
    rule,
    charId,
    enemyNames,
    disabled,
    selectStyle,
    lockedSkillTitle,
    onChange,
  });
  if (paramElement) container.appendChild(paramElement);
}

function getDefaultActionParam(type: ActionType): ActionParam {
  if (type === 'switch_target') return { type: 'target_priority', value: 'lowest_hp' };
  return null;
}

function createActionParamControl(options: {
  rule: Rule;
  charId: string;
  enemyNames: string[];
  disabled: boolean;
  selectStyle: string;
  lockedSkillTitle: string;
  onChange: (options?: { rerender?: boolean }) => void;
}): HTMLElement | null {
  const { rule, charId, enemyNames, disabled, selectStyle, lockedSkillTitle, onChange } = options;
  const { type, param } = rule.action;

  if (type === 'use_skill') {
    const select = createSelect(selectStyle, disabled);
    select.dataset.control = 'action-param';
    appendOption(select, '', text('editor.select.skillPlaceholder'), !param);
    appendSkillOptions(select, charId, param?.type === 'skill_id' ? param.value : null, lockedSkillTitle);
    select.addEventListener('change', () => {
      rule.action.param = select.value ? { type: 'skill_id', value: select.value } : null;
      onChange();
    });
    return select;
  }

  if (type === 'switch_target') {
    const select = createSelect(selectStyle, disabled);
    select.dataset.control = 'action-param';
    const options = getSwitchTargetParamOptions(enemyNames);
    options.forEach(option => {
      appendOption(
        select,
        option.key,
        option.label,
        param?.type === option.param?.type && (param as any)?.value === (option.param as any)?.value,
      );
    });
    if ([...select.options].every(option => !option.selected)) select.selectedIndex = 0;
    select.addEventListener('change', () => {
      const found = options.find(option => option.key === select.value);
      if (found) rule.action.param = { ...found.param } as ActionParam;
      onChange();
    });
    return select;
  }

  return null;
}

export function appendRuleAnalyzerFeedback(
  container: HTMLElement,
  options: {
    rule: Rule;
    charId: string;
    scriptVersion?: 1 | 2 | 3;
    allRules?: Rule[];
    targetPriorities?: TargetPriorityRule[];
    compact?: boolean;
    onChange: (options?: { rerender?: boolean }) => void;
  },
) {
  const { rule, charId, scriptVersion, allRules, targetPriorities, compact = false, onChange } = options;
  const analysis = analyzeRule(rule, { charId, scriptVersion, allRules, targetPriorities });
  if (analysis.suggestions.length === 0 && analysis.warnings.length === 0) return;

  const panel = document.createElement('div');
  panel.dataset.ruleAnalyzer = rule.id;
  panel.style.cssText = compact
    ? 'flex-basis:100%;margin-top:3px;display:flex;flex-direction:column;align-items:flex-start;gap:5px;font-size:11px;line-height:1.4;'
    : 'flex-basis:100%;margin-left:44px;margin-top:3px;display:flex;flex-direction:column;align-items:flex-start;gap:5px;font-size:11px;line-height:1.4;';

  analysis.warnings.forEach((warning) => {
    const row = document.createElement('div');
    row.dataset.ruleWarning = warning.id;
    row.style.cssText = 'display:inline-flex;gap:6px;align-items:center;flex-wrap:wrap;width:fit-content;max-width:100%;padding:6px 8px;border-radius:7px;background:#331c1c;border:1px solid #7a3838;color:#ffd6d6;';

    const text = document.createElement('span');
    text.style.cssText = 'flex:0 1 auto;min-width:0;';
    text.textContent = warning.message;
    row.appendChild(text);

    if (warning.applyLabel && allRules) {
      const button = document.createElement('button');
      button.dataset.ruleWarningApply = warning.id;
      button.textContent = warning.applyLabel;
      button.style.cssText = 'border:none;cursor:pointer;border-radius:7px;font-weight:bold;font-size:11px;padding:5px 8px;background:#7a2d2d;color:#fff;';
      button.addEventListener('click', () => {
        applyRuleWarning(allRules, warning);
        onChange({ rerender: true });
      });
      row.appendChild(button);
    }
    panel.appendChild(row);
  });

  analysis.suggestions.forEach((suggestion) => {
    const row = document.createElement('div');
    row.dataset.ruleSuggestionRow = suggestion.id;
    row.style.cssText = 'display:inline-flex;gap:6px;align-items:center;flex-wrap:wrap;width:fit-content;max-width:100%;padding:6px 8px;border-radius:7px;background:#152537;border:1px solid #31577c;color:#cfe7ff;';

    const text = document.createElement('span');
    text.style.cssText = 'flex:0 1 auto;min-width:0;';
    text.textContent = suggestion.message;
    row.appendChild(text);

    const button = document.createElement('button');
    button.dataset.ruleSuggestion = suggestion.id;
    button.textContent = suggestion.applyLabel;
    button.style.cssText = 'border:none;cursor:pointer;border-radius:7px;font-weight:bold;font-size:11px;padding:5px 8px;background:#2f8cff;color:#fff;';
    button.addEventListener('click', () => {
      applyRuleSuggestion(rule, suggestion);
      onChange({ rerender: true });
    });
    row.appendChild(button);
    panel.appendChild(row);
  });

  container.appendChild(panel);
}
