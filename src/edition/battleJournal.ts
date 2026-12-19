import { clockLabel, combatLog } from '../core/combatLog';
import { combatStats } from '../core/combatStats';
import { ecs } from '../core/ecs';
import { scriptEngine, getTargetPrioritySelectorLabel, getRuleLabel } from '../core/scriptEngine';
import { uiManager, type PartyMemberInfo } from '../ui/uiManager';
import { getArbitrationReasonLabel } from '../ui/flowRenderer';

function orderNotes(hero: PartyMemberInfo) {
  const { entityId: id, charId } = hero;
  if (!ecs.getEntity(id)) return ['Выбыл из боя'];
  if (!scriptEngine.isRunning()) return ['Ручное управление'];
  const script = scriptEngine.getEntityRules(id);
  const debug = scriptEngine.getLastEvaluationDebug(id);
  if (!debug) return [script.rules.length ? 'Первый приказ ещё не выбран' : 'Нет приказов'];
  const priority = script.version !== 1 && script.targetPriorities.find(p => p.id === debug.selectedPriorityId);
  const rule = script.rules.find(r => r.id === debug.selectedAction?.ruleId);
  const notes: string[] = [];
  if (debug.selectedTargetName) {
    notes.push([debug.selectedTargetName, priority && getTargetPrioritySelectorLabel(priority.selector)].filter(Boolean).join(' · '));
  }
  notes.push(rule ? getRuleLabel(rule, charId) : 'Сейчас нет подходящего приказа');
  const rejected = debug.rejectedCandidates.find(c => c.reason !== 'selected');
  const other = rejected && script.rules.find(r => r.id === rejected.ruleId);
  if (other && rejected) notes.push(getRuleLabel(other, charId) + ' · ' + getArbitrationReasonLabel(rejected.reason));
  return notes;
}

export function openJournal(party: PartyMemberInfo[], selected?: PartyMemberInfo) {
  const speed = uiManager.timeScale;
  uiManager.setTimeScale(0, false);
  const dialog = document.createElement('dialog');
  dialog.className = 'writ-journal';
  dialog.innerHTML = `
    <header><h2>Ход боя</h2><span>Пауза · ${clockLabel(combatStats.getElapsedSec())}</span>
      <button aria-label="Закрыть журнал" autofocus>×</button></header>
    <div class="journal-objectives"></div>
    <nav aria-label="Фильтр событий"></nav>
    <section></section><ol></ol>
    <footer>Выбери героя и нажми на землю, чтобы переместиться. Нажми на врага, чтобы сменить цель.</footer>`;
  const nav = dialog.querySelector('nav')!;
  const notes = dialog.querySelector('section')!;
  const list = dialog.querySelector('ol')!;
  const objectives = dialog.querySelector('.journal-objectives')!;
  function line(parent: Element, value: string, type = '') {
    const row = document.createElement(parent === list ? 'li' : 'div');
    row.className = type;
    row.textContent = value;
    parent.append(row);
    return row;
  }
  for (const { status, objective } of combatStats.getStates()) {
    const prefix = { failed: '×', pending: '◇', completed: '✓' }[status];
    line(objectives, prefix + '  ' + objective.description, status);
  }
  const filters = [undefined, ...party];
  function show(hero?: PartyMemberInfo) {
    Array.from(nav.children).forEach((item, i) => item.setAttribute('aria-pressed', String(hero === filters[i])));
    notes.replaceChildren();
    if (hero) orderNotes(hero).forEach((value,i) => line(notes, value, i === 0 ? 'primary' : ''));
    list.replaceChildren();
    for (const event of combatLog.getAll().slice().reverse()) {
      if (hero && !event.text.includes(hero.name)) continue;
      const row = line(list, event.text, event.type);
      const time = document.createElement('time');
      time.textContent = clockLabel(event.timestamp);
      row.prepend(time);
    }
    if (!list.children.length) line(list, 'Событий пока нет');
    list.scrollTop = 0;
  }
  for (const hero of filters) {
    const filter = document.createElement('button');
    filter.textContent = hero?.name ?? 'Все';
    filter.onclick = () => show(hero);
    nav.append(filter);
  }
  show(selected);
  dialog.querySelector('header button')!.addEventListener('click', () => dialog.close());
  dialog.onclick = event => {
    if (event.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
    }
  };
  dialog.onclose = () => {
    dialog.remove();
    uiManager.setTimeScale(speed, false);
  };
  document.body.append(dialog);
  dialog.showModal();
}
