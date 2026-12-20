import { text } from '../content/texts';
import { getEquipmentVisual } from '../core/equipment';
import { CHARACTER_DEFS, roster } from '../core/roster';
import type { PlanPanelParams } from '../ui/arenaPrepScreen';
import { battlePortrait } from './portraits';

const paths = {
  back: 'M20 12H4m7-7-7 7 7 7',
  workshop: 'M4 20l10-10m1 4L9 8l5-5 7 7-5 5ZM8 9l2-5 4-1M3 19l2 2',
  fight:
    'M4 4l4 1 11 11-3 3L5 8ZM20 4l-4 1-3 3 3 3 3-3ZM8 13l-3 3 3 3 3-3M13 20l7-7m-3 4 4 4M4 13l7 7m-4-3-4 4',
  goal: 'M5 22V3m0 1q4-3 8-1t7 0v11q-3 2-7 0t-8 1',
  target: 'M21 12a9 9 0 1 1-9-9m4 9a4 4 0 1 1-4-4M12 12l9-9m-4 4V3m0 4h4',
  heart: 'M12 21 3 12C-2 5 7 0 12 7c5-7 14-2 9 5Z',
  armor: 'M12 2q4 3 9 4 0 11-9 16Q3 17 3 6q5-1 9-4Zm0 5v10',
  first: 'M16 5 9 12l7 7',
  next: 'M9 5l7 7-7 7',
  accept: 'm4 12 5 5L20 6',
  plus: 'M5 12h14M12 5v14',
  rank: 'M12 2l2 8 8 2-8 2-2 8-2-8-8-2 8-2Z',
  orders: 'M6 4h15v3h-3v13H3v-4h3zm1 0v12h8v4M10 8h5m-5 4h4',
  hand: 'M5 10V7a1.5 1.5 0 0 1 3 0v3-6a1.5 1.5 0 0 1 3 0v6-7a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v9l2-3c2-2 4 0 3 2l-5 7q-8 5-12-5Z',
  solo: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21q0-7 8-7t8 7Z',
};

export function sign(id: keyof typeof paths) {
  return `<svg class="prep-symbol" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[id]}"/></svg>`;
}

export function vitalStats(hp: number, attack: number, defense: number) {
  return `<span class="prep-vitals">
    <span title="Здоровье">${sign('heart')}${Math.round(hp)}</span>
    <span title="Урон">${sign('fight')}${Math.round(attack * 10) / 10}</span>
    <span title="Защита">${sign('armor')}${Math.round(defense * 10) / 10}</span>
  </span>`;
}

export function drawParty(params: PlanPanelParams) {
  const tab = document.getElementById('tab-party');
  if (!tab) return;
  const heroes = params.party.filter((hero) => hero.unlocked);
  const count = heroes.filter((hero) => hero.selected).length;
  const line = document.createElement('div');
  line.dataset.prepComposition = 'true';
  line.className = 'prep-roster';
  const previous = tab.querySelector('.prep-roster');
  const scroll = previous?.scrollLeft ?? 0;
  tab.replaceChildren(line);

  for (const hero of heroes) {
    const { charId, name, selected, focused, stats } = hero;
    const card = document.createElement('div');
    card.dataset.prepChar = charId;
    card.dataset.focused = String(focused);
    card.dataset.selected = String(selected);
    card.title = hero.passiveName;
    const choose = document.createElement('button');
    choose.dataset.prepFocus = charId;
    choose.setAttribute('aria-label', (selected ? 'Выбрать героя' : 'Взять в отряд') + ' · ' + name);
    choose.setAttribute('aria-pressed', String(focused));
    choose.innerHTML = `
      <span class="prep-face"></span>
      <span class="prep-profile">
        <b data-party-member-name>${name}</b>
        <small>${selected ? text(`workshop.class.${hero.characterClass}`) : 'В резерве'} · ${hero.level} ур.</small>
      </span>
      ${vitalStats(stats.maxHp, stats.atk, stats.def)}`;
    choose.onclick = () => (selected ? params.focus(charId) : params.toggle(charId));
    card.append(choose);
    line.append(card);
    const face = choose.querySelector<HTMLElement>('.prep-face')!;
    const equipmentVisual = getEquipmentVisual(roster.getState(charId)?.equipment);
    face.dataset.look = JSON.stringify(equipmentVisual ?? {});
    const old = previous?.querySelector<HTMLElement>(`[data-prep-char="${charId}"] .prep-face`);
    if (old && old.dataset.look === face.dataset.look && old.childElementCount) {
      // The script editor hides this tab. A hidden canvas has no size to render into.
      face.append(...Array.from(old.children));
    } else {
      battlePortrait(face, { charId, equipmentVisual });
    }

    if (heroes.length > 1) {
      const toggle = document.createElement('button');
      toggle.dataset.prepToggle = charId;
      toggle.disabled = selected && count === 1;
      toggle.title = toggle.disabled
        ? 'В отряде нужен хотя бы один герой'
        : (selected ? 'Оставить в резерве' : 'Взять в отряд') + ' · ' + name;
      toggle.setAttribute('aria-label', toggle.title);
      toggle.setAttribute('aria-pressed', String(selected));
      toggle.innerHTML = sign(selected ? 'accept' : 'plus');
      toggle.onclick = () => params.toggle(charId);
      card.append(toggle);
    }
  }
  const activeDef = heroes.length <= 2 && CHARACTER_DEFS.find((def) => def.id === params.charId);
  if (activeDef) {
    const passive = document.createElement('div');
    passive.className = 'prep-passive';
    passive.innerHTML = `<strong>${sign('rank')}${activeDef.passiveName}</strong><p>${activeDef.passiveDesc}</p>`;
    line.append(passive);
  }
  line.scrollLeft = scroll;
  const active = line.querySelector<HTMLElement>('[data-focused=true]');
  if (active && line.clientWidth > 0) {
    if (active.offsetLeft < scroll) line.scrollLeft = active.offsetLeft;
    else if (active.offsetLeft + active.offsetWidth > scroll + line.clientWidth)
      line.scrollLeft = active.offsetLeft + active.offsetWidth - line.clientWidth;
  }
}
