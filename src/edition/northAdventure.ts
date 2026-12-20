import { batteries, breach, siegeScene } from '../core/krom';
import { catapultSequence } from './kromShot';
import { readFinding, travelBook } from './northJournal';
import { discoveries, recordDiscovery } from '../core/northDiscoveries';
import { questTargets, stepPatrol, travelRoute } from '../core/northTravel';
import type { WebGLRenderer } from 'three';
import { distance, type Point } from '../core/kingdom';
import { parts } from '../core/forging';
import {
  addStock,
  bounds,
  conquered,
  flag,
  fronts,
  moveZone,
  landing,
  regionNumber,
  seals,
  wonNorth,
  type North,
  type Zone,
} from '../core/north';
import { canCross, northSites, northernRoute, siege, zoneName, type Site } from '../core/northSites';
import { roster } from '../core/roster';
import { worldMap } from '../core/worldMap';
import { playNorthCinema } from './northCinema';
import { seaChart, worldChart } from './northChart';
import { northSmith } from './northSmith';
import { economy, fieldChart, splitPanel, story } from './northPanels';
import { northView } from './northView';
import { icon } from './expeditionGuide';
import { clockLabel } from './daylight';
import { silence } from './voice';
import { sound } from './sound';
import './north.css';

const save = () => worldMap.saveNorth();
function mission(n: North, s?: Site, rescue = false) {
  if (n.zone === 'crypt')
    return s?.id === 'vision' ? 'Иди на голос в усыпальнице' : 'Пробейся к тайному выходу';
  if (n.zone === 'pursuit') {
    if (conquered(n)) return 'Вернуться в Кром';
    if (s?.id === 'veir') return 'Настигни Вейра во дворе';
    if (s?.id === 'divide') return 'Вейр укрылся в Кроме. Раздели отряд';
    if (s?.kind === 'engine') return 'Пробей стену · ' + n.breaches.length + ' из 3';
    if (s?.id === 'gate3') return 'Захвати башню и подай сигнал Яну';
    if (siege(n)) return 'Войди в пролом и разбей караул';
    return 'Догони Вердена Вейра';
  }
  if (n.zone === 'castle') {
    if (!wonNorth(n, 'engineer')) return 'Освободи инженера Руну';
    if (!wonNorth(n, 'mage')) return 'Разыщи мага Ивара';
    return wonNorth(n, 'dragon')
      ? 'Мир в Ардене · Вольные вылазки'
      : seals(n) === 4
        ? 'Найди логово Арката'
        : 'Верни силу печатям · ' + seals(n) + ' из 4';
  }
  if (n.zone === 'dragon') return 'Останови Арката';
  if (n.zone === 'mage')
    return wonNorth(n, 'mage') ? 'Собери материалы для печатей' : 'Спаси Ивара в обсерватории';
  if (n.zone === 'engineer')
    return wonNorth(n, 'engineer') ? 'Собери детали для корпусов' : 'Освободи Руну в кузне';
  const f = fronts[regionNumber(n.zone) - 1];
  if (s?.id === 'parcel') return 'Найди груз · ' + f.resident;
  if (s?.id === 'village') return 'Верни находку · ' + f.cargo;
  if (s?.id === 'prisoner') return 'Забери награду за спасение';
  if (rescue && s?.id === n.zone + '_3') return 'Разбей дозор · ' + f.victim;
  if (wonNorth(n, n.zone + '_5')) return 'Печать восстановлена · В Кром';
  const wins = n.wins.filter((id) => id.startsWith(n.zone + '_')).length;
  return wins < 4 ? 'Разбей дозоры · ' + wins + ' из 4' : 'Страж печати · ' + f.boss;
}
export async function northAdventure(renderer: WebGLRenderer): Promise<string> {
  silence();
  const n = worldMap.north;
  if (!n.flags.includes('sailed')) {
    await playNorthCinema(
      renderer,
      'sail',
      roster.getUnlocked().map((s) => s.id),
    );
    await seaChart();
    flag(n, 'sailed');
    save();
  }
  for (;;) {
    sound.scene(siege(n) ? 'siege' : 'camp');
    const scene = siegeScene(n);
    if (scene) {
      await playNorthCinema(renderer, scene, n.group, n.rear);
      delete n.pendingScene;
      save();
    }
    const action = await playField(renderer, n);
    save();
    if (action === 'vision') {
      await playNorthCinema(renderer, 'vision', n.rear);
      flag(n, 'vision');
      save();
    } else if (action !== 'refresh') {
      if (siege(n)) sound.scene('camp');
      return action;
    }
  }
}

function siegeOrders(n: North, sites: Site[]) {
  if (!siege(n)) return '';
  const orders = batteries.map(({ guard, name }, index) => {
    const intact = !n.breaches.includes(index);
    const order = sites.find((p) => p.id === (intact ? 'shoot' + index : guard));
    const taken = wonNorth(n, guard);
    const mark = intact ? 'available' : taken ? 'completed' : order ? 'battle' : 'locked';
    const action = intact
      ? 'Катапульта'
      : taken
        ? 'Взят'
        : order
          ? index === 1
            ? 'Решётка'
            : 'Караул'
          : 'Нужны фланги';
    return `<button data-sector="${index}" data-order="${order?.id ?? ''}" ${order ? '' : 'disabled'}>${icon(mark)}<span>${name}<small>${action}</small></span></button>`;
  });
  return `<div class="krom-orders" role="group" aria-label="Направления штурма">${orders.join('')}</div>`;
}

function playField(renderer: WebGLRenderer, n: North) {
  return new Promise<string>((resolve) => {
    const sites = northSites(n);
    const collected = (s: Site) => !!s.material && n.flags.includes(s.id);
    let { current: main, currentKey } = questTargets(n, sites);
    const zone = n.zone,
      front = regionNumber(zone);
    const { width, depth } = bounds(zone);
    if (!canCross(n, n.position)) n.position = landing(zone);
    const view = northView(renderer, n, sites);
    const pos = n.position;
    const root = document.createElement('main');
    root.className = 'atlas north';
    root.dataset.north = zone;
    root.dataset.worldMapScreen = 'true';
    const members = siege(n)
      ? n.group
      : n.zone === 'crypt' || (n.zone === 'pursuit' && wonNorth(n, 'crypt') && !conquered(n))
        ? n.rear
        : [];
    document.body.classList.toggle('workshop-news', roster.hasWorkshopNews());
    const party = members
      .map((id) => roster.getDef(id)?.name)
      .filter(Boolean)
      .join(' · ');
    const hub = n.zone === 'castle';
    const canReturn = conquered(n);
    const actions: [string, string, Parameters<typeof icon>[0]][] = hub
      ? [
          ['economy', 'Вылазки', 'camp'],
          ['smith', 'Кузня', 'workshop'],
          ['council', 'Рубежи', 'map'],
        ]
      : [];
    root.innerHTML = `
      <div class="terrain-hit" data-ground></div><div class="world-labels"></div>
      <section class="location"><i>${icon('compass')}</i><div><small></small><h1>${siege(n) ? 'Штурм Крома' : zoneName(zone)}</h1></div></section>
      <nav>
        <button data-world-map-action="title" aria-label="Лагерь">${icon('camp')}<span>Лагерь</span></button>
        <button data-world-map-action="workshop" aria-label="Мастерская">${icon('workshop')}<span>Мастерская</span></button>
        <button data-journal aria-label="Дневник Яна" title="Дневник Яна · J">${icon('book')}<span>Дневник</span></button>
        <button data-leave aria-label="${!hub && canReturn ? 'В Кром' : 'В Арден'}">${icon('crown')}<span>${hub ? 'В Арден' : canReturn ? 'В Кром' : 'В Арден'}</span></button>
      </nav>
      <div class="trail-status" role="status"><span hidden></span><span data-pursuit hidden></span></div>
      <button class="world-tag proximity" hidden></button>
      ${siegeOrders(n, sites)}
      ${party ? `<button class="n-members" data-regroup title="Изменить состав отрядов"><small>${siege(n) ? 'Штурмовой отряд' : 'Вместе с Яном'} · Сменить</small>${party}</button>` : ''}
      ${hub ? `<div class="n-hub">${actions.map(([id, label, mark]) => `<button data-hub="${id}">${icon(mark)} ${label}</button>`).join('')}</div>` : ''}
      <button class="chart-open" data-overview>${icon('map')}${hub ? 'Мир' : 'Карта'}</button>
      <footer><button data-world-map-start><i>${icon('player')}</i><span><small></small><strong></strong></span><b></b></button>
      <span class="walk-guide">WASD или клик · E рядом с целью · Tab карта · J дневник</span></footer>`;
    document.body.appendChild(root);
    const get = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
    const events = new AbortController(),
      keys = new Set<string>();
    const frameTarget = get('[data-world-map-start]'),
      hint = get('.trail-status span');
    const units = sites.map((site) => {
      const tag = document.createElement('button');
      tag.className = 'world-tag';
      tag.dataset.site = site.id;
      tag.dataset.kind = site.kind;
      tag.dataset.goal = String(main === site);
      tag.innerHTML =
        icon(
          site.kind === 'battle'
            ? 'battle'
            : site.kind === 'discovery'
              ? 'feather'
              : site.kind === 'cache' || site.kind === 'engine'
                ? 'available'
                : site.kind === 'portal'
                  ? 'crown'
                  : 'quest',
        ) +
        '<span>' +
        (site.kind === 'engine' ? batteries[Number(site.id.slice(-1))].name : site.name) +
        '</span>';
      tag.setAttribute('aria-label', site.name);
      tag.onclick = () => travel(site);
      get('.world-labels').append(tag);
      // Returning from preparation leaves the party at the encounter. Allow walking away.
      return {
        site,
        tag,
        home: { x: site.x, z: site.z },
        chasing: false,
        retreat: distance(pos, site) > 10 ? undefined : distance(pos, site),
      };
    });
    let frame = 0,
      ended = false,
      paused = false,
      heading = siege(n) ? Math.PI : 0.3,
      time = 0,
      last = 0,
      saveAt = 0,
      hideAt = 0;
    let route: Point[] = [],
      goal: Site | undefined;
    let touch: { id: number; x: number; y: number; move?: Point } | undefined;
    let dirty = false,
      footstep = 0,
      stepIndex = 0,
      alarm = false,
      nextSound = 1;
    function fieldAudio(moving: boolean, chased: boolean) {
      if (chased !== alarm) {
        alarm = chased;
        sound.scene(alarm ? 'battle' : 'camp');
        if (alarm) sound.cue('clang', 0.32);
        else note('Погоня закончилась');
      }
      if (moving && time >= footstep) {
        sound.cue('step', 0.14, stepIndex % 2 ? 0.07 : -0.07, (stepIndex++ % 2) * 2 + (front === 3 ? 4 : 0));
        footstep = time + 0.21;
      }
      if (time < nextSound || alarm) return;
      const pan = 0.43 * Math.sin(time * 0.98);
      if ((zone === 'pursuit' && pos.x < 46) || front === 4 || zone === 'mage')
        sound.cue('surf', 0.24, pan, -1 + pan * 4);
      else if (siege(n) || front === 2 || zone === 'dragon' || zone === 'engineer')
        sound.cue('embers', 0.26, pan, pan * 6);
      else if (front === 3) sound.cue('gust', 0.23, pan, pan * 7);
      else if (zone === 'crypt') sound.cue('chime', 0.13, pan, -12);
      else if (zone === 'castle' && wonNorth(n, 'engineer') && pos.x > 102)
        sound.cue('clang', 0.14, 0.42, -5);
      else if (zone !== 'castle') sound.cue('bird', 0.13, pan, pan * 8);
      nextSound = time + (front === 4 || zone === 'mage' || front === 3 ? 4.7 : 8.2) + pan * 3;
    }
    const prompt = get('.proximity');
    const danger = get('[data-pursuit]');
    function nearest(point: Point, radius: number, hitModel = false) {
      let pick: Site | undefined;
      for (const s of sites) {
        if (collected(s)) continue;
        const d = distance(s, point);
        const near =
          hitModel && s.kind === 'discovery' ? Math.min(d, distance({ x: s.x, z: s.z - 4 }, point)) : d;
        if (near < radius) {
          radius = near;
          pick = s;
        }
      }
      return pick;
    }
    function useNearby() {
      const site = nearest(pos, 4.4);
      if (site?.kind === 'engine') travel(site);
      else if (site) void modal(() => interact(site));
    }
    prompt.onclick = useNearby;
    function track(which: 'main' | 'cargo' | 'captive') {
      if (front) (n.tracking ??= {})[zone] = which;
      ({ current: main, currentKey } = questTargets(n, sites));
      for (const u of units) u.tag.dataset.goal = String(main === u.site);
      save();
    }
    async function journal() {
      const target = await travelBook(root, n, sites, mission(n, questTargets(n, sites).main));
      if (target === 'coast' && hub) transition('pursuit');
      else if (target === 'main' || target === 'cargo' || target === 'captive') {
        track(target);
        if (main) travel(main);
      }
    }
    function stop() {
      goal = undefined;
      route = [];
      keys.clear();
      touch = undefined;
    }
    function finish(id: string) {
      if (ended) return;
      ended = true;
      if (alarm && !sites.some((s) => s.kind === 'battle' && s.id === id)) sound.scene('camp');
      events.abort();
      cancelAnimationFrame(frame);
      root.remove();
      view.remove();
      resolve(id);
    }
    function note(value: string) {
      hint.hidden = false;
      hint.textContent = value;
      hideAt = time + 4.5;
    }
    function transition(next: Zone) {
      if (next !== zone) moveZone(n, next);
      finish('refresh');
    }
    async function openChart() {
      if (hub) {
        const next = await worldChart(n);
        if (next === 'arden') finish('arden');
        else if (next) transition(next);
      } else {
        const available = sites.filter(
          (s) => !collected(s) && (s.kind !== 'discovery' || n.flags.includes(s.id)),
        );
        const id = await fieldChart(root, n, available);
        const site = sites.find((p) => p.id === id);
        if (site) travel(site);
      }
    }
    async function modal(fn: () => Promise<void>) {
      if (paused || ended) return;
      paused = true;
      stop();
      save();
      try {
        await fn();
      } finally {
        paused = false;
        last = performance.now();
      }
    }
    async function interact(p: Site) {
      stop();
      if (p.kind === 'discovery') {
        const place = discoveries(zone).find((s) => s.id === p.id)!;
        const reward = recordDiscovery(n, p.id);
        save();
        sound.cue(
          reward ? 'learn' : place.model === 'bell' || place.model === 'chimes' ? 'chime' : 'page',
          0.38,
        );
        view.inspect(p);
        root.classList.add('reading');
        try {
          await readFinding(root, n, place, reward);
        } finally {
          root.classList.remove('reading');
          view.inspect();
        }
        return;
      }
      if (p.kind === 'battle') {
        sound.cue('blade');
        finish(p.id);
        return;
      }
      if (p.id === 'vision') {
        finish('vision');
        return;
      }
      if (p.id === 'divide') {
        if (roster.getUnlocked().length < 2) {
          await story(
            root,
            'Один отряд не справится',
            'Вернись в Арден и найми у Левона ещё одного миньона.',
            'Понятно',
          );
        } else if (await splitPanel(root, n)) {
          n.notice = 'Выбери, с какой стены начать штурм.';
          finish('refresh');
        }
      } else if (p.kind === 'engine') {
        const i = Number(p.id.slice(-1));
        if (n.breaches.includes(i)) return;
        const fired = await view.fire(
          catapultSequence(root, i, (offset) => {
            if (breach(n, i, offset)) save();
          }),
        );
        if (!fired) return;
        n.notice =
          i === 1
            ? wonNorth(n, 'gate1') && wonNorth(n, 'gate2')
              ? 'Ворота разбиты. Осталась решётка.'
              : 'Ворота разбиты. Очисти фланги, чтобы добраться до решётки.'
            : n.breaches.length === 3
              ? 'Разбей караул за стеной.'
              : 'Иди в пролом или продолжай обстрел.';
        finish('refresh');
      } else if (p.id === 'council') await openChart();
      else if (p.id === 'smith') {
        await northSmith(n);
        save();
      } else if (p.id === 'economy') {
        const before = n.upgrades;
        const answer = await economy(root, n);
        if (answer === 'engineer' || answer === 'mage') transition(answer);
        else if (n.upgrades !== before) finish('refresh');
      } else if (p.id === 'engineer' || p.id === 'mage') {
        const eng = p.id === 'engineer';
        const go = await story(
          root,
          eng ? 'Мастер осадных машин' : 'Голос под водой',
          eng
            ? 'Вейр оставил в кузне караул. Там держат Руну, инженера королевской гвардии. Если вызволим её, она научит нас собирать тела миньонов.'
            : 'Под куполом обсерватории ещё горит свет. Маг Ивар удерживает воду за стенами. Нужно разбить стражей, пока у него остались силы. Только Ивар может оживить механическое сердце.',
          'Начать вылазку',
          'Кром · Совет',
        );
        if (go) transition(p.id);
      } else if (p.material && flag(n, p.id)) {
        addStock(n, p.material, 2);
        sound.cue('equip');
        note('В запасах · ' + parts[p.material][0] + ' ×2');
        save();
      } else if (front) {
        const f = fronts[front - 1],
          q = zone + '-help';
        if (p.id === 'parcel') {
          flag(n, q + '-got');
          n.notice = f.cargo + ' · Вернись за наградой';
          finish('refresh');
        } else if (p.id === 'village') {
          if (n.flags.includes(q + '-got')) {
            if (
              (await story(
                root,
                f.resident,
                f.thanks,
                'Забрать награду',
                'Награда · ' + parts[f.seal][0] + ' ×2 и 40 эссенций',
              )) &&
              flag(n, q + '-done')
            ) {
              addStock(n, f.seal, 2);
              roster.addEssence(40);
              finish('refresh');
            }
          } else if (
            await story(
              root,
              f.resident,
              f.request,
              'На поиски · ' + f.cargo,
              'Награда · ' + parts[f.seal][0] + ' ×2 и 40 эссенций',
            )
          ) {
            flag(n, q);
            track('cargo');
            if (n.flags.includes(q + '-got')) return;
            n.notice = 'Цель отмечена на карте · ' + f.cargo;
            finish('refresh');
          }
        } else if (p.id === 'prisoner') {
          if (!wonNorth(n, zone + '_3')) {
            if (await story(root, f.victim, f.threat, 'К отряду', 'Помощь жителям')) {
              flag(n, q + '-rescue');
              track('captive');
              if (main) travel(main);
            }
          } else if (
            (await story(
              root,
              f.victim,
              f.rescue,
              'Забрать · 5 припасов и ' + parts[f.heart][0],
              'Спасение',
            )) &&
            flag(n, q + '-freed')
          ) {
            n.supplies += 5;
            addStock(n, f.heart);
            finish('refresh');
          }
        }
      }
    }
    function travel(p: Site) {
      if (ended || !p || collected(p)) return;
      stop();
      goal = p;
      route = travelRoute(n, p);
      if (!route.length) {
        note('Сначала пробей стену');
        stop();
      }
    }
    const primary = () => {
      if (paused) return;
      if (route.length) {
        stop();
        return;
      }
      if (main) travel(main);
      else if (canReturn) transition('castle');
    };
    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-sector]')) {
      const order = sites.find((p) => p.id === button.dataset.order);
      if (order)
        button.onclick = () => {
          if (!paused) travel(order);
        };
    }
    const regroup = get('[data-regroup]');
    if (regroup)
      regroup.onclick = () =>
        void modal(async () => {
          if (await splitPanel(root, n)) {
            n.notice = 'Отряды готовы. Продолжай штурм.';
            finish('refresh');
          }
        });
    frameTarget.onclick = primary;
    get('[data-journal]').onclick = () => void modal(journal);
    get('[data-overview]').onclick = () => void modal(openChart);
    root.querySelectorAll<HTMLButtonElement>('[data-world-map-action]').forEach(
      (b) =>
        (b.onclick = () => {
          if (!paused) finish(b.dataset.worldMapAction!);
        }),
    );
    get('[data-leave]').onclick = () => {
      if (!paused) {
        if (!canReturn || hub) finish('arden');
        else transition('castle');
      }
    };
    for (const b of root.querySelectorAll<HTMLButtonElement>('[data-hub]'))
      b.onclick = () => {
        const site = sites.find((s) => s.id === b.dataset.hub);
        if (site) void modal(() => interact(site));
        else note('Чтобы оживить миньона, найди Руну и Ивара.');
      };
    const hit = get('[data-ground]');
    hit.onpointerdown = (e) => {
      if (e.button !== 0 || touch || interrupted()) return;
      hit.setPointerCapture(e.pointerId);
      stop();
      touch = { id: e.pointerId, x: e.clientX, y: e.clientY };
    };
    hit.onpointermove = (e) => {
      if (touch?.id !== e.pointerId) return;
      const x = e.clientX - touch.x,
        z = e.clientY - touch.y;
      if (Math.hypot(x, z) > 9) touch.move = { x, z };
      else if (touch.move) touch.move = { x: 0, z: 0 };
    };
    hit.onpointercancel = () => (touch = undefined);
    hit.onpointerup = (e) => {
      if (touch?.id !== e.pointerId) return;
      const tap = !touch.move;
      touch = undefined;
      if (!tap || interrupted()) return;
      stop();
      const p = view.ground(e.clientX, e.clientY);
      p.x = Math.max(2, Math.min(width - 2, p.x));
      p.z = Math.max(2, Math.min(depth - 2, p.z));
      const match = nearest(p, 2.35, true);
      if (match) travel(match);
      else route = northernRoute(n, p);
    };
    hit.onwheel = (e) => {
      e.preventDefault();
      view.zoom(Math.sign(e.deltaY) * 0.08);
    };
    const interrupted = () =>
      Boolean(
        paused ||
          document.hidden ||
          document.querySelector('dialog[open],.writ-mixer:popover-open') ||
          document.querySelector('[data-feedback-panel]')?.getClientRects().length,
      );
    window.addEventListener(
      'keydown',
      (e) => {
        if (interrupted() || e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.code === 'Tab') {
          e.preventDefault();
          if (!e.repeat) void modal(openChart);
        }
        if (e.code === 'KeyE' && !e.repeat) useNearby();
        if (e.code === 'KeyJ' && !e.repeat) void modal(journal);
        if (/^(Key[WASD]|Arrow(Left|Right|Up|Down))$/.test(e.code)) {
          goal = undefined;
          route = [];
          keys.add(e.code);
          e.preventDefault();
        }
      },
      { signal: events.signal },
    );
    window.addEventListener('keyup', (e) => keys.delete(e.code), { signal: events.signal });
    window.addEventListener('pagehide', save, { signal: events.signal });
    window.addEventListener(
      'blur',
      () => {
        keys.clear();
        touch = undefined;
        save();
      },
      { signal: events.signal },
    );
    const held = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
    function move(dt: number) {
      const dx = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft');
      const dz = held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp');
      const speed = (front ? (route.length ? 24 : 14) : 9.7) * dt;
      const aim = touch?.move
        ? { x: pos.x + touch.move.x, z: pos.z + touch.move.z }
        : keys.size
          ? { x: pos.x + dx * 3, z: pos.z + dz * 3 }
          : route[0];
      let moved = false;
      if (aim) {
        const d = distance(pos, aim);
        const step = Math.min(1, speed / (d || 1));
        const x = pos.x + (aim.x - pos.x) * step,
          z = pos.z + (aim.z - pos.z) * step;
        if (x >= 2 && x <= width - 2 && z >= 2 && z <= depth - 2 && canCross(n, { x, z })) {
          if (d > 0.001) heading = Math.atan2(aim.x - pos.x, aim.z - pos.z);
          pos.x = x;
          pos.z = z;
          moved = d > 0.001;
        } else if (route.length) {
          note('Пройди через пролом в стене');
          stop();
        }
        if (!keys.size && d <= speed + 0.001) route.shift();
      }
      for (const u of units) {
        const s = u.site;
        if (s.kind !== 'battle') continue;
        if (stepPatrol(u, pos, s === goal, dt, time)) {
          finish(s.id);
          return false;
        }
      }
      if (goal && (goal.kind === 'engine' ? !route.length : distance(goal, pos) < 2.72)) {
        const target = goal;
        if (target.kind === 'engine') heading = Math.PI + (target.id === 'shoot2' ? -0.26 : 0.26);
        void modal(() => interact(target));
      }
      return moved;
    }
    let previous = '';
    function draw(ms: number) {
      if (ended) return;
      const dt = last ? Math.min(0.24, (ms - last) / 1000) : 0;
      last = ms;
      let moving = false;
      if (!interrupted()) {
        time += dt;
        for (let left = dt; left > 0 && !paused && !ended; left -= 0.035)
          moving = move(Math.min(left, 0.035)) || moving;
        dirty ||= moving;
        if (dirty && time - saveAt > 0.85) {
          dirty = false;
          save();
          saveAt = time;
        }
      }
      if (ended) return;
      if (paused && root.querySelector('dialog[open]:not(.n-letter,.krom-shot)')) {
        frame = requestAnimationFrame(draw);
        return;
      }
      view.draw(ms / 1000, heading, moving ? 1 : 0, route);
      for (const { site, tag, chasing } of units) {
        if (collected(site)) {
          tag.hidden = true;
          continue;
        }
        if (site.kind === 'discovery') tag.dataset.visited = String(n.flags.includes(site.id));
        const point = view.project(
          site,
          site.kind === 'discovery'
            ? 1.15
            : site.kind === 'engine'
              ? 4.5
              : site.kind === 'cache'
                ? 2.15
                : 3.72,
        );
        tag.hidden = point.x < 0 || point.x > innerWidth || point.y < 70 || point.y > innerHeight - 35;
        if (!tag.hidden) {
          tag.dataset.mode = chasing ? 'chase' : 'idle';
          tag.style.transform = `translate3d(clamp(5px,calc(${point.x}px - 50%),calc(100vw - 100% - 5px)),calc(${point.y}px - 100%),0)`;
        }
      }
      const chaser = units.find((u) => u.chasing);
      if (!paused) fieldAudio(moving, !!chaser);
      danger.hidden = !chaser || paused;
      if (chaser && danger.dataset.chasing !== chaser.site.id) {
        danger.dataset.chasing = chaser.site.id;
        danger.textContent = 'Погоня · ' + chaser.site.name;
      }
      const near = !paused && !moving && !route.length ? nearest(pos, 4.4) : undefined;
      prompt.hidden = !near;
      if (near && prompt.dataset.near !== near.id) {
        prompt.dataset.near = near.id;
        prompt.textContent = near.name;
        prompt.dataset.verb = near.material
          ? 'Забрать'
          : near.kind === 'discovery'
            ? 'Осмотреть'
            : near.kind === 'battle'
              ? 'В бой'
              : near.kind === 'engine'
                ? 'Навести'
                : near.kind === 'talk'
                  ? 'Говорить'
                  : 'Открыть';
      }
      root.dataset.x = pos.x.toFixed(2);
      root.dataset.z = pos.z.toFixed(2);
      hint.hidden = time >= hideAt;
      const target = goal ?? route[route.length - 1] ?? main;
      const title = hub ? 'Припасы ' + n.supplies + ' · Печати ' + seals(n) + '/4' : clockLabel();
      const status = [title, goal?.id, !!route.length, main?.id, currentKey].join('|');
      if (previous !== status) {
        previous = status;
        get('.location small').textContent = title;
        frameTarget.dataset.goal = main?.id ?? 'castle';
        get('footer small').textContent = route.length
          ? 'В пути · нажми, чтобы остановиться'
          : (main?.name ?? 'Дорога домой');
        get('footer strong').textContent = route.length
          ? (goal?.name ?? 'К отмеченному месту')
          : mission(n, main, currentKey === 'captive');
        get('footer i').innerHTML = icon(route.length ? 'stop' : 'player');
      }
      get('footer b').textContent = target ? Math.round(distance(pos, target)) + ' м' : '';
      get('footer i').style.transform =
        route.length || !target ? '' : 'rotate(' + Math.atan2(target.x - pos.x, pos.z - target.z) + 'rad)';
      frame = requestAnimationFrame(draw);
    }
    if (n.notice) {
      note(n.notice);
      delete n.notice;
    }
    draw(performance.now());
    if (
      hub &&
      !wonNorth(n, 'engineer') &&
      !wonNorth(n, 'mage') &&
      !wonNorth(n, 'dragon') &&
      flag(n, 'warden')
    ) {
      void modal(async () => {
        await story(
          root,
          'Ключи от Крома',
          'Ян, Вейр мёртв. Ключи от замка оставь у себя. Сегодня ночью с четырёх рубежей пришли гонцы. За людьми по пятам идут твари Арката. Пока я вывожу семьи за реку, восстанови четыре печати. Инженер Руна и маг Ивар знают, как собрать отряд. Найди их.',
          'Принять командование',
          'Письмо короля Радана',
        );
      });
    } else if (hub && wonNorth(n, 'dragon') && !n.flags.includes('ending')) {
      void modal(async () => {
        if (
          await story(
            root,
            'Письмо из Крома',
            'На этот раз я написал королю сам. «Радан, сегодня все четыре маяка горят. На перевалах больше нет дракона. Завтра снова повезу почту». Подпись заняла пол-листа. Каждый из моих миньонов хотел оставить под письмом след своей ладони.',
            'Остаться в Кроме',
            'Аркат повержен · Ян Вель',
          )
        ) {
          flag(n, 'ending');
          save();
        }
      });
    }
  });
}
