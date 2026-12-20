import { shipSupplies, shipment } from '../core/north';
import { scriptLibrary } from '../core/scriptLibrary';
import { bounds, divide, fronts, regionNumber, upgrade, wonNorth, type North } from '../core/north';
import { roadsFor, zoneName, type Site } from '../core/northSites';
import { parts } from '../core/forging';
import { roster } from '../core/roster';
import { worldMap } from '../core/worldMap';
import { icon } from './expeditionGuide';
import { portrait } from './portraits';
import { getEquipmentVisual } from '../core/equipment';

function panel(root: HTMLElement, body: string, style = '', prepare?: (dialog: HTMLDialogElement) => void) {
  return new Promise<string>((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'north-panel ' + style;
    d.innerHTML =
      body + '<button class="dismiss" aria-label="Закрыть" data-answer="">' + icon('close') + '</button>';
    root.appendChild(d);
    d.addEventListener('click', (e) => {
      const b = (e.target as Element).closest<HTMLElement>('[data-answer]');
      if (b) d.close(b.dataset.answer);
    });
    d.onclose = () => {
      d.remove();
      resolve(d.returnValue);
    };
    d.showModal();
    prepare?.(d);
  });
}
export async function story(
  root: HTMLElement,
  title: string,
  body: string,
  action: string,
  kicker = 'Королевская почта',
) {
  return (
    (await panel(
      root,
      '<small>' +
        kicker +
        '</small><h2>' +
        title +
        '</h2><p>' +
        body +
        '</p><button class="gold" data-answer="ok">' +
        action +
        icon('start') +
        '</button>',
    )) === 'ok'
  );
}

export async function splitPanel(root: HTMLElement, n: North) {
  const party = roster.getUnlocked();
  const ids = party.map((hero) => hero.id);
  const withoutOrders = party
    .filter(({ id }) => {
      if (!scriptLibrary.getCharacter(id)) return id !== 'archer';
      return !scriptLibrary.getActiveRules(id).rules.some((r) => r.enabled);
    })
    .map(({ id }) => roster.getDef(id)!.name);
  const chosen = new Set(n.group.length ? n.group : ids.filter((_, i) => i % 2 === 0));
  const result = await panel(
    root,
    `<small>Осада Крома</small><h2>Раздели отряд</h2>
  <p>Передовой отряд берёт ворота, остальные идут с Яном через гробницу к Вейру. Лучше отправить хотя бы двоих в каждую группу. Нажми на миньона, чтобы перевести его.</p>
  <div class="north-divide">${party.map(({ id, level }) => `<button data-assign="${id}"><i></i><b>${roster.getDef(id)!.name} · ${level}</b><span></span></button>`).join('')}</div>
  ${withoutOrders.length ? '<p>Без приказов · ' + withoutOrders.join(', ') + '. Задай действия перед боем или возьми управление на себя.</p>' : ''}
  <p class="north-counts"></p><button class="gold" data-answer="go" data-split>${n.group.length ? 'Принять состав' : 'Начать штурм'} ${icon('battle')}</button>`,
    'division',
    (d) => {
      const buttons = d.querySelectorAll<HTMLButtonElement>('[data-assign]');
      function update() {
        for (const b of buttons) {
          const front = chosen.has(b.dataset.assign!);
          b.setAttribute('aria-pressed', String(front));
          b.querySelector('span')!.textContent = front ? 'Штурм' : 'С Яном';
        }
        const invalid = chosen.size === 0 || chosen.size === party.length;
        d.querySelector<HTMLButtonElement>('[data-split]')!.disabled = invalid;
        d.querySelector('.north-counts')!.textContent = invalid
          ? 'Оставь хотя бы одного бойца в каждой группе.'
          : 'Штурм · ' + chosen.size + '     /     Тайный ход · ' + (party.length - chosen.size);
      }
      for (const b of buttons) {
        const id = b.dataset.assign!;
        portrait(
          b.querySelector('i')!,
          { charId: id, equipmentVisual: getEquipmentVisual(roster.getState(id)?.equipment) },
          94,
          99,
        );
        b.onclick = () => {
          if (chosen.has(id)) chosen.delete(id);
          else chosen.add(id);
          update();
        };
      }
      update();
    },
  );
  return result === 'go' && divide(n, ids, [...chosen]);
}
export async function economy(root: HTMLElement, n: North) {
  for (;;) {
    const cost = 4 + 4 * n.upgrades;
    const supplies = Object.entries(n.stock)
      .filter(([, qty]) => qty)
      .map(([m, qty]) => '<span>' + parts[m as keyof typeof parts][0] + ' ×' + qty + '</span>')
      .join('');
    const stages = ['Склад', 'Караванный двор', 'Вольная гильдия'];
    const answer = await panel(
      root,
      `<small>Кром · Припасы ${n.supplies} · Эссенции ${roster.getEssence()} · Вылазки ${n.raids}</small>
      <h2>Двор вылазок</h2><p>Победы на рубежах и вылазки приносят припасы. Каждая постройка даёт ещё 2 припаса за вылазку и 1 за бой на рубеже.</p>
      <div class="n-stores">${stages.map((s, i) => '<span class="' + (n.upgrades > i ? 'built' : '') + '">' + s + '</span>').join('')}</div>
      ${n.upgrades < 3 ? `<button data-answer="improve" data-improve ${n.supplies < cost ? 'disabled' : ''}>Построить · ${stages[n.upgrades]} за ${cost}</button>` : ''}
      ${n.upgrades ? `<button data-answer="ship" ${n.supplies < shipment.cost ? 'disabled' : ''}>Продать ${shipment.cost} припасов за ${shipment.essence} эссенций</button>` : ''}
      <p>За вылазку · Припасы +${3 + 2 * n.upgrades} · Материалы +5</p>
      <div class="n-expeditions">
        <button data-answer="engineer"><b>${wonNorth(n, 'engineer') ? zoneName('engineer') : 'Спасти инженера'}</b><span>Титан, янтарь и три корпуса</span></button>
        <button data-answer="mage"><b>${wonNorth(n, 'mage') ? 'Обсерватория' : 'Спасти мага'}</b><span>Вольфрам, нефрит и три печати</span></button>
      </div>
      <h3>Материалы</h3><div class="n-stores">${supplies || 'Склад пуст'}</div>`,
    );
    if (answer === 'ship') {
      const earned = shipSupplies(n);
      if (earned) {
        roster.addEssence(earned);
        worldMap.saveNorth();
      }
      continue;
    }
    if (answer !== 'improve') return answer;
    if (upgrade(n)) worldMap.saveNorth();
  }
}
export async function fieldChart(root: HTMLElement, n: North, sites: Site[]) {
  const { width: w, depth: h } = bounds(n.zone),
    index = regionNumber(n.zone);
  const path = roadsFor(n.zone)
    .map((points) => '<polyline points="' + points.map((p) => p.x + ',' + p.z).join(' ') + '"/>')
    .join('');
  const xy = (p: { x: number; z: number }) => 'left:' + (p.x / w) * 100 + '%;top:' + (p.z / h) * 100 + '%';
  const fg = fronts[index - 1],
    quest = n.zone + '-help';
  const jobs = fg
    ? `<p>${fg.resident} · ${n.flags.includes(quest + '-done') ? 'Поручение выполнено' : n.flags.includes(quest + '-got') ? 'Отнеси находку жителю' : n.flags.includes(quest) ? fg.request : 'Узнай, кому нужна помощь'}</p><p>${fg.victim} · ${n.flags.includes(quest + '-freed') ? 'Спасён' : fg.threat}</p>`
    : '';
  return panel(
    root,
    `<small>Выбери цель, и отряд пойдёт к ней</small><h2>${zoneName(n.zone)}</h2>
    <div class="n-map-grid"><div class="n-chart zone${index}" style="aspect-ratio:${w}/${h}">
    <svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" class="parchment" fill="none" stroke="#ffe0a6" stroke-dasharray="2 2" opacity=".8">${path}</svg>
    ${sites.map((s) => `<button data-kind="${s.kind}" title="${s.name}" aria-label="${s.name}" style="${xy(s)}" data-answer="${s.id}">${icon(s.kind === 'battle' ? 'battle' : s.kind === 'cache' ? 'available' : 'quest')}</button>`).join('')}
    <i style="${xy(n.position)}">${icon('player')}</i></div>
    <div class="n-directory">${jobs}${sites.map((s) => `<button data-destination="${s.id}" data-answer="${s.id}">${icon(s.kind === 'battle' ? 'battle' : s.kind === 'cache' ? 'available' : 'quest')}${s.name}</button>`).join('')}</div></div>`,
    'north-survey',
  );
}
