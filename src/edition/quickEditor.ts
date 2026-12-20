import { getCharacterDisplayName, text } from '../content/texts';
import { archetype } from '../core/forging';
import { FIELD_ORDERS, fieldOrderLabel, isFieldOrder } from '../content/fieldOrders';
import { levelManager } from '../core/levelManager';
import { HERO_TRIALS } from '../core/heroTrials';
import { roster } from '../core/roster';
import type { FieldOrder } from '../core/tacticalField';
import { worldMap } from '../core/worldMap';
import {
  getActionLabel,
  getCharacterSkillDefs,
  getConditionLabel,
  getConditionPercentageOptions,
  getSwitchTargetParamOptions,
  SUBJECT_OPTIONS,
  type ConditionBlock,
  getRuleConditions,
  getTargetPrioritySelectorLabel,
  scriptEngine,
  type CharacterScript,
  type Rule,
  type TargetPrioritySelector,
} from '../core/scriptEngine';
import { chooseCondition, healthThreshold, paramChoices, quickPredicates } from './quickConditions';
import { createCompatMigrationBanner } from '../ui/scriptEditorControls';
import {
  addQuickRule,
  defaultCondition,
  editQuickCondition,
  editQuickRule,
  removeQuickTarget,
  setQuickAction,
  setQuickCondition,
  setQuickTarget,
} from './quickRules';
import { OrderHistory } from './orderHistory';
import './quickEditor.css';

interface EditorParams {
  charId: string;
  enemyNames: string[];
  party?: { charId: string; name: string; entityId: string }[];
  select?: (id: string) => void;
  read: () => CharacterScript;
  apply: (script: CharacterScript) => void;
  flow?: () => void;
}

export type QuickEditorFactory = (params: EditorParams) => HTMLElement;

const paths = {
  undo: 'M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2',
  redo: 'm15 5 6 6-6 6m6-6H10a6 6 0 0 0-6 6v2',
  up: 'm6 15 6-6 6 6',
  down: 'm6 9 6 6 6-6',
  copy: 'M8 8h12v13H8zM15 5V3H3v12h2',
  trash: 'M3 6h18M9 6V3h6v3m3 0-1 15H7L6 6m4 4v7m4-7v7',
  drag: 'M9 6h.1M15 6h.1M9 12h.1M15 12h.1M9 18h.1M15 18h.1',
  close: 'M6 6l12 12M18 6 6 18',
  flow: 'M3 3h7v7H3zM14 14h7v7h-7zM10 6h7v8M6 10v7h8',
  aim: 'M5 12a7 7 0 1 1 14 0 7 7 0 1 1-14 0M2 12h5m10 0h5M12 2v5m0 10v5M12 12h.1',
  next: 'M2 12h19m-6-6 6 6-6 6',
  add: 'M5 12h14M12 5v14',
  check: 'm4 12 5 5L20 6',
  magic: 'M4 20 16 8m-4 4 3 3M5 4v6M2 7h6m10 7v6m-3-3h6M18 2v5m-2.5-2.5h5',
  evade: 'M18 12a8 8 0 1 1-7-8M9 15 21 3m-7 0h7v7',
  interrupt: 'm14 2-4 6m-4 6h5l-1 8 10-13h-4m-13-5 18 16',
  distance: 'M2 12h20m-16-5-4 5 4 5m12-10 4 5-4 5M12 4v3m0 10v3',
  retreat: 'm11 5-7 7 7 7m9-14-7 7 7 7',
  guard: 'm12 2 9 4v5c0 5-4 9-9 11-5-2-9-6-9-11V6ZM8 12h8m-4-4v8',
  flank: 'M10 15a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-6 4c7 5 17 1 17-8 0-4-4-8-8-8M17 1l-5 2 4 4',
};

function sign(name: keyof typeof paths) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'qo-icon');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = '<path d="' + paths[name] + '"/>';
  return svg;
}

function el(tag: string, cls: string, label = '') {
  const node = document.createElement(tag);
  node.className = cls;
  if (label) node.textContent = label;
  return node;
}

function button(label: string, click: () => void, icon?: keyof typeof paths, compact = false) {
  const node = document.createElement('button');
  node.type = 'button';
  node.onclick = click;
  node.title = label;
  node.setAttribute('aria-label', label);
  if (icon) node.append(sign(icon));
  if (!compact) node.append(label);
  return node;
}

function skillKey(rule: Rule) {
  const { action } = rule;
  if (action.type === 'maneuver' && action.param?.type === 'maneuver') return action.param.value;
  if (action.type !== 'use_skill') return action.type;
  if (action.param?.type === 'skill_id') return action.param.value;
}

function conditionLabel(rule: Rule, charId: string) {
  return getRuleConditions(rule)
    .map((c, i) => {
      if (
        (c.predicate === 'hp_below' || c.predicate === 'hp_above') &&
        c.param?.type === 'percentage' &&
        c.subject !== 'skill'
      ) {
        const name = { self: 'героя', ally: 'союзника', current_enemy: 'цели', any_enemy: 'любого врага' }[
          c.subject
        ];
        return 'Здоровье ' + name + (c.predicate === 'hp_below' ? ' < ' : ' > ') + c.param.value + '%';
      }
      if (c.subject === 'skill' && c.predicate === 'is_ready' && c.param?.value === skillKey(rule))
        return i ? 'приём готов' : 'Приём готов';
      if (c.subject === 'any_enemy' && c.predicate === 'exists') return 'Есть враг';
      if (c.subject === 'current_enemy' && c.predicate === 'exists') return 'Есть цель';
      return getConditionLabel(c, charId);
    })
    .join(' и ');
}

interface Choice {
  label: string;
  value: string;
  disabled?: boolean;
  title?: string;
}

function dropdown<T extends Choice>(
  label: string,
  choices: T[],
  selected: string,
  choose: (option: T) => void,
) {
  const select = document.createElement('select');
  select.setAttribute('aria-label', label);
  for (const choice of choices) {
    const option = new Option(
      choice.label + (choice.disabled && choice.value ? ' · закрыто' : ''),
      choice.value,
    );
    option.disabled = !!choice.disabled;
    if (choice.title) option.title = choice.title;
    select.add(option);
  }
  if (!choices.some((option) => option.value === selected)) {
    const saved = new Option(selected || 'Выбрать', selected);
    saved.disabled = true;
    select.add(saved);
  }
  select.value = selected;
  select.title = select.selectedOptions[0]?.title || label;
  select.onchange = () => {
    const choice = choices.find((item) => item.value === select.value);
    if (choice && !choice.disabled) choose(choice);
  };
  return select;
}

function healthSlider(charId: string, c: ConditionBlock, replace: (value: ConditionBlock) => void) {
  const group = el('div', 'qo-health');
  const hp = c.param?.type === 'percentage' ? c.param.value : 50;
  const range = document.createElement('input');
  range.type = 'range';
  range.min = '1';
  range.max = c.predicate === 'hp_above' && hp < 100 ? '99' : '100';
  range.value = String(hp);
  range.setAttribute('aria-label', 'Порог здоровья в процентах');
  const locks = getConditionPercentageOptions(charId, c.subject, c.predicate).filter((item) => item.disabled);
  range.title = locks.map((item) => item.label + ' · ' + item.title).join('\n');
  const value = el('strong', '', hp + '%');
  range.oninput = () => {
    range.value = String(healthThreshold(charId, c.subject, c.predicate, range.valueAsNumber, hp));
    value.textContent = range.value + '%';
  };
  range.onchange = () => replace({ ...c, param: { type: 'percentage', value: range.valueAsNumber } });
  group.append(range, value);
  return group;
}

function conditions(
  script: CharacterScript,
  rule: Rule,
  charId: string,
  apply: (script: CharacterScript) => void,
  field: boolean,
) {
  const tray = el('div', 'qo-tray');
  const list = getRuleConditions(rule);
  const edit = (index: number, value: ConditionBlock | null) =>
    apply(editQuickCondition(script, rule.id, index, value));
  list.forEach((c, index) => {
    const row = el('div', 'qo-check');
    row.dataset.quickCondition = String(index);
    const replace = (value: ConditionBlock) => edit(index, value);
    const who = dropdown('Кого проверяем', SUBJECT_OPTIONS, c.subject, (option) =>
      replace(chooseCondition(charId, c, option.value, c.predicate, skillKey(rule), field)),
    );
    who.dataset.quickWho = '';
    const what = dropdown('Проверка', quickPredicates(c.subject, field, c.predicate), c.predicate, (option) =>
      replace(chooseCondition(charId, c, c.subject, option.value, skillKey(rule), field)),
    );
    what.dataset.quickPredicate = '';
    row.append(el('span', 'qo-join', index ? 'И' : 'Если'), who, what);
    if (c.predicate === 'hp_below' || c.predicate === 'hp_above') {
      row.append(healthSlider(charId, c, replace));
    } else {
      const choices = paramChoices(charId, c.subject, c.predicate).map((option) => ({
        ...option,
        value: String(option.param.value),
      }));
      if (choices.length) {
        const param = dropdown('Значение', choices, String(c.param?.value ?? ''), (option) =>
          replace({ ...c, param: option.param }),
        );
        param.dataset.quickParam = '';
        row.append(param);
      }
    }
    const remove = button('Убрать условие', () => edit(index, null), 'close', true);
    remove.dataset.quickRemoveCondition = '';
    if (list.length === 1) {
      const base = defaultCondition(rule.action, script.version);
      remove.disabled =
        c.subject === base.subject && c.predicate === base.predicate && c.param?.value === base.param?.value;
      remove.title = remove.disabled ? 'Нужна хотя бы одна проверка' : 'Вернуть исходное условие';
    }
    row.append(remove);
    tray.append(row);
  });

  const bar = el('div', 'qo-tactics');
  const health = (subject: 'ally' | 'self' | 'current_enemy', value: number): ConditionBlock => ({
    subject,
    predicate: 'hp_below',
    param: { type: 'percentage', value },
  });
  const support: ConditionBlock = {
    subject: 'current_enemy',
    predicate: 'has_class',
    param: { type: 'enemy_class', value: 'support' },
  };
  const presets = [
    { id: 'target', label: 'Здоровье цели < 50%', condition: health('current_enemy', 50) },
    { id: 'support', label: 'Цель — поддержка', condition: support },
    { id: 'ally', label: 'Здоровье союзника < 70%', condition: health('ally', 70) },
    { id: 'self', label: 'Здоровье героя < 30%', condition: health('self', 30) },
  ];
  if (field) {
    presets.unshift(
      { id: 'danger', label: 'В опасном круге', condition: { subject: 'self', predicate: 'in_danger', param: null } },
      { id: 'casting', label: 'Враг готовит удар', condition: { subject: 'any_enemy', predicate: 'winding_up', param: null } },
      { id: 'near', label: 'Враг рядом', condition: { subject: 'self', predicate: 'enemy_near', param: null } },
    );
  }
  if (rule.action.type === 'use_skill') {
    presets.unshift({
      id: 'ready',
      label: 'Приём готов',
      condition: defaultCondition(rule.action, script.version),
    });
  }
  const available = presets.filter(
    ({ condition: preset }) =>
      !list.some(
        (c) =>
          c.subject === preset.subject &&
          c.predicate === preset.predicate &&
          (c.subject !== 'skill' || c.param?.value === preset.param?.value),
      ),
  );
  const add = button(
    'Условие',
    () => {
      const value = available.find((item) => item.id !== 'ready')?.condition ?? {
        subject: 'self',
        predicate: 'hp_above',
        param: { type: 'percentage', value: 30 },
      };
      edit(list.length, value);
    },
    'add',
  );
  add.dataset.quickAddCondition = '';
  add.title = 'Добавить условие. Приказ сработает, когда выполняются все проверки.';
  bar.append(add);
  for (const { id, label, condition } of available) {
    const chip = button(label, () => {
      if (
        condition.subject === 'ally' &&
        !list.some((item) => item.predicate === 'hp_below' && item.subject !== 'any_enemy')
      ) {
        apply(setQuickCondition(script, rule.id, 'ally', 70));
      } else edit(list.length, condition);
    });
    chip.dataset.quickTactic = id;
    chip.title = 'Добавить проверку «' + label + '»';
    bar.append(chip);
  }
  tray.append(bar);
  if (rule.action.type === 'wait') {
    tray.append(
      el(
        'small',
        'qo-tip',
        script.version === 3
          ? 'Герой ждёт, только когда не может выполнить другие приказы.'
          : 'Герой ждёт и пропускает приказы ниже по списку.',
      ),
    );
  } else if (script.version === 3 && list.some((c) => c.subject === 'any_enemy')) {
    tray.append(
      el(
        'small',
        'qo-tip',
        'Проверка «Любой враг» выбирает первого подходящего врага. Для выбранной цели используй «Текущий враг».',
      ),
    );
  }
  return tray;
}

function targets(
  script: CharacterScript,
  names: string[],
  apply: (next: CharacterScript) => void,
  preview: (next: CharacterScript) => void,
) {
  const group = el('div', 'qo-targets');
  group.append(sign('aim'), el('span', 'qo-label', 'Цель атаки'));
  if (script.version === 1) {
    group.append('Выбор цели задают приказы смены цели');
    return group;
  }
  const current = script.targetPriorities.find((p) => p.enabled)?.selector;
  const items: TargetPrioritySelector[] = [
    { type: 'target_priority', value: 'any' },
    { type: 'target_priority', value: 'lowest_hp' },
    { type: 'enemy_class', value: 'support' },
    ...names.map((value) => ({ type: 'enemy_name' as const, value })),
  ];
  if (current) items.push(current);
  const keys = new Set<string>();
  for (const selector of items) {
    const key = selector.type + '-' + selector.value;
    if (keys.has(key)) continue;
    keys.add(key);
    const raw =
      selector.type === 'enemy_class' && selector.value === 'support'
        ? 'Поддержка'
        : selector.value === 'lowest_hp'
          ? 'Меньше здоровья'
          : selector.value === 'any'
            ? 'Любой враг'
            : getTargetPrioritySelectorLabel(selector);
    const pick = () => setQuickTarget(script, selector);
    const chip = button(raw, () => apply(pick()));
    chip.onpointerenter = () => preview(pick());
    chip.onpointerleave = () => preview(script);
    chip.onfocus = () => preview(pick());
    chip.onblur = () => preview(script);
    chip.dataset.quickTarget = key;
    const active = current
      ? selector.type === current.type && selector.value === current.value
      : selector.value === 'any';
    chip.setAttribute('aria-pressed', String(active));
    if (active) chip.prepend(sign('check'));
    group.append(chip);
  }
  const choices = getSwitchTargetParamOptions()
    .filter(({ param }) => param && !keys.has(param.type + '-' + param.value))
    .map((item) => ({ ...item, value: item.key }));
  const more = dropdown(
    'Другие цели атаки',
    [{ value: '', label: 'Ещё цели', param: null, disabled: true }, ...choices],
    '',
    ({ param }) => {
      if (param && param.type !== 'skill_id' && param.type !== 'maneuver') apply(setQuickTarget(script, param));
    },
  );
  more.dataset.quickMoreTargets = '';
  group.append(more);
  return group;
}

function fallbackTargets(script: CharacterScript, apply: (next: CharacterScript) => void) {
  if (script.version === 1) return;
  const rest = script.targetPriorities.filter((item) => item.enabled).slice(1);
  if (!rest.length) return;
  const strip = el('div', 'qo-fallbacks');
  strip.append(el('span', '', 'Далее'));
  rest.forEach(({ id, selector }, index) => {
    const name = getTargetPrioritySelectorLabel(selector);
    const chip = el('span', 'qo-fallback');
    const promote = button(index + 2 + ' · ' + name, () => apply(setQuickTarget(script, selector)));
    promote.title = 'Сделать первой целью';
    const remove = button(
      'Убрать приоритет «' + name + '»',
      () => apply(removeQuickTarget(script, id)),
      'close',
      true,
    );
    remove.dataset.quickRemoveTarget = id;
    chip.append(promote, remove);
    strip.append(chip);
  });
  return strip;
}

export function createQuickEditor() {
  const histories = new Map<string, OrderHistory>();
  const historyFor = (charId: string) => {
    const log = histories.get(charId) ?? new OrderHistory();
    histories.set(charId, log);
    return log;
  };
  const quickEditor: QuickEditorFactory = (params) => board(params, historyFor(params.charId));
  function rememberOrder(charId: string, before: CharacterScript, next: CharacterScript) {
    const history = historyFor(charId);
    history.sync(before);
    history.push(next);
  }
  return { quickEditor, rememberOrder, clearHistory: () => histories.clear() };
}

function emblem(id: string | undefined, icon: string) {
  const mark = el('i', 'qo-emblem');
  if (id && isFieldOrder(id)) {
    mark.dataset.maneuver = id;
    mark.append(sign(id));
  } else mark.textContent = icon;
  return mark;
}

function availableActions(charId: string, version: CharacterScript['version'], orders: FieldOrder[]) {
  return [
    ...orders.map(id => ({
      id, name: FIELD_ORDERS[id].name, description: FIELD_ORDERS[id].hint, icon: '', cooldown: 0,
    })),
    ...getCharacterSkillDefs(charId),
    {
      id: 'attack',
      name: 'Обычная атака',
      icon: '⚔',
      description: 'Атаковать, если есть враг',
      cooldown: 0,
    },
    {
      id: 'wait',
      name: 'Ждать',
      icon: '⏸',
      description: version === 3 ? 'В последнюю очередь' : 'Пропустить ход',
      cooldown: 0,
    },
    ...(version === 1
      ? [
          {
            id: 'switch_target',
            name: 'Сменить цель',
            icon: '🎯',
            description: 'При выполнении условий',
            cooldown: 0,
          },
        ]
      : []),
  ];
}

function board(params: EditorParams, history: OrderHistory) {
  const root = el('section', 'orders-board');
  const { charId } = params;
  const contact = worldMap.getJourney()?.contact;
  const field = params.party
    ? levelManager.currentLevel >= 15
    : (worldMap.getNodeById(contact ?? '')?.levelId ?? 0) >= 15
      || worldMap.getState('s13') !== 'locked'
      || HERO_TRIALS.some(trial => worldMap.getState(trial.id) !== 'locked');
  const allies = (params.party?.map(hero => hero.charId) ?? roster.getUnlocked().map(hero => hero.id))
    .filter(id => id !== charId);
  const guarded = allies.filter(id => archetype(id) !== 'paladin');
  const guardDefault = guarded.find(id => archetype(id) === 'healer') ?? guarded[0];
  const orders: FieldOrder[] = [];
  if (field) {
    const model = archetype(charId);
    orders.push('evade', 'interrupt');
    if (model === 'paladin' && guardDefault) orders.push('guard');
    orders.push(model === 'kaios' || model === 'paladin' ? 'flank' : 'distance', 'retreat');
  }
  let maneuvers = field;
  root.dataset.quickHero = charId;
  let expanded: string | undefined;
  let dragging: { rule?: string; skill?: string } | undefined;
  let focusRule: string | undefined;
  const header = el('header', 'qo-header');
  const grid = el('div', 'qo-grid');
  const palette = el('div', 'qo-palette');
  const content = el('div', 'qo-content');
  const rows = el('div', 'qo-rows');
  grid.append(palette, content);
  root.append(header, grid);
  history.sync(params.read());

  const actor = params.party?.find((member) => member.charId === charId);
  function preview(script: CharacterScript) {
    if (!actor || script.version === 1) return;
    if (
      !script.targetPriorities.length &&
      !script.rules.some((rule) => rule.enabled && rule.action.type === 'attack')
    ) {
      delete root.dataset.quickAim;
      return;
    }
    root.dataset.quickAim = scriptEngine.previewPriorityTarget(actor.entityId, script.targetPriorities) ?? '';
  }

  function apply(next: CharacterScript, saved = 'Сохранено', fromHistory = false) {
    // A workshop commit synchronously rebuilds the same hero's arena editor.
    if (!fromHistory) history.push(next);
    params.apply(next);
    history.sync(params.read());
    render(saved);
  }

  function go(delta: 1 | -1) {
    const script = history.move(delta);
    if (script) apply(script, delta === 1 ? 'Повторено' : 'Отменено', true);
  }

  function toolbar(saved: string) {
    const people = el('div', 'qo-heroes');
    if (params.party && params.party.length > 1) {
      for (const member of params.party) {
        const tab = button(member.name, () => params.select?.(member.charId));
        tab.dataset.quickSelect = member.charId;
        tab.setAttribute('aria-pressed', String(member.charId === charId));
        people.append(tab);
      }
    } else people.append(el('strong', 'qo-name', getCharacterDisplayName(charId)));
    const note = el('span', 'qo-notice', saved);
    note.setAttribute('role', 'status');
    if (saved) note.prepend(sign('check'));
    const undo = button('Отменить', () => go(-1), 'undo', true);
    undo.dataset.quickUndo = 'true';
    undo.title = 'Отменить (Ctrl / ⌘ Z)';
    undo.disabled = !history.canUndo;
    const redo = button('Повторить', () => go(1), 'redo', true);
    redo.dataset.quickRedo = 'true';
    redo.title = 'Повторить (Ctrl / ⌘ Shift Z)';
    redo.disabled = !history.canRedo;
    header.replaceChildren(people, note, undo, redo);
    if (params.flow) header.append(button('Схема', params.flow, 'flow'));
  }

  function moveStart(node: HTMLElement, item: typeof dragging) {
    node.draggable = true;
    node.ondragstart = (event) => {
      if (!event.dataTransfer) return;
      dragging = item;
      event.dataTransfer.setData('text/plain', node.getAttribute('aria-label') ?? '');
      event.dataTransfer.effectAllowed = item?.rule ? 'move' : 'copy';
      root.classList.add('qo-drag');
    };
    node.ondragend = stop;
  }

  function stop() {
    dragging = undefined;
    root.classList.remove('qo-drag');
    rows.querySelectorAll('.qo-drop').forEach((item) => item.classList.remove('qo-drop'));
  }

  function insert(script: CharacterScript, key: string, index?: number) {
    const next = addQuickRule(script, key, index, guardDefault);
    focusRule = next.rules.find((rule) => skillKey(rule) === key)?.id;
    if (key === 'ally_heal' || key === 'wait' || key === 'switch_target') expanded = focusRule;
    apply(next, 'Приказ добавлен');
  }

  function renderPalette(script: CharacterScript, actions: ReturnType<typeof availableActions>) {
    const heading = el('div', 'qo-heading');
    const batchActions = actions.filter((item) => !isFieldOrder(item.id) && item.id !== 'wait' && item.id !== 'switch_target');
    const all = button(
      'Добавить все',
      () => {
        const batch = batchActions.reduce((s, item) => addQuickRule(s, item.id), script);
        apply(batch, 'Приказы добавлены');
      },
      'magic',
      field,
    );
    all.dataset.quickAll = 'true';
    all.title = 'Добавить недостающие приёмы и обычную атаку';
    if (field) {
      const modes = el('div', 'qo-modes');
      for (const [id, label] of [['field', 'Манёвры'], ['skills', 'Приёмы']]) {
        const mode = button(label, () => {
          maneuvers = id === 'field';
          renderPalette(script, actions);
          palette.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({ preventScroll: true });
        });
        mode.dataset.quickPalette = id;
        mode.setAttribute('aria-pressed', String(maneuvers === (id === 'field')));
        modes.append(mode);
      }
      heading.append(modes);
      if (!maneuvers) heading.append(all);
    } else heading.append(el('span', 'qo-label', 'Действия'), all);
    const list = el('div', 'qo-skills');
    let missing = 0;
    for (const action of actions) {
      if (maneuvers !== isFieldOrder(action.id)) continue;
      const match = script.rules.find((r) => skillKey(r) === action.id);
      if (!match && batchActions.includes(action)) missing++;
      const item = button(
        (match ? 'Настроить ' : 'Добавить ') + action.name,
        () => {
          if (!match) return insert(script, action.id);
          focusRule = match.id;
          expanded = expanded === match.id ? undefined : match.id;
          render();
        },
        undefined,
        true,
      );
      item.dataset.quickAdd = action.id;
      item.dataset.present = String(!!match);
      const detail =
        action.id === 'attack'
          ? 'Пока есть враг'
          : action.id === 'ally_heal'
            ? 'Здоровье ниже 70%'
            : action.cooldown
              ? action.cooldown + ' с · по готовности'
              : (action.description ?? '');
      item.title = (action.description ?? detail) + (match ? ' · В списке приказов' : '');
      const info = el('span', 'qo-info');
      info.append(
        el('b', '', action.name),
        el('small', '', match ? (match.enabled ? 'В приказах' : 'Отключено') : detail),
      );
      item.append(emblem(action.id, action.icon), info, sign(match ? 'check' : 'add'));
      if (!match) moveStart(item, { skill: action.id });
      list.append(item);
    }
    all.disabled = !missing;
    palette.replaceChildren(heading, list);
  }

  function renderRow(
    script: CharacterScript,
    rule: Rule,
    index: number,
    actions: ReturnType<typeof availableActions>,
  ) {
    const row = el('div', 'qo-row');
    const key = skillKey(rule);
    const param = rule.action.param;
    const maneuver = param?.type === 'maneuver' ? param : null;
    if (maneuver) row.dataset.maneuver = maneuver.value;
    row.dataset.quickRule = rule.id;
    row.dataset.quickSkill = key ?? rule.action.type;
    row.dataset.enabled = String(rule.enabled);
    const action = actions.find((a) => a.id === key);
    const name =
      key === 'switch_target' || maneuver
        ? getActionLabel(rule.action, charId)
        : (action?.name ?? getActionLabel(rule.action, charId));
    const grip = el('span', 'qo-grip', String(index + 1).padStart(2, '0'));
    grip.title = 'Перетащи, чтобы изменить порядок';
    grip.prepend(sign('drag'));
    const condition = button(conditionLabel(rule, charId), () => {
      expanded = expanded === rule.id ? undefined : rule.id;
      focusRule = rule.id;
      render();
    });
    condition.className = 'qo-if';
    condition.setAttribute('aria-expanded', String(expanded === rule.id));
    condition.title = 'Настроить условия · ' + condition.textContent;
    condition.prepend(el('span', 'qo-label', 'Если'));
    condition.append(sign('down'));
    const then = el('label', 'qo-then');
    const label = el('span', 'qo-info');
    label.append(el('b', '', name));
    if (maneuver && !field) label.append(el('small', '', 'В испытаниях и главе IV'));
    else if (maneuver?.value === 'guard' && !allies.includes(maneuver.allyCharId ?? ''))
      label.append(el('small', '', 'Вне отряда'));
    else if (maneuver?.value === 'guard')
      label.append(el('small', '', 'Держаться рядом с союзником'));
    if (rule.label && rule.label !== name && rule.label.replace(' -> ', ' → ') !== text('ruleTemplate.rule.firstOrderAttack'))
      label.append(el('small', '', rule.label));
    const choices = actions.flatMap(({ id, name }) => id === 'guard'
      ? guarded.map(ally => ({ value: 'guard:' + ally, label: fieldOrderLabel('guard', ally) }))
      : [{ value: id, label: name }]);
    const selected = maneuver?.value === 'guard' ? 'guard:' + maneuver.allyCharId : key ?? name;
    if (maneuver && !choices.some(option => option.value === selected))
      choices.push({ value: selected, label: name });
    const selectAction = dropdown(
      'Изменить действие',
      choices,
      selected,
      (option) => {
        focusRule = rule.id;
        if (option.value === 'wait' || option.value === 'switch_target') expanded = rule.id;
        if (option.value.startsWith('guard:'))
          apply(setQuickAction(script, rule.id, 'guard', undefined, option.value.slice(6)));
        else apply(setQuickAction(script, rule.id, option.value));
      },
    );
    selectAction.dataset.quickAction = '';
    then.append(emblem(key, action?.icon ?? '⚙'), label, sign('down'), selectAction);
    const tools = el('div', 'qo-tools');
    function edit(command: Parameters<typeof editQuickRule>[2]) {
      const next = editQuickRule(script, rule.id, command);
      focusRule = command === 'duplicate' ? next.rules[index + 1].id : rule.id;
      if (command === 'duplicate') expanded = focusRule;
      if (command === 'delete' && expanded === rule.id) expanded = undefined;
      apply(
        next,
        command === 'delete' ? 'Удалено' : command === 'duplicate' ? 'Копия добавлена' : 'Сохранено',
      );
    }
    const enabled = button(rule.enabled ? 'Выключить' : 'Включить', () => edit('toggle'), undefined, true);
    enabled.className = 'qo-toggle';
    enabled.setAttribute('aria-pressed', String(rule.enabled));
    const up = button('Поднять', () => edit(index - 1), 'up', true);
    up.disabled = index === 0;
    const down = button('Опустить', () => edit(index + 1), 'down', true);
    down.disabled = index === script.rules.length - 1;
    const remove = button('Удалить', () => edit('delete'), 'trash', true);
    remove.className = 'qo-delete';
    tools.append(
      enabled,
      up,
      down,
      button('Дублировать', () => edit('duplicate'), 'copy', true),
      remove,
    );
    row.append(grip, condition, sign('next'), then, tools);
    if (expanded === rule.id) {
      moveStart(grip, { rule: rule.id });
      const tray = conditions(script, rule, charId, (next) => {
        const added = getRuleConditions(next.rules[index]).length > getRuleConditions(rule).length;
        apply(next);
        if (added) rows.querySelector('.qo-tactics')?.scrollIntoView({ block: 'nearest' });
      }, field || !!maneuver);
      if (rule.action.type === 'switch_target' && script.version === 1) {
        const choices = getSwitchTargetParamOptions(params.enemyNames).map((item) => ({
          ...item,
          value: item.key,
        }));
        const selected = choices.find(
          ({ param }) => param?.type === rule.action.param?.type && param?.value === rule.action.param?.value,
        );
        const target = dropdown('Сменить цель на', choices, selected?.value ?? '', (option) => {
          if (option.param && option.param.type !== 'skill_id' && option.param.type !== 'maneuver')
            apply(setQuickAction(script, rule.id, 'switch_target', option.param));
        });
        target.dataset.quickSwitch = '';
        tray.prepend(target);
      }
      row.append(tray);
    } else moveStart(row, { rule: rule.id });
    row.ondragover = (event) => {
      if (!dragging || dragging.rule === rule.id) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = dragging.rule ? 'move' : 'copy';
      row.classList.add('qo-drop');
    };
    row.ondragleave = (event) => {
      if (!row.contains(event.relatedTarget as Node | null)) row.classList.remove('qo-drop');
    };
    row.ondrop = (event) => {
      event.preventDefault();
      const item = dragging;
      stop();
      if (item?.rule && item.rule !== rule.id) {
        focusRule = item.rule;
        apply(editQuickRule(script, item.rule, index), 'Порядок изменён');
      } else if (item?.skill) insert(script, item.skill, index);
    };
    return row;
  }

  function render(saved = '') {
    const script = params.read();
    const active = document.activeElement;
    const focused =
      active instanceof HTMLElement && root.contains(active)
        ? {
            id: active.closest<HTMLElement>('[data-quick-rule]')?.dataset.quickRule,
            check: active.closest<HTMLElement>('[data-quick-condition]')?.dataset.quickCondition,
            label: active.getAttribute('aria-label'),
          }
        : null;
    const previous = rows.scrollTop;
    const oldChecks = rows.querySelector('.qo-tactics')?.scrollLeft ?? 0;
    const priorPalette = palette.querySelector('.qo-skills');
    const oldTop = priorPalette?.scrollTop ?? 0;
    const oldPaletteLeft = priorPalette?.scrollLeft ?? 0;
    toolbar(saved);
    const actions = availableActions(charId, script.version, orders);
    renderPalette(script, actions);
    const newPalette = palette.querySelector('.qo-skills')!;
    newPalette.scrollTop = oldTop;
    newPalette.scrollLeft = oldPaletteLeft;
    const items = script.rules.map((rule, i) => renderRow(script, rule, i, actions));
    const line = el('div', 'qo-heading');
    const help =
      script.version === 3
        ? field
          ? 'Уход из круга и прерывание важнее приёмов. Из двух срочных приказов сработает верхний.'
          : 'Приём важнее атаки. При равенстве сработает верхний приказ.'
        : 'Сработает первый подходящий приказ сверху вниз.';
    line.title = help;
    line.append(
      el('span', 'qo-label', 'Приказы · ' + items.length),
      fallbackTargets(script, apply) ?? el('small', '', help),
    );
    if (!items.length) {
      const empty = el('div', 'qo-empty', 'Нажми на действие или перетащи его сюда.');
      empty.ondragover = (event) => {
        if (dragging?.skill) event.preventDefault();
      };
      empty.ondrop = (event) => {
        event.preventDefault();
        const key = dragging?.skill;
        stop();
        if (key) insert(script, key);
      };
      items.push(empty);
    }
    rows.replaceChildren(...items);
    preview(script);
    const targetList = targets(script, params.enemyNames, apply, preview);
    if (script.version !== 3) {
      const banner = createCompatMigrationBanner({ script, charId, compact: true, onApply: apply })!;
      if (script.rules.some((rule) => rule.action.type === 'switch_target')) {
        banner
          .querySelector('[data-migration-preview]')
          ?.append(' Смена цели станет приоритетом. Условия смены цели не перенесутся.');
      }
      const show = button('Обновить формат', () => {
        banner.hidden = !banner.hidden;
        show.setAttribute('aria-expanded', String(!banner.hidden));
        if (!banner.hidden) rows.scrollTop = 0;
      });
      banner.hidden = true;
      show.setAttribute('aria-expanded', 'false');
      rows.prepend(banner);
      targetList.querySelector('.qo-label')?.after(show);
    }
    const oldLeft = content.querySelector('.qo-targets')?.scrollLeft ?? 0;
    content.replaceChildren(targetList, line, rows);
    targetList.scrollLeft = oldLeft;
    rows.scrollTop = previous;
    const tactics = rows.querySelector('.qo-tactics');
    if (tactics) tactics.scrollLeft = oldChecks;
    if (focused?.label) {
      const item = focused.id ? items.find((row) => row.dataset.quickRule === focused.id) : root;
      const area = focused.check
        ? item?.querySelector('[data-quick-condition="' + focused.check + '"]')
        : item;
      const same = [...(area?.querySelectorAll<HTMLElement>('[aria-label]') ?? [])].find(
        (e) => e.getAttribute('aria-label') === focused.label,
      );
      same?.focus({ preventScroll: true });
    }
    if (focusRule) {
      const row = items.find((item) => item.dataset.quickRule === focusRule);
      row?.scrollIntoView({ block: 'nearest' });
      row?.classList.add('qo-flash');
      focusRule = undefined;
    }
  }

  render();
  return root;
}
