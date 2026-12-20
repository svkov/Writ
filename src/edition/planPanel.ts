import { setQuickTarget } from './quickRules';
import { suggestOrder } from './skillAdvice';
import { getCharacterDisplayName, text, textf } from '../content/texts';
import { getBasicAttackHotkeyLabel } from '../core/hotkeys';
import { getLevelEncounterViewModel, getLevelEnemyNames, getLevelObjectives } from '../core/levelManager';
import {
  getTargetPrioritySelectorLabel,
  type CharacterScriptInput,
  type CharacterScript,
} from '../core/scriptEngine';
import type { PlanPanelParams } from '../ui/arenaPrepScreen';
import { planOpening } from './tactics';
import { getHeroTrial } from '../core/heroTrials';
import { getEquipmentItem } from '../core/equipment';
import { roster } from '../core/roster';
import { drawParty, sign, vitalStats } from './planParty';
import './planPanel.css';

function hasTargetSwitch(input: CharacterScriptInput) {
  return (Array.isArray(input) ? input : input.rules).some((rule) => rule.action.type === 'switch_target');
}

export function promoteTarget(input: CharacterScriptInput, name: string) {
  // A conditional target change cannot safely become an unconditional priority.
  if (!name || hasTargetSwitch(input)) return null;
  // Earlier scripts without target switching can use v2's sequential evaluator.
  const source: CharacterScript =
    'targetPriorities' in input
      ? input
      : { version: 2, targetPriorities: [], rules: Array.isArray(input) ? input : input.rules };
  const next = setQuickTarget(source, { type: 'enemy_name', value: name });
  return next.version === 1 ? null : next;
}

function commandBar(params: PlanPanelParams) {
  const bar = params.actions;
  const back = bar.querySelector('button[data-prep-back]')!;
  const workshop = bar.querySelector('button[data-prep-workshop]');
  const start = bar.querySelector('button[data-start-battle]')!;
  for (const [button, id] of [
    [back, 'back'],
    [workshop, 'workshop'],
    [start, 'fight'],
  ] as const) {
    if (!button) continue;
    const label = button.textContent;
    button.setAttribute('aria-label', label);
    button.innerHTML = sign(id) + '<span>' + label + '</span>';
  }
  const name = document.createElement('h1');
  name.textContent = params.missionName || 'Подготовка';
  back.after(name);
  if (!params.locked) {
    const mode = document.createElement('div');
    mode.className = 'prep-mode';
    mode.setAttribute('role', 'group');
    mode.setAttribute('aria-label', 'Управление отрядом');
    mode.innerHTML = `
      <button data-plan-mode="manual" aria-pressed="${!params.autoMode}">${sign('hand')}Вручную</button>
      <button data-plan-mode="auto" aria-pressed="${params.autoMode}">${sign('orders')}По скриптам</button>`;
    mode.querySelectorAll<HTMLButtonElement>('button').forEach((button) => {
      button.onclick = () => params.setMode(button.dataset.planMode === 'auto');
    });
    name.after(mode);
  }
}

function goals(params: PlanPanelParams, objectives: ReturnType<typeof getLevelObjectives>) {
  const part = document.createElement('div');
  part.className = 'prep-goals';
  const trial = getHeroTrial(params.levelId);
  if (trial) {
    const prize = getEquipmentItem(trial.rewardItemId);
    part.dataset.prepSolo = trial.soloCharId;
    part.innerHTML = `<h3>${sign('solo')}Только ${getCharacterDisplayName(trial.soloCharId)}</h3>
      <p>${trial.hint}</p>`;
    if (prize) {
      const reward = document.createElement('b');
      reward.textContent =
        (roster.hasItem(prize.id) ? 'Уже получено' : 'За первую победу') + ' · ' + prize.name;
      part.append(reward);
    }
    return part;
  }
  part.dataset.prepObjectives = 'true';
  part.innerHTML = `<h3>${sign('goal')}Дополнительные цели</h3>`;
  for (const goal of objectives) {
    const row = document.createElement('div');
    row.dataset.objectiveId = goal.id;
    row.append(goal.description);
    const reward = document.createElement('small');
    const { xpBonus, essence } = goal.reward;
    reward.textContent = [
      xpBonus && textf('result.objectiveReward.xp', { xpBonus }),
      essence && textf('result.objectiveReward.essence', { essenceBonus: essence }),
    ]
      .filter(Boolean)
      .join(' · ');
    row.append(reward);
    part.append(row);
  }
  part.hidden = !objectives.length;
  return part;
}

export function planPanel(params: PlanPanelParams): HTMLElement {
  commandBar(params);
  drawParty(params);
  const { levelId, charId, autoMode } = params;
  const names = getLevelEnemyNames(levelId);
  const encounter = getLevelEncounterViewModel(levelId);
  const objectives = getLevelObjectives(levelId);
  const hero = getCharacterDisplayName(charId);
  const panel = document.createElement('section');
  panel.className = 'writ-plan';
  if (params.locked) {
    panel.dataset.planLocked = 'true';
    panel.innerHTML = `
      <div class="prep-first">
        <h3>${sign('hand')}${levelId === 1 ? 'Первый приказ' : 'Ручное управление'}</h3>
        <p>В бою нажми <kbd>${getBasicAttackHotkeyLabel('localized')}</kbd> для атаки.</p>
        <p>${
          levelId === 1
            ? `Выбери «${text('shell.firstOrder.confirm')}», чтобы Лира стреляла сама.`
            : 'Выбирай героя и цель на поле боя.'
        }</p>
      </div>`;
  }
  const tasks = goals(params, objectives);
  if (params.soloCharId) panel.append(tasks);
  panel.insertAdjacentHTML(
    'beforeend',
    `
    <div class="prep-scout">
      <h3>${sign('target')}Противники <small data-prep-index></small></h3>
      <div class="prep-switch">
        <button data-prep-step="-1" aria-label="Предыдущий противник">${sign('first')}</button>
        <select data-plan-target aria-label="Выбрать противника"></select>
        <button data-prep-step="1" aria-label="Следующий противник">${sign('next')}</button>
      </div>
      <div class="prep-enemy">
        <div data-prep-enemy-stats></div>
        <p data-plan-advice></p>
        <details data-prep-more><summary>Тактика противника</summary><div></div></details>
      </div>
    </div>
    <div class="prep-orders">
      <h3>${sign('orders')}${hero} <small data-order-count></small></h3>
      <div class="order-target">
        <p data-plan-status role="status"></p>
        <button data-plan-apply></button>
      </div>
      <button data-plan-edit>Настроить приказы${sign('next')}</button>
      <details class="skill-suggestion">
        <summary></summary>
        <p></p><button data-plan-order>Добавить первым правилом</button>
      </details>
    </div>`,
  );
  if (!params.soloCharId) panel.append(tasks);

  const get = <T extends HTMLElement = HTMLElement>(q: string) => panel.querySelector<T>(q)!;
  const target = get<HTMLSelectElement>('[data-plan-target]');
  const orders = get('.prep-orders');
  const apply = get<HTMLButtonElement>('[data-plan-apply]');
  const status = get('[data-plan-status]');
  const suggestion = get<HTMLDetailsElement>('.skill-suggestion');
  const offer = () => suggestOrder(params.read(), charId, names.length, objectives);
  get('[data-plan-edit]').onclick = params.edit;
  get('[data-plan-order]').onclick = () => {
    const next = offer();
    if (next) params.apply(next.script);
  };
  if (params.locked) orders.remove();
  for (const name of names) target.add(new Option(name, name));
  const priority = () => {
    const input = params.read();
    return 'targetPriorities' in input ? input.targetPriorities.find((p) => p.enabled)?.selector : undefined;
  };
  const first = priority();
  const opening = planOpening(encounter, names, objectives);
  target.value =
    [params.inspectedName, first?.type === 'enemy_name' && first.value, opening?.name].find(
      (name): name is string => !!name && names.includes(name),
    ) ??
    names[0] ??
    '';
  target.disabled = names.length < 2;
  for (const button of panel.querySelectorAll<HTMLButtonElement>('button[data-prep-step]')) {
    button.hidden = target.disabled;
    button.onclick = () => {
      target.selectedIndex =
        (target.selectedIndex + Number(button.dataset.prepStep) + names.length) % names.length;
      target.dispatchEvent(new Event('change'));
    };
  }
  function showEnemy() {
    const card = encounter.getByDisplayName(target.value);
    get('.prep-scout').hidden = !card;
    if (!card) return;
    get('[data-prep-index]').textContent = `${target.selectedIndex + 1} / ${names.length}`;
    const stats = get('[data-prep-enemy-stats]');
    stats.innerHTML = '<strong></strong>' + vitalStats(card.hp, card.atk, card.def);
    stats.querySelector('strong')!.textContent = card.roleLabel;
    get('[data-plan-advice]').textContent = card.summary;
    const more = get<HTMLDetailsElement>('[data-prep-more]');
    const notes = new Set([...(card.tactics ?? []), ...(card.weaknesses ?? []), card.focusHint]);
    notes.delete(card.summary);
    notes.delete(undefined);
    more.hidden = !notes.size;
    const list = more.querySelector('div')!;
    list.replaceChildren();
    for (const note of notes) {
      const line = document.createElement('p');
      line.textContent = note ?? '';
      list.append(line);
    }
  }

  function refreshOrders() {
    if (params.locked) return;
    const next = offer();
    suggestion.hidden = !next;
    if (next) {
      suggestion.querySelector('summary')!.textContent = 'Совет · ' + next.title;
      suggestion.querySelector('p')!.textContent = next.when + (next.why ? '. ' + next.why : '');
    }
    const input = params.read();
    const rules = Array.isArray(input) ? input : input.rules;
    const enabled = rules.filter((rule) => rule.enabled).length;
    get('[data-order-count]').textContent = autoMode ? 'Приказы · ' + enabled : 'Ручное управление';
    const current = priority();
    const assigned = current?.type === 'enemy_name' && current.value === target.value;
    const legacy = hasTargetSwitch(input);
    apply.hidden = legacy || names.length < 2 || !autoMode;
    apply.disabled = assigned || !names.includes(target.value);
    apply.textContent = assigned ? 'Назначено' : 'Выбрать целью';
    apply.title = `${hero} · ${target.value}`;
    status.title = current ? getTargetPrioritySelectorLabel(current) : '';
    status.textContent = !autoMode
      ? 'В бою выбирай цель на поле.'
      : legacy
        ? 'Цель меняется по условиям скрипта.'
        : !enabled
          ? 'Добавь действие в скрипт.'
          : `Первая цель — ${params.firstTarget() ?? 'любой враг'}`;
  }

  target.onchange = () => {
    params.inspect(target.value);
    showEnemy();
    refreshOrders();
  };
  apply.onclick = () => {
    if (!names.includes(target.value)) return;
    const next = promoteTarget(params.read(), target.value);
    if (next) params.apply(next);
  };
  panel.addEventListener('quick-script-changed', () => {
    const current = priority();
    if (current?.type === 'enemy_name' && names.includes(current.value) && current.value !== target.value) {
      target.value = current.value;
      target.dispatchEvent(new Event('change'));
    } else refreshOrders();
  });
  showEnemy();
  refreshOrders();
  return panel;
}
