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
import {
  canCross,
  northSites,
  northernRoute,
  objective,
  siege,
  zoneName,
  type Site,
} from '../core/northSites';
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
function mission(n: North, s?: Site) {
  if (n.zone === 'crypt')
    return s?.id === 'vision' ? 'Иди на голос в усыпальнице' : 'Пробейся к тайному выходу';
  if (n.zone === 'pursuit') {
    if (s?.id === 'veir') return 'Настигни Вейра во дворе';
    if (s?.id === 'divide') return 'Вейр укрылся в Кроме. Раздели отряд';
    if (s?.kind === 'engine') return 'Пробей стену · ' + n.breaches.length + ' из 3';
    if (siege(n)) return 'Войди через пролом и разбей караул';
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
  if (!regionNumber(n.zone)) return 'Вылазка · Освободи мастерскую';
  const f = fronts[regionNumber(n.zone) - 1];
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
    const action = await playField(renderer, n);
    save();
    if (action === 'vision') {
      await playNorthCinema(renderer, 'vision', n.rear);
      flag(n, 'vision');
      save();
    } else if (action !== 'refresh') return action;
  }
}

function playField(renderer: WebGLRenderer, n: North) {
  return new Promise<string>((resolve) => {
    const sites = northSites(n),
      main = regionNumber(n.zone) && wonNorth(n, n.zone + '_5') ? undefined : objective(n, sites);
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
      : n.zone === 'crypt' || (n.zone === 'pursuit' && wonNorth(n, 'crypt'))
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
      <section class="location"><i>${icon('compass')}</i><div><small></small><h1>${zoneName(zone)}</h1></div></section>
      <nav>
        <button data-world-map-action="title" aria-label="Лагерь">${icon('camp')}<span>Лагерь</span></button>
        <button data-world-map-action="workshop" aria-label="Мастерская">${icon('workshop')}<span>Мастерская</span></button>
        <button data-leave aria-label="${!hub && canReturn ? 'В Кром' : 'В Арден'}">${icon('crown')}<span>${hub ? 'В Арден' : canReturn ? 'В Кром' : 'В Арден'}</span></button>
      </nav>
      <div class="trail-status"><span hidden></span></div>
      ${party ? `<button class="n-members" data-regroup title="Изменить состав отрядов"><small>${siege(n) ? 'Штурмовой отряд' : 'Вместе с Яном'} · Сменить</small>${party}</button>` : ''}
      ${hub ? `<div class="n-hub">${actions.map(([id, label, mark]) => `<button data-hub="${id}">${icon(mark)} ${label}</button>`).join('')}</div>` : ''}
      <button class="chart-open" data-overview>${icon('map')}${hub ? 'Мир' : 'Карта'}</button>
      <footer><button data-world-map-start><i>${icon('player')}</i><span><small></small><strong></strong></span><b></b></button>
      <span class="walk-guide">WASD или клик по земле · E рядом с целью · Tab открывает карту</span></footer>`;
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
          site.kind === 'battle' || site.kind === 'engine'
            ? 'battle'
            : site.kind === 'cache'
              ? 'available'
              : site.kind === 'portal'
                ? 'crown'
                : 'quest',
        ) + site.name;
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
      heading = 0.3,
      time = 0,
      last = 0,
      saveAt = 0,
      hideAt = 0;
    let route: Point[] = [],
      goal: Site | undefined;
    function stop() {
      goal = undefined;
      route = [];
      keys.clear();
    }
    function finish(id: string) {
      if (ended) return;
      ended = true;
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
        const id = await fieldChart(root, n, sites);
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
          n.notice = 'Веди штурмовой отряд к катапультам. Ян ушёл к тайному входу.';
          finish('refresh');
        }
      } else if (p.kind === 'engine') {
        const i = Number(p.id.slice(-1));
        if (n.breaches.includes(i)) return;
        get('.world-labels').style.visibility = 'hidden';
        await view.fire(i, () => {
          n.breaches.push(i);
          save();
        });
        n.notice =
          n.breaches.length === 3
            ? 'Стены пробиты. Веди отряд через проломы.'
            : 'Пролом готов · ' + n.breaches.length + ' из 3';
        finish('refresh');
      } else if (p.id === 'council') await openChart();
      else if (p.id === 'smith') {
        await northSmith(n);
        save();
      } else if (p.id === 'economy') {
        const answer = await economy(root, n);
        if (answer === 'engineer' || answer === 'mage') transition(answer);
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
        n.notice = 'В запасах · ' + parts[p.material][0] + ' ×2';
        finish('refresh');
      } else if (front) {
        const f = fronts[front - 1],
          q = zone + '-help';
        if (p.id === 'parcel') {
          flag(n, q + '-got');
          n.notice = f.cargo + ' · Вернись к жителю';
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
            save();
            if (n.flags.includes(q + '-got')) return;
            n.notice = 'Цель отмечена на карте · ' + f.cargo;
            finish('refresh');
          }
        } else if (p.id === 'prisoner') {
          if (!wonNorth(n, zone + '_3')) {
            if (await story(root, f.victim, f.threat, 'К отряду', 'Помощь жителям'))
              travel(sites.find((v) => v.id === zone + '_3')!);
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
      if (ended || !p) return;
      stop();
      goal = p;
      route = northernRoute(n, { x: p.x, z: p.z });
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
      if (front && wonNorth(n, zone + '_5')) return transition('castle');
      if (main) travel(main);
      else if (canReturn) transition('castle');
    };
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
    get('[data-ground]').onclick = (e) => {
      if (paused) return;
      stop();
      const p = view.ground(e.clientX, e.clientY);
      p.x = Math.max(2, Math.min(width - 2, p.x));
      p.z = Math.max(2, Math.min(depth - 2, p.z));
      const match = sites.find((s) => distance(p, s) < 2.35);
      if (match) travel(match);
      else route = northernRoute(n, p);
    };
    get('[data-ground]').onwheel = (e) => view.zoom(Math.sign(e.deltaY) * 0.08);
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
        if (e.code === 'KeyE' && !e.repeat) {
          const nearest = sites.find((p) => distance(p, pos) < 4.4);
          if (nearest) void modal(() => interact(nearest));
        }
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
        save();
      },
      { signal: events.signal },
    );
    const held = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
    function move(dt: number) {
      const dx = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft');
      const dz = held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp');
      const speed = (front ? (route.length ? 24 : 14) : 9.7) * dt;
      const aim = keys.size ? { x: pos.x + dx * 3, z: pos.z + dz * 3 } : route[0];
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
        const d = distance(pos, s);
        if (u.retreat !== undefined) {
          if (s === goal || d > 10 || d < u.retreat - 0.18) u.retreat = undefined;
          else {
            u.retreat = Math.max(u.retreat, d);
            continue;
          }
        }
        if (d <= 3.35) {
          finish(s.id);
          return false;
        }
        if (!front && !s.id.startsWith('chase')) continue;
        const leash = distance(pos, u.home);
        if (!u.chasing && d < 10 && leash < 19) u.chasing = true;
        if (d > 16 || leash > 28) u.chasing = false;
        const to = u.chasing ? pos : u.home;
        const step = Math.min(1, (dt * 7.5) / (distance(s, to) || 1));
        s.x += (to.x - s.x) * step;
        s.z += (to.z - s.z) * step;
      }
      if (goal && (distance(goal, pos) < 2.72 || !route.length)) {
        const target = goal;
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
        if (time - saveAt > 0.85) {
          save();
          saveAt = time;
        }
      }
      if (ended) return;
      view.draw(ms / 1000, heading, moving ? 1 : 0, route[0]);
      for (const { site, tag, chasing } of units) {
        const point = view.project(site, site.kind === 'engine' ? 4.5 : site.kind === 'cache' ? 2.15 : 3.72);
        tag.hidden = point.x < 0 || point.x > innerWidth || point.y < 70 || point.y > innerHeight - 35;
        if (!tag.hidden) {
          tag.dataset.mode = chasing ? 'chase' : 'idle';
          tag.style.transform = 'translate3d(' + point.x + 'px,' + point.y + 'px,0) translate(-50%,-100%)';
        }
      }
      root.dataset.x = pos.x.toFixed(2);
      root.dataset.z = pos.z.toFixed(2);
      hint.hidden = time >= hideAt;
      const target = goal ?? route[route.length - 1] ?? main;
      const title = hub ? 'Припасы ' + n.supplies + ' · Печати ' + seals(n) + '/4' : clockLabel();
      const status = [title, goal?.id, route.length, main?.id].join('|');
      if (previous !== status) {
        previous = status;
        get('.location small').textContent = title;
        frameTarget.dataset.goal = main?.id ?? 'castle';
        get('footer small').textContent = route.length
          ? 'В пути · нажми, чтобы остановиться'
          : (main?.name ?? 'Дорога домой');
        get('footer strong').textContent = route.length
          ? (goal?.name ?? 'К отмеченному месту')
          : mission(n, main);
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
