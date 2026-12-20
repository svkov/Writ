import { relief, surveyArt } from './northRelief';
import { distance } from '../core/kingdom';
import { northNode } from '../core/northBattles';
import { scriptLibrary } from '../core/scriptLibrary';
import {
  shipSupplies,
  shipment,
  raidMaterials,
  bounds,
  divide,
  fronts,
  regionNumber,
  upgrade,
  wonNorth,
  type North,
} from '../core/north';
import { travelRoute, questTargets } from '../core/northTravel';
import { zoneName, type Site } from '../core/northSites';
import { parts, type Material } from '../core/forging';
import { roster } from '../core/roster';
import { worldMap } from '../core/worldMap';
import { icon } from './expeditionGuide';
import { portrait } from './portraits';
import { getEquipmentVisual } from '../core/equipment';
import './northSurvey.css';

export function panel(
  root: HTMLElement,
  body: string,
  style = '',
  prepare?: (dialog: HTMLDialogElement) => void,
) {
  return new Promise<string>((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'north-panel ' + style;
    d.innerHTML =
      body + '<button class="dismiss" aria-label="Закрыть" data-answer="">' + icon('close') + '</button>';
    root.appendChild(d);
    // Native close is queued until a later frame. Resume controls in the task
    // that dismissed the map so an immediate E or J isn't lost.
    function dismiss(answer = '') {
      d.close(answer);
      d.remove();
      resolve(answer);
    }
    d.addEventListener('click', (e) => {
      const b = (e.target as Element).closest<HTMLElement>('[data-answer]');
      if (b) dismiss(b.dataset.answer);
    });
    d.addEventListener(
      'close',
      () => {
        if (d.isConnected) {
          d.remove();
          resolve(d.returnValue);
        }
      },
      { once: true },
    );
    d.addEventListener('cancel', (e) => {
      e.preventDefault();
      dismiss();
    });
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
  <p>Нажми на миньона, чтобы сменить его отряд. ${party.length >= 4 ? 'Лучше отправить хотя бы двоих в каждую группу.' : 'Оставь хотя бы одного бойца с Яном.'}</p>
  <div class="ns-columns"><div>${icon('battle')}<b>Штурм</b><span>У стен уклоняйся от взрывов и прерывай заклинания.</span></div><div>${icon('feather')}<b>С Яном</b><span>Пройди гробницу. Во дворе первым убери арбалетчика.</span></div></div>
  <div class="north-divide">${party.map(({ id, level }) => `<button data-assign="${id}"><i></i><b>${roster.getDef(id)!.name} · ${level}</b><span></span></button>`).join('')}</div>
  ${withoutOrders.length ? '<p>Без приказов · ' + withoutOrders.join(', ') + '. Задай действия перед боем или возьми управление на себя.</p>' : ''}
  <p class="north-counts" aria-live="polite"></p><button class="gold" data-answer="go" data-split>${n.group.length ? 'Принять состав' : 'Начать штурм'} ${icon('battle')}</button>`,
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
      .map(([m, qty]) => '<span>' + parts[m as Material][0] + ' ×' + qty + '</span>')
      .join('');
    const stages = ['Склад', 'Караванный двор', 'Вольная гильдия'];
    const excursion = (id: 'engineer' | 'mage', task: string) => `
      <button data-answer="${id}">
        <b>${icon(id === 'engineer' ? 'workshop' : 'compass')}${wonNorth(n, id) ? zoneName(id) : task}</b>
        <span>${raidMaterials[id].map((m) => parts[m][0]).join(' · ')}</span>
      </button>`;
    const answer = await panel(
      root,
      `<small>Замок Кром · Вылазок ${n.raids}</small>
      <h2>Двор вылазок</h2>
      <div class="ns-columns"><div>${icon('camp')}<b>Припасы · ${n.supplies}</b><span>+ ${3 + 2 * n.upgrades} за вылазку, + ${1 + n.upgrades} за бой на рубеже</span></div>
      <div>${icon('purse')}<b>Эссенции · ${roster.getEssence()}</b><span>${n.upgrades ? 'Припасы можно продать' : 'Построй склад для торговли'}</span></div></div>
      <div class="n-stores">${stages.map((s, i) => '<span class="' + (n.upgrades > i ? 'built' : '') + '">' + icon(n.upgrades > i ? 'completed' : n.upgrades === i ? 'workshop' : 'locked') + s + '</span>').join('')}</div>
      ${n.upgrades < 3 ? `<p>Следующая постройка даст ещё 2 припаса за вылазку и 1 за бой на рубеже.</p>` : ''}
      <div class="ns-management">
      ${n.upgrades < 3 ? `<button data-answer="improve" data-improve ${n.supplies < cost ? 'disabled' : ''}>Построить · ${stages[n.upgrades]} за ${cost} ${cost === 4 ? 'припаса' : 'припасов'}</button>` : ''}
      ${n.upgrades ? `<button data-answer="ship" ${n.supplies < shipment.cost ? 'disabled' : ''}>Продать ${shipment.cost} припасов за ${shipment.essence} эссенций</button>` : ''}
      </div>
      <h3>Начать вылазку</h3>
      <div class="n-expeditions">${excursion('engineer', 'Спасти инженера')}${excursion('mage', 'Спасти мага')}</div>
      <h3>Материалы в запасе</h3><div class="n-stores">${supplies || 'Склад пуст'}</div>`,
      'ns-economy',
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
function surveyIcon(s: Site) {
  if (s.kind === 'battle') return icon(northNode(s.id)?.type === 'boss' ? 'crown' : 'battle');
  if (s.id === 'parcel') return icon('quest');
  if (s.kind === 'cache') return icon('available');
  if (s.kind === 'engine' || s.kind === 'build') return icon('workshop');
  if (s.kind === 'talk') return icon('talk');
  return icon(s.kind === 'portal' ? 'map' : 'feather');
}

function surveyProgress(n: North) {
  const front = fronts[regionNumber(n.zone) - 1];
  if (front) {
    if (wonNorth(n, n.zone + '_5')) return 'Печать восстановлена';
    const count = [1, 2, 3, 4].filter((i) => wonNorth(n, n.zone + '_' + i)).length;
    return count === 4 ? 'Страж печати · ' + front.boss : 'Дозоры · ' + count + ' из 4';
  }
  switch (n.zone) {
    case 'pursuit':
      if (wonNorth(n, 'veir')) return 'Дорога к пристани свободна';
      if (wonNorth(n, 'crypt')) return 'Победи Вердена Вейра';
      if (!wonNorth(n, 'chase3'))
        return 'Погоня · ' + n.wins.filter((id) => id.startsWith('chase')).length + ' из 3';
      if (!n.group.length) return 'Подготовь штурм';
      return (
        'Проломы ' +
        n.breaches.length +
        '/3 · Караулы ' +
        n.wins.filter((id) => id.startsWith('gate')).length +
        '/3'
      );
    case 'crypt':
      return n.flags.includes('vision') ? 'Победи скелетов' : 'Встреться с духом короля';
    case 'castle':
      return 'Кром · Строения ' + n.upgrades + ' из 3';
    case 'engineer':
      return wonNorth(n, 'engineer') ? 'Вылазка за металлом' : 'Освободи Руну';
    case 'mage':
      return wonNorth(n, 'mage') ? 'Вылазка за печатями' : 'Найди Ивара';
    case 'dragon':
      return 'Победи Арката';
  }
}

function siteDetails(n: North, s: Site) {
  const front = fronts[regionNumber(n.zone) - 1];
  const q = n.zone + '-help';
  if (s.id === 'village' && front) {
    if (n.flags.includes(q + '-got')) return 'Верни находку и получи награду';
    return n.flags.includes(q) ? front.request : 'Поговори и узнай о поручении';
  }
  if (s.id === 'parcel' && front) return 'Забери груз · ' + front.resident;
  if (s.id === 'prisoner' && front)
    return wonNorth(n, n.zone + '_3') ? 'Дорога свободна. Забери награду.' : front.threat;
  if (s.kind === 'cache') return 'Материал для кузни · 2 шт.';
  if (s.kind === 'battle') return northNode(s.id)?.enemies;
  if (s.kind === 'engine')
    return 'Наведи катапульту на золотую метку. За точный удар на стене Крома поднимут твой вымпел.';
  if (s.kind === 'discovery') return 'Вернись к месту находки.';
  if (s.id === 'vision') return 'Поговори с духом Орена у подземных врат.';
  if (s.id === 'divide') return 'Выбери, кто возьмёт ворота, а кто пойдёт с Яном.';
  return 'Выбери точку на карте или в списке.';
}

// Pins may be wider than the gap between a landmark and a deposit at phone widths.
// Move just the label, keeping the route endpoint and the movement target exact.
function fitPins(chart: HTMLElement) {
  const pins = [...chart.querySelectorAll<HTMLElement>('.ns-pin')].sort(
    (a, b) => Number(a.dataset.kind === 'cache') - Number(b.dataset.kind === 'cache'),
  );
  const observer = new ResizeObserver(() => {
    const w = chart.clientWidth,
      h = chart.clientHeight;
    const occupied: { x: number; y: number; r: number }[] = [];
    for (const pin of pins) {
      const startX = (parseFloat(pin.style.left) * w) / 100,
        startY = (parseFloat(pin.style.top) * h) / 100;
      const r = pin.offsetWidth / 2;
      let x = startX,
        y = startY;
      for (let i = 0; i < 80; i++) {
        const radius = Math.sqrt(i) * 3;
        x = Math.min(w - r, Math.max(r, startX + Math.cos(i * 2.4) * radius));
        y = Math.min(h - r, Math.max(r, startY + Math.sin(i * 2.4) * radius));
        if (!occupied.some((p) => Math.hypot(x - p.x, y - p.y) < p.r + r + 2)) break;
      }
      occupied.push({ x, y, r });
      pin.style.translate = Math.round(x - startX) + 'px ' + Math.round(y - startY) + 'px';
    }
  });
  observer.observe(chart);
  return observer;
}

export async function fieldChart(root: HTMLElement, n: North, sites: Site[]) {
  const { width: w, depth: h } = bounds(n.zone);
  const { main: primary, current } = questTargets(n, sites);
  const here = n.position;
  const xy = (p: typeof here) => 'left:' + (p.x / w) * 100 + '%;top:' + (p.z / h) * 100 + '%';
  const ranges = new Map(
    sites.map((s) => {
      const route = travelRoute(n, s);
      const length = route.reduce((sum, p, i) => sum + distance(i ? route[i - 1] : here, p), 0);
      return [
        s,
        {
          line: [here, ...route].map((p) => p.x + ',' + p.z).join(' '),
          length: Math.round(length),
          open: !!route.length,
        },
      ];
    }),
  );
  function rangeLabel(s: Site) {
    const range = ranges.get(s)!;
    return range.open ? range.length + '\u00a0м' : 'За стеной';
  }
  const route = sites.filter(
    (s) =>
      s === primary ||
      s.kind === 'battle' ||
      s.kind === 'build' ||
      s.kind === 'engine' ||
      s.kind === 'portal',
  );
  const people = sites.filter((s) => !route.includes(s) && (s.kind === 'talk' || s.id === 'parcel'));
  const stashes = sites
    .filter((s) => s.kind === 'cache' && s.id !== 'parcel')
    .sort((a, b) => ranges.get(a)!.length - ranges.get(b)!.length);
  const extras = sites.filter((s) => !route.includes(s) && !people.includes(s) && !stashes.includes(s));
  const suggested = current ?? people[0] ?? extras[0] ?? stashes[0];
  const priority = (a: Site, b: Site) => Number(b === suggested) - Number(a === suggested);
  function group(label: string, list: Site[]) {
    if (!list.length) return '';
    return `<section><small>${label}</small>${list
      .sort(priority)
      .map(
        (
          s,
        ) => `<button data-destination="${s.id}" data-answer="${s.id}" data-kind="${s.kind}" ${!ranges.get(s)!.open ? 'disabled' : ''}>
       ${surveyIcon(s)}<span>${s.name}</span><em>${rangeLabel(s)}</em></button>`,
      )
      .join('')}</section>`;
  }
  const materials = [...new Set(stashes.map((s) => s.material))].map((id) => {
    const s = stashes.find((s) => s.material === id)!;
    return `<button data-kind="cache" data-answer="${s.id}" title="К ближайшей точке · ${rangeLabel(s)}">${surveyIcon(s)}<span>${s.name}</span><em>${rangeLabel(s)}</em></button>`;
  });
  const memo: Partial<Record<North['zone'], string>> = {
    pursuit: wonNorth(n, 'veir')
      ? 'Здесь начиналась погоня. Можно вернуться за пропущенными находками.'
      : wonNorth(n, 'crypt')
        ? 'За стеной остался последний отряд Вейра.'
        : !n.group.length
          ? 'Пройди от причала по следам обоза до лагеря у стен. Там можно разделить отряд.'
          : 'Пробей обе стены и ворота. В каждый боковой пролом можно войти сразу. Разбей стражу на флангах и захвати надвратную башню, чтобы подать Яну сигнал.',
    crypt: 'Вторая группа вошла в тайный ход с Яном. За склепом Орена есть выход во двор замка.',
    engineer:
      'В кузне хранятся бронепластины, волокно и чароруда. Выбор корпуса определит, как сражается миньон.',
    mage: 'В обсерватории можно добыть материалы для сердец и печатей. Вольфрам даёт «Огненную бурю», нефрит восстанавливает здоровье.',
    dragon:
      'Громовой колокол повторяет рёв Арката по всему отряду. Разбей его первым. Когда дракон начнёт красть здоровье, разводи миньонов.',
    castle: 'Во дворе можно снарядить вылазку, построить склад и собрать миньона.',
  };
  const pins = sites
    .map((s) => {
      const cache = stashes.includes(s);
      return `<button class="ns-pin" ${cache ? 'data-destination="' + s.id + '"' : ''} data-answer="${s.id}" aria-label="${s.name} · ${rangeLabel(s)}" style="${xy(s)}" data-kind="${s.id === 'parcel' ? 'talk' : s.kind}" ${!ranges.get(s)!.open ? 'disabled' : ''}>${surveyIcon(s)}</button>`;
    })
    .join('');
  return panel(
    root,
    `<div class="ns-heading">
    <h2 id="ns-name" tabindex="-1" autofocus>${zoneName(n.zone)}</h2>
    <strong>${icon('quest')}${surveyProgress(n)}</strong></div>
    <div class="n-map-grid">
      <section class="ns-page" style="--ns-ratio:${w / h}">
        <div class="n-chart" style="aspect-ratio:${w}/${h}">${surveyArt(n)}${pins}
          <i class="ns-here" style="${xy(here)}" aria-label="Ты здесь">${icon('player')}</i>
          <div class="ns-label" hidden></div>
        </div>
        <div class="ns-key"><span>${icon('player')}Ты здесь</span><span>${icon('battle')}Бой</span><span>${icon('talk')}Житель</span><span>${icon('available')}Материал</span></div>
        <div class="ns-focus" aria-live="polite"><div><b></b><span></span></div><button class="gold"></button></div>
      </section>
      <div class="n-directory">
        ${memo[n.zone] ? '<div class="ns-memo">' + icon('book') + memo[n.zone] + '</div>' : ''}
        ${group('Цели похода', route)}${group('Помощь жителям', people)}${group('Открытые места', extras)}
        ${materials.length ? '<section><small>Ближайшие материалы</small>' + materials.join('') + '</section>' : ''}
      </div>
    </div>`,
    'north-survey',
    (d) => {
      d.setAttribute('aria-labelledby', 'ns-name');
      const chart = d.querySelector<HTMLElement>('.n-chart')!;
      chart.prepend(relief(n.zone));
      const observer = fitPins(chart);
      d.addEventListener('close', () => observer.disconnect(), { once: true });
      const tag = d.querySelector<HTMLElement>('.ns-label')!;
      const action = d.querySelector<HTMLButtonElement>('.ns-focus button')!;
      const options = d.querySelectorAll<HTMLButtonElement>('.ns-pin,.n-directory button');
      function select(s: Site, showLabel: boolean) {
        const range = ranges.get(s)!;
        for (const target of options) target.classList.toggle('picked', target.dataset.answer === s.id);
        for (const path of d.querySelectorAll('[data-route]')) path.setAttribute('points', range.line);
        d.querySelector('.ns-focus b')!.textContent = s.name + ' · ' + rangeLabel(s);
        d.querySelector('.ns-focus span')!.textContent = siteDetails(n, s) ?? '';
        action.dataset.answer = s.id;
        action.disabled = !range.open;
        action.innerHTML = 'Идти ' + icon('start');
        tag.textContent = s.name;
        tag.hidden = !showLabel;
        if (showLabel) {
          const half = tag.offsetWidth / 2 + 6;
          tag.style.left =
            Math.max(half, Math.min(chart.clientWidth - half, (s.x / w) * chart.clientWidth)) + 'px';
          tag.style.top =
            (s.z / h) * chart.clientHeight +
            ((s.z / h) * chart.clientHeight < 50 ? 21 : -21 - tag.offsetHeight) +
            'px';
        }
      }
      for (const b of options) {
        const s = sites.find((s) => s.id === b.dataset.answer)!;
        b.onpointerenter = () => select(s, true);
        b.onfocus = () => select(s, true);
        b.onpointerleave = b.onblur = () => {
          tag.hidden = true;
        };
      }
      if (suggested) select(suggested, false);
      else {
        d.querySelector('.ns-focus b')!.textContent = 'Земли исследованы';
        d.querySelector('.ns-focus span')!.textContent = 'Поблизости больше нет целей.';
        action.dataset.answer = '';
        action.textContent = 'Назад';
      }
    },
  );
}
