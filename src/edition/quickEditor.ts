import { getCharacterDisplayName } from '../content/texts';
import {
  getActionLabel,
  getCharacterSkillDefs,
  getConditionLabel,
  getRuleConditions,
  getTargetPrioritySelectorLabel,
  scriptEngine,
  type CharacterScript,
  type Rule,
  type TargetPrioritySelector,
} from '../core/scriptEngine';
import { addQuickRule, editQuickRule, setQuickCondition, setQuickTarget } from './quickRules';
import { OrderHistory } from './orderHistory';
import './quickEditor.css';

interface EditorParams {
  charId: string;
  enemyNames: string[];
  party?: { charId: string; name: string; entityId: string }[];
  select?: (id: string) => void;
  read: () => CharacterScript;
  apply: (script: CharacterScript) => void;
  advanced: () => void;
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
  tune: 'M3 7h3m5 0h10M3 17h10m5 0h3M6 4h5v6H6zM13 14h5v6h-5z',
  flow: 'M3 3h7v7H3zM14 14h7v7h-7zM10 6h7v8M6 10v7h8',
  aim: 'M5 12a7 7 0 1 1 14 0 7 7 0 1 1-14 0M2 12h5m10 0h5M12 2v5m0 10v5M12 12h.1',
  next: 'M2 12h19m-6-6 6 6-6 6',
  add: 'M5 12h14M12 5v14',
  check: 'm4 12 5 5L20 6',
  magic: 'M4 20 16 8m-4 4 3 3M5 4v6M2 7h6m10 7v6m-3-3h6M18 2v5m-2.5-2.5h5',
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
  if (action.type === 'attack') return 'attack';
  if (action.type === 'use_skill' && action.param?.type === 'skill_id') return action.param.value;
}

function lowHealth(rule: Rule) {
  return getRuleConditions(rule).find(
    (c) =>
      c.predicate === 'hp_below' &&
      (c.subject === 'self' || c.subject === 'ally' || c.subject === 'current_enemy'),
  );
}

function conditionLabel(rule: Rule, charId: string) {
  return getRuleConditions(rule)
    .map((c, i) => {
      if (c.predicate === 'hp_below' && c.param?.type === 'percentage' && c.subject in healthNames) {
        return healthNames[c.subject as keyof typeof healthNames] + ' < ' + c.param.value + '%';
      }
      if (c.subject === 'skill' && c.predicate === 'is_ready' && c.param?.value === skillKey(rule))
        return i ? 'приём готов' : 'Приём готов';
      if (c.subject === 'any_enemy' && c.predicate === 'exists') return 'Есть враг';
      if (c.subject === 'current_enemy' && c.predicate === 'exists') return 'Есть цель';
      return getConditionLabel(c, charId);
    })
    .join(' и ');
}

const healthNames = { self: 'Здоровье героя', ally: 'Здоровье союзника', current_enemy: 'Здоровье цели' };
const healthOptions = [
  ['self', 'Герой'],
  ['ally', 'Союзник'],
  ['current_enemy', 'Цель'],
] as const;

function conditions(
  rule: Rule,
  set: (subject: (typeof healthOptions)[number][0] | null, hp: number) => void,
) {
  const tray = el('div', 'qo-tray');
  const hp = lowHealth(rule);
  const threshold = hp?.param?.type === 'percentage' ? hp.param.value : 50;
  tray.append(el('span', 'qo-label', 'Здоровье'));
  const none = button('Без порога', () => set(null, threshold));
  none.setAttribute('aria-pressed', String(!hp));
  tray.append(none);
  for (const [key, name] of healthOptions) {
    const choice = button(name, () => set(key, threshold));
    choice.dataset.quickSubject = key;
    choice.setAttribute('aria-pressed', String(hp?.subject === key));
    tray.append(choice);
  }
  const who = healthOptions.find(([key]) => hp?.subject === key);
  if (who) {
    const range = document.createElement('input');
    range.type = 'range';
    range.min = '1';
    range.max = '100';
    range.value = String(threshold);
    range.setAttribute('aria-label', 'Порог здоровья в процентах');
    const value = el('strong', '', threshold + '%');
    range.oninput = () => (value.textContent = range.value + '%');
    range.onchange = () => set(who[0], range.valueAsNumber);
    tray.append('ниже', range, value);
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
  if (script.version === 1 || script.rules.some((rule) => rule.action.type === 'switch_target')) {
    group.append('Смена цели задаётся в подробных настройках');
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
  return group;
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

function board(params: EditorParams, history: OrderHistory) {
  const root = el('section', 'orders-board');
  const { charId } = params;
  root.dataset.quickHero = charId;
  const actions = [
    ...getCharacterSkillDefs(charId),
    {
      id: 'attack',
      name: 'Обычная атака',
      icon: '⚔',
      description: 'Атаковать, если есть враг',
      cooldown: 0,
    },
  ];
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
    const more = button('Подробно', params.advanced, 'tune');
    more.dataset.quickAdvanced = 'true';
    header.append(more);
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
    const next = addQuickRule(script, key, index);
    focusRule = next.rules.find((rule) => skillKey(rule) === key)?.id;
    if (key === 'ally_heal') expanded = focusRule;
    apply(next, 'Приказ добавлен');
  }

  function renderPalette(script: CharacterScript) {
    const heading = el('div', 'qo-heading');
    const all = button(
      'Добавить все',
      () => {
        const batch = actions.reduce((s, item) => addQuickRule(s, item.id), script);
        apply(batch, 'Приказы добавлены');
      },
      'magic',
    );
    all.dataset.quickAll = 'true';
    all.title = 'Добавить все недостающие действия, сохранив текущие правила';
    heading.append(el('span', 'qo-label', 'Действия'), all);
    const list = el('div', 'qo-skills');
    let missing = 0;
    for (const action of actions) {
      const match = script.rules.find((r) => skillKey(r) === action.id);
      if (!match) missing++;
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
            ? 'Союзник ниже 70%'
            : action.cooldown + ' с · по готовности';
      item.title = (action.description ?? detail) + (match ? ' · В списке приказов' : '');
      const info = el('span', 'qo-info');
      info.append(
        el('b', '', action.name),
        el('small', '', match ? (match.enabled ? 'В приказах' : 'Отключено') : detail),
      );
      item.append(el('i', 'qo-emblem', action.icon), info, sign(match ? 'check' : 'add'));
      if (!match) moveStart(item, { skill: action.id });
      list.append(item);
    }
    all.disabled = !missing;
    palette.replaceChildren(heading, list);
  }

  function renderRow(script: CharacterScript, rule: Rule, index: number) {
    const row = el('div', 'qo-row');
    const key = skillKey(rule);
    row.dataset.quickRule = rule.id;
    row.dataset.quickSkill = key ?? rule.action.type;
    row.dataset.enabled = String(rule.enabled);
    const action = actions.find((a) => a.id === key);
    const name = action?.name ?? getActionLabel(rule.action, charId);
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
    condition.title = 'Настроить порог здоровья · ' + condition.textContent;
    condition.prepend(el('span', 'qo-label', 'Если'));
    condition.append(sign('down'));
    const then = el('div', 'qo-then');
    const label = el('span', 'qo-info');
    label.append(el('b', '', name));
    if (rule.label && rule.label !== name) label.append(el('small', '', rule.label));
    then.append(el('i', 'qo-emblem', action?.icon ?? '⚙'), label);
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
      row.append(
        conditions(rule, (subject, hp) => {
          focusRule = rule.id;
          apply(setQuickCondition(script, rule.id, subject, hp));
        }),
      );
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
            label: active.getAttribute('aria-label'),
          }
        : null;
    const previous = rows.scrollTop;
    const priorPalette = palette.querySelector('.qo-skills')?.scrollTop ?? 0;
    toolbar(saved);
    renderPalette(script);
    palette.querySelector('.qo-skills')!.scrollTop = priorPalette;
    const items = script.rules.map((rule, i) => renderRow(script, rule, i));
    const line = el('div', 'qo-heading');
    const help =
      script.version === 3
        ? 'При равном приоритете сработает верхний приказ.'
        : 'Первым сработает подходящий приказ сверху.';
    line.append(el('span', 'qo-label', 'Приказы · ' + items.length), el('small', '', help));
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
    const oldLeft = content.querySelector('.qo-targets')?.scrollLeft ?? 0;
    content.replaceChildren(targetList, line, rows);
    targetList.scrollLeft = oldLeft;
    rows.scrollTop = previous;
    if (focused?.label) {
      const area = focused.id ? items.find((row) => row.dataset.quickRule === focused.id) : root;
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
