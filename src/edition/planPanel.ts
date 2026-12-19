import { suggestOrder } from './skillAdvice';
import { getCharacterDisplayName, text } from '../content/texts';
import { getBasicAttackHotkeyLabel } from '../core/hotkeys';
import { getLevelEncounterViewModel, getLevelEnemyNames, getLevelObjectives } from '../core/levelManager';
import {
  cloneRules,
  cloneTargetPriorities,
  getTargetPrioritySelectorLabel,
  type CharacterScriptInput,
  type TargetPriorityRule,
} from '../core/scriptEngine';
import type { PlanPanelParams } from '../ui/arenaPrepScreen';
import { planOpening } from './tactics';
import './planPanel.css';

function hasTargetSwitch(input: CharacterScriptInput) {
  return (Array.isArray(input) ? input : input.rules).some((rule) => rule.action.type === 'switch_target');
}

export function promoteTarget(input: CharacterScriptInput, name: string) {
  // A conditional target change cannot safely become an unconditional priority.
  if (!name || hasTargetSwitch(input)) return null;
  const priorities = 'targetPriorities' in input ? cloneTargetPriorities(input.targetPriorities) : [];
  const rules = cloneRules(Array.isArray(input) ? input : input.rules);
  const matches = ({ selector }: TargetPriorityRule) =>
    selector.type === 'enemy_name' && selector.value === name;
  const existing = priorities.find(matches);
  const used = new Set([...priorities, ...rules].map((item) => item.id));
  let index = 1;
  while (used.has(`plan_${index}`)) index++;
  const first: TargetPriorityRule = existing ?? {
    id: `plan_${index}`,
    enabled: true,
    selector: { type: 'enemy_name', value: name },
  };
  first.enabled = true;
  const targetPriorities = [first, ...priorities.filter((priority) => !matches(priority))];
  targetPriorities.forEach((priority, i) => {
    if (priority.label) priority.label = priority.label.replace(/^P\d+(?=:)/, `P${i + 1}`);
  });
  // Version 2 uses the same sequential action evaluator as a legacy script.
  const version: 2 | 3 = !Array.isArray(input) && input.version === 3 ? 3 : 2;
  return { version, targetPriorities, rules };
}

export function planPanel(params: PlanPanelParams): HTMLElement {
  const panel = document.createElement('section');
  panel.className = 'writ-plan';
  const heading = document.createElement('h2');
  heading.textContent = params.missionName ?? 'План боя';
  panel.append(heading);
  const key = getBasicAttackHotkeyLabel('localized');
  if (params.locked) {
    panel.dataset.planLocked = 'true';
    panel.insertAdjacentHTML(
      'beforeend',
      `
      <div class="order-callout">
        <b>${params.levelId === 1 ? 'Первый приказ' : 'Ручное управление'}</b>
        <p>В бою нажми <kbd>${key}</kbd> для атаки.
          ${
            params.levelId === 1
              ? `Затем выбери «${text('shell.firstOrder.confirm')}», и Лира продолжит сама.`
              : 'Выбирай героя и цель на поле боя.'
          }</p>
      </div>`,
    );
    return panel;
  }

  const { levelId, charId, autoMode } = params;
  const names = getLevelEnemyNames(levelId);
  const opening = planOpening(getLevelEncounterViewModel(levelId), names, getLevelObjectives(levelId));
  panel.insertAdjacentHTML(
    'beforeend',
    `
    <div role="group" aria-label="Управление отрядом">
      <button data-plan-mode="manual" aria-pressed="${!autoMode}">Вручную</button>
      <button data-plan-mode="auto" aria-pressed="${autoMode}">По скриптам</button>
    </div>
    <div class="order-callout">
      <b>${getCharacterDisplayName(charId)} · Приоритет цели</b>
      <p data-plan-advice></p>
      <div class="order-target">
        <select data-plan-target aria-label="Кого атаковать первым"></select>
        <button data-plan-apply>Назначить</button>
      </div>
      <p data-plan-status role="status"></p>
    </div>
    <details class="skill-suggestion">
      <summary></summary>
      <p></p><button data-plan-order>Добавить первым правилом</button>
    </details>
    <button data-plan-edit>Открыть редактор приказов</button>`,
  );
  panel.querySelectorAll<HTMLButtonElement>('[data-plan-mode]').forEach((button) => {
    button.onclick = () => params.setMode(button.dataset.planMode === 'auto');
  });
  panel.querySelector<HTMLButtonElement>('[data-plan-edit]')!.onclick = params.edit;
  const advice = panel.querySelector<HTMLElement>('[data-plan-advice]')!;
  const target = panel.querySelector<HTMLSelectElement>('[data-plan-target]')!;
  const apply = panel.querySelector<HTMLButtonElement>('[data-plan-apply]')!;
  const status = panel.querySelector<HTMLElement>('[data-plan-status]')!;
  if (opening) {
    for (const name of names) target.add(new Option(name, name));
    const input = params.read();
    const priority = 'targetPriorities' in input ? input.targetPriorities.find((p) => p.enabled) : undefined;
    target.value =
      priority?.selector.type === 'enemy_name' && names.includes(priority.selector.value)
        ? priority.selector.value
        : opening.name;
    advice.textContent =
      names.length > 1
        ? `Совет — ${opening.name}. ${opening.reason}`
        : 'Один противник. Проверь приказ на атаку.';
  } else {
    panel.querySelector('.order-target')!.remove();
    advice.textContent =
      'Противники меняются с каждой волной. В редакторе можно выбрать цель по классу или запасу здоровья.';
  }

  const suggestion = panel.querySelector('details')!;
  const offer = () => suggestOrder(params.read(), charId, names.length, getLevelObjectives(levelId));
  panel.querySelector<HTMLButtonElement>('[data-plan-order]')!.onclick = () => {
    const next = offer();
    if (next) params.apply(next.script);
  };

  function refresh() {
    const next = offer();
    suggestion.hidden = !next;
    if (next) {
      suggestion.querySelector('summary')!.textContent = 'Предложить приказ · ' + next.title;
      suggestion.querySelector('p')!.textContent = next.when + ' → ' + next.title + '. ' + (next.why ?? '');
    }
    const input = params.read();
    const first = 'targetPriorities' in input && input.targetPriorities.find((p) => p.enabled);
    const rules = Array.isArray(input) ? input : input.rules;
    const legacy = hasTargetSwitch(input);
    const assigned = !!first && first.selector.type === 'enemy_name' && first.selector.value === target.value;
    apply.disabled = legacy || !names.includes(target.value) || assigned;
    apply.textContent = assigned ? 'Назначено' : 'Назначить';
    const current = first ? getTargetPrioritySelectorLabel(first.selector) : 'любой враг';
    status.textContent = legacy
      ? 'Цель меняется по условию. Настрой её в редакторе.'
      : `Первый приоритет — ${current}. ` +
        (!autoMode
          ? 'Действует в режиме «По скриптам».'
          : !rules.some((rule) => rule.enabled)
            ? 'Добавь действие в редакторе.'
            : '');
  }

  target.onchange = refresh;
  apply.onclick = () => {
    if (!names.includes(target.value)) return;
    const next = promoteTarget(params.read(), target.value);
    if (next) params.apply(next);
    if (panel.isConnected) refresh();
  };
  panel.onpointerenter = refresh;
  panel.addEventListener('focusin', refresh);
  refresh();
  return panel;
}
