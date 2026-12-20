import { ecs } from '../core/ecs';
import type { EquipmentVisualComponent, HealthComponent, NameComponent, TargetComponent } from '../core/components';
import { combatStats } from '../core/combatStats';
import { battleSystem } from '../core/battleSystem';
import { fieldThreats, fieldUnit, inDanger, isGuarded } from '../core/tacticalField';
import { inputSystem } from '../core/inputSystem';
import { scriptEngine } from '../core/scriptEngine';
import { uiManager, type PartyMemberInfo } from '../ui/uiManager';
import { battlePortrait } from './portraits';
import { clockLabel } from '../core/combatLog';
import { openJournal } from './battleJournal';
import './battleHud.css';

const glyphs = {
  exit: 'M10 5 3 12l7 7M3 12h17',
  retry: 'M4 10a8 8 0 1 1 2 8M4 4v6h6',
  book: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1Zm0 0v14M5 9l4 1m-4 3 4 1m6-4 4-1m-4 5 4-1',
  skip: 'm4 6 8 6-8 6Zm8 0 7 6-7 6ZM21 5v14',
  target: 'M4 12a8 8 0 1 1 16 0 8 8 0 1 1-16 0Zm6 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0ZM2 12h4m12 0h4M12 2v4m0 12v4',
  pause: 'M8 5v14M16 5v14',
  resume: 'M6 4v16l13-8Z',
  move: 'm3 3 16 7-6 2-2 7ZM14 14l6 6',
  thunder: 'M12 2 4 14h7l-2 8L20 9h-8l5-7Z',
  ward: 'M12 2 4 5v6c0 5 4 9 8 11 4-2 8-6 8-11V5Zm0 4v11',
};

const icon = (id: keyof typeof glyphs) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${glyphs[id]}"/></svg>`;

function setText(node: Element, value: string) {
  if (node.textContent !== value) node.textContent = value;
}
function health(id?: string | null) {
  const unit = id && ecs.getEntity(id);
  return unit ? ecs.getComponent<HealthComponent>(unit, 'health') : undefined;
}
function meter(element: HTMLElement, hp?: HealthComponent) {
  const fraction = hp && hp.max > 0 ? Math.max(0, Math.min(1, hp.current / hp.max)) : 0;
  const amount = Math.round(fraction * 100) + '%';
  if (element.style.getPropertyValue('--life') !== amount) element.style.setProperty('--life', amount);
  const number = element.querySelector('small');
  if (number) setText(number, hp ? Math.ceil(hp.current) + ' / ' + Math.ceil(hp.max) : '');
}

export function createBattleHud() {
  const app = document.querySelector<HTMLElement>('#app')!;
  const top = app.querySelector<HTMLElement>('#top-bar')!;
  const skills = app.querySelector<HTMLElement>('#skill-bar')!;
  const controls = app.querySelector<HTMLElement>('#battle-nav-btns')!;
  const home = skills.parentElement!;
  const pause = top.querySelector<HTMLButtonElement>('[data-speed="0"]')!;
  const clock = document.createElement('time');
  clock.className = 'battle-clock';
  const journal = document.createElement('button');
  journal.dataset.battleJournal = '';
  journal.title = 'Ход боя и задачи';
  journal.setAttribute('aria-label', journal.title);
  journal.innerHTML = icon('book') + '<span>Журнал</span>';
  const decorate = (id: string, art: keyof typeof glyphs, label: string, title: string) => {
    const button = controls.querySelector<HTMLButtonElement>('#battle-' + id + '-btn')!;
    button.innerHTML = icon(art) + (label ? '<span>' + label + '</span>' : '');
    button.title = title;
    button.setAttribute('aria-label', title);
  };
  decorate('back', 'exit', '', 'Выйти на карту · Esc');
  decorate('restart', 'retry', '', 'Начать заново');
  decorate('skip', 'skip', 'Пропустить', 'Пропустить бой');
  controls.prepend(journal);
  const root = document.createElement('div');
  root.dataset.battleHud = '';
  root.innerHTML = `
    <nav class="battle-party" aria-label="Выбор героя"></nav>
    <div data-field-warning hidden>
      ${icon('thunder')}
      <div>
        <strong></strong><time data-impact-time></time>
        <small></small>
      </div>
      <button type="button" data-interrupt-cast aria-keyshortcuts="F">
        <span>Прервать</span><kbd aria-hidden="true">F</kbd>
      </button>
      <i></i>
    </div>
    <div class="battle-cast">
      <button class="battle-unit battle-self" title="Посмотреть действия героя">
        <em></em><strong></strong><i></i><small></small>
      </button>
      <button class="battle-unit battle-foe" title="Сменить цель · Tab">
        <em>Цель · Tab</em><strong></strong><i></i><small></small>${icon('target')}
      </button>
    </div>
    <div class="battle-hint">${icon('move')}<span>Клик по земле<br>перемещает героя</span></div>`;
  const find = (selector: string) => root.querySelector<HTMLElement>(selector)!;
  const party = find('.battle-party');
  const warning = find('[data-field-warning]');
  const spell = warning.querySelector('strong')!;
  const timer = warning.querySelector('time')!;
  const advice = warning.querySelector('small')!;
  const interrupt = warning.querySelector('button')!;
  const interruptLabel = interrupt.querySelector('span')!;
  let caster: string | undefined;
  interrupt.onclick = () => {
    if (caster && battleSystem.interruptCast(caster)) update();
  };
  const self = find('.battle-self');
  const foe = find('.battle-foe');
  const mode = find('.battle-self em');
  const goal = document.createElement('button');
  goal.className = 'battle-goals';
  let members: PartyMemberInfo[] = [];
  let previousPause: boolean | undefined;
  journal.onclick = goal.onclick = () => openJournal(members);
  self.onclick = () => openJournal(members, members.find(hero => hero.entityId === uiManager.currentEntityId));
  foe.onclick = () => inputSystem.cycleTarget();

  function start(next: PartyMemberInfo[]) {
    members = next;
    app.append(root);
    top.append(controls);
    top.querySelector('.resource')!.append(goal);
    top.querySelector('.speed-controls')!.append(clock);
    foe.before(skills);
    previousPause = undefined;
    for (const [index, hero] of members.entries()) {
      const button = document.createElement('button');
      button.dataset.selectFighter = hero.charId;
      button.title = hero.name + ' · ' + (index + 1);
      button.setAttribute('aria-label', button.title);
      button.innerHTML = '<span></span><kbd>' + (index + 1) + '</kbd>';
      button.insertAdjacentHTML('beforeend', `<i class="ward">${icon('ward')}</i><i class="danger">${icon('thunder')}</i>`);
      button.onclick = () => inputSystem.onAllySelected?.(hero.entityId);
      party.append(button);
      const unit = ecs.getEntity(hero.entityId);
      battlePortrait(button.querySelector('span')!, {
        charId: hero.charId,
        equipmentVisual: unit && ecs.getComponent<EquipmentVisualComponent>(unit, 'equipmentVisual'),
      });
    }
    update();
  }

  function end() {
    if (!root.isConnected) return;
    home.append(skills, controls);
    clock.remove();
    goal.remove();
    party.replaceChildren();
    members = [];
    warning.hidden = true;
    caster = undefined;
    root.remove();
  }

  function updateThreats() {
    const [threat, next] = fieldThreats();
    caster = threat?.casterId;
    if (warning.hidden !== !threat) warning.hidden = !threat;
    if (!threat) return;
    const inZone = members.some(({ entityId }) => {
      const unit = fieldUnit(entityId);
      return unit && Math.hypot(unit.x - threat.x, unit.z - threat.z) <= threat.radius;
    });
    const cooldown = battleSystem.interruptCooldown;
    setText(spell, threat.name);
    const seconds = (value: number) => (Math.ceil(value * 10 - 1e-8) / 10).toFixed(1).replace('.', ',') + ' с';
    setText(timer, seconds(threat.remaining));
    const linked = threat.echo && (health(threat.echo.allyId)?.current ?? 0) > 0;
    const dodge = members.length === 1 ? 'Выйди из круга' : 'Выведи бойцов из круга';
    const safe = members.length === 1 ? 'Ты вне круга' : 'Отряд вне круга';
    setText(advice, linked ? (threat.echo?.warning ?? 'Маяк ударит по всем') : next ? `Затем ${next.name} · ${seconds(next.remaining)}` :
      inZone ? dodge : safe);
    setText(interruptLabel, cooldown > 0 ? 'Зарядка · ' + Math.ceil(cooldown) + ' с' : 'Прервать');
    if (interrupt.disabled !== (cooldown > 0)) interrupt.disabled = cooldown > 0;
    warning.style.setProperty('--until-impact', (100 * (1 - threat.remaining / threat.duration)).toFixed(1) + '%');
  }

  function update() {
    if (!root.isConnected) return;
    let active = members.find(hero => hero.entityId === uiManager.currentEntityId);
    if (!active || !health(active.entityId)) {
      active = members.find(hero => health(hero.entityId));
      if (active) inputSystem.onAllySelected?.(active.entityId);
    }
    const paused = uiManager.timeScale === 0;
    if (paused !== previousPause) {
      pause.innerHTML = icon(paused ? 'resume' : 'pause');
      pause.title = (paused ? 'Продолжить' : 'Пауза') + ' · Z';
      pause.setAttribute('aria-label', pause.title);
      previousPause = paused;
    }
    setText(clock, clockLabel(combatStats.getElapsedSec()));
    updateThreats();
    const tasks = combatStats.getStates();
    goal.hidden = !tasks.length;
    if (tasks.length) setText(goal, 'Задачи  ' + tasks.filter(t => t.status === 'completed').length + ' / ' + tasks.length);
    for (const [index, hero] of members.entries()) {
      const button = party.children[index] as HTMLButtonElement;
      const life = health(hero.entityId);
      if (button.disabled !== !life) button.disabled = !life;
      const chosen = String(hero === active);
      if (button.getAttribute('aria-pressed') !== chosen) button.setAttribute('aria-pressed', chosen);
      const danger = inDanger(hero.entityId);
      const guarded = isGuarded(hero.entityId);
      if (danger !== button.hasAttribute('data-danger') || guarded !== button.hasAttribute('data-guarded')) {
        button.toggleAttribute('data-danger', danger);
        button.toggleAttribute('data-guarded', guarded);
        button.title = hero.name + ' · ' + (index + 1)
          + (danger ? ' · В зоне удара' : '') + (guarded ? ' · Под защитой Эйтана' : '');
        button.setAttribute('aria-label', button.title);
      }
      meter(button, life);
    }
    if (!active) return;
    setText(mode, scriptEngine.isRunning() ? 'По скрипту' : 'Вручную');
    setText(find('.battle-self strong'), active.name);
    meter(self, health(active.entityId));
    const unit = ecs.getEntity(active.entityId)!;
    const target = ecs.getComponent<TargetComponent>(unit, 'target')?.targetId;
    const enemy = target && ecs.getEntity(target);
    const name = enemy && ecs.getComponent<NameComponent>(enemy, 'name')?.name;
    setText(find('.battle-foe strong'), name || 'Нет цели');
    meter(foe, health(target));
  }
  return { start, update, end };
}
