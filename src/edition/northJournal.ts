import { discoveries } from '../core/northDiscoveries';
import { type North, type Zone, fronts, regionNumber, conquered, wonNorth, seals } from '../core/north';
import { parts } from '../core/forging';
import { zoneName, type Site } from '../core/northSites';
import { questTargets } from '../core/northTravel';
import { icon } from './expeditionGuide';
import { panel } from './northPanels';
import './northTrail.css';

const chapters: Zone[] = ['pursuit', 'front1', 'front2', 'front3', 'front4'];
const hints = [
  ['Вдоль дороги от пристани стоит почтовый ящик.', 'Поищи следы колёс между вторым и третьим дозорами.'],
  [
    'К северу от переправы растёт старый дуб.',
    'На склоне между вторым и третьим дозорами видны лопасти.',
    'К юго-западу от четвёртого дозора яблони растут прямо из телеги.',
  ],
  [
    'У первой развилки пахнет выпечкой.',
    'К юго-востоку от второго дозора из камня торчат рукояти.',
    'На полпути между третьим и четвёртым дозором ещё работает насос.',
  ],
  [
    'На дороге от переправы остались следы полозьев.',
    'Западнее второго дозора на снегу блестит медь.',
    'За северным перевалом по пути к печати слышна музыка.',
  ],
  [
    'Старую шхуну вынесло на берег к северу от переправы.',
    'За вторым дозором, к северо-востоку, мигает огонёк.',
    'Между четвёртым дозором и печатью в тумане звенит колокол.',
  ],
];

export function readFinding(
  root: HTMLElement,
  n: North,
  place: ReturnType<typeof discoveries>[number],
  reward?: string,
) {
  const local = discoveries(n.zone);
  const count = local.filter((p) => n.flags.includes(p.id)).length;
  return panel(
    root,
    `<small>${icon('feather')} Ян Вель · ${zoneName(n.zone)}</small>
    <h2>${place.name}</h2><p>${place.note}</p>
    <div class="n-imprint">${reward ? icon('available') + ' В кузницу · ' + reward + ' ×1' : icon('book') + ' Путевые заметки · ' + count + ' из ' + local.length}</div>
    <div class="answers"><button class="gold" data-answer="ok">Продолжить путь ${icon('start')}</button></div>`,
    'letter n-letter',
  );
}

export function travelBook(root: HTMLElement, n: North, sites: Site[], mission: string) {
  const active = questTargets(n, sites);
  const f = fronts[regionNumber(n.zone) - 1];
  const q = n.zone + '-help';
  const task = (s: Site | undefined, id: string, label: string, description: string) =>
    s
      ? `<button data-track="${id}" data-answer="${id}" aria-pressed="${id === active.currentKey}">
      ${icon(id === 'main' ? 'crown' : 'quest')}<span><b>${label}</b>${description}</span>${icon('start')}</button>`
      : '';
  const tasks =
    task(active.main, 'main', mission, active.main?.name ?? '') +
    (f
      ? task(
          active.cargo,
          'cargo',
          f.resident,
          n.flags.includes(q + '-got') ? 'Отнеси находку обратно · ' + f.cargo : f.request,
        ) +
        task(
          active.captive,
          'captive',
          f.victim,
          wonNorth(n, n.zone + '_3') ? 'Дорога свободна. Вернись за наградой.' : f.threat,
        )
      : '');
  const current = chapters.indexOf(n.zone);
  const entries = chapters.map((zone, index) => {
    const local = discoveries(zone);
    const logged = local.filter((p) => n.flags.includes(p.id));
    if (index !== current && !logged.length && (zone !== 'pursuit' || n.zone !== 'castle')) return '';
    const reward = fronts[index - 1];
    const reachable = zone === n.zone && sites.some((s) => s.kind === 'discovery');
    const notes = local
      .map((p, i) =>
        n.flags.includes(p.id)
          ? `<details data-entry="${p.id}"><summary>${icon('feather')}${p.name}</summary><p>${p.note}</p></details>`
          : reachable
            ? `<p class="n-clue">${icon('compass')}${hints[index][i]}</p>`
            : '',
      )
      .join('');
    const back =
      zone === 'pursuit' && n.zone === 'castle' && logged.length < local.length
        ? '<button data-answer="coast">' + icon('ship') + ' Вернуться к пристани</button>'
        : '';
    return `<section><h3>${zoneName(zone)} <b>${logged.length} / ${local.length}</b></h3>
      ${reward ? `<div class="n-prize">${logged.length === 3 ? 'Получено' : 'За три записи'} · ${parts[reward.seal][0]} ×1</div>` : ''}
      ${notes}${zone === n.zone && !reachable && logged.length < local.length ? '<p>К пристани можно будет вернуться после захвата Крома.</p>' : ''}${back}</section>`;
  });
  if (current >= 0) entries.unshift(...entries.splice(current, 1));
  const progress = conquered(n)
    ? `<div class="n-seals"><small>Печати · ${seals(n)} из 4</small>
    ${fronts.map((front, i) => `<div>${icon(wonNorth(n, 'front' + (i + 1) + '_5') ? 'completed' : 'available')}${front.name}</div>`).join('')}</div>`
    : '';
  return panel(
    root,
    `<small>${icon('book')} Северные земли</small><h2>Дневник Яна</h2>
  <div class="n-pages"><div><small>Куда идти</small>${tasks || '<p>' + mission + '</p>'}${progress}</div>
    <div><small>Путевые заметки</small>${entries.join('') || '<p>Ищи на дороге места со знаком пера. Здесь останутся записи Яна.</p>'}</div>
  </div>`,
    'n-log',
  );
}
