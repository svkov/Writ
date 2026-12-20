import type { WebGLRenderer } from 'three';
import { worldMap } from '../core/worldMap';
import { conquered, wonNorth } from '../core/north';
import {
  places,
  patrol,
  approach,
  canPursue,
  tickPatrol,
  routeTo,
  distance,
  regions,
  region,
  type Point,
  type Patrol,
} from '../core/kingdom';
import { nearby, resumeJourney } from '../core/journey';
import { discover, landmarks } from '../core/landmarks';
import { gatherLoot, stashes } from '../core/roadsideLoot';
import { getEquipmentItem } from '../core/equipment';
import { itemIcon } from '../ui/itemArt';
import { roster } from '../core/roster';
import { oilReward } from '../core/commerce';
import { clockLabel } from './daylight';
import { playPendingSummary, speak, silence } from './voice';
import { chronicle, commissions, fieldLines, type StoryPage } from '../content/kingdomStory';
import { sound } from './sound';
import { createKingdomView } from './kingdomView';
import { chartRelief } from './kingdomChart';
import { guide, icon } from './expeditionGuide';
import './atlas.css';

const npc = (id: string) => id.startsWith('npc_') || id === 'king' || id === 'broker';
const won = (id: string) => worldMap.getState(id) === 'completed';
const directions = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

export function createAtlas(renderer: WebGLRenderer) {
  let world: ReturnType<typeof createKingdomView> | undefined;
  return () =>
    new Promise<string>((resolve) => {
      const view = (world ??= createKingdomView(renderer));
      const journey = resumeJourney(worldMap.getJourney(), won);
      const info = guide(journey);
      const pos = journey.position;
      const save = () => worldMap.saveJourney(journey);
      const root = document.createElement('main');
      root.className = 'atlas';
      root.dataset.worldMapScreen = 'true';
      root.innerHTML = `
    <div class="terrain-hit" data-ground></div><div class="world-labels"></div>
    <div class="location"><i>${icon('compass')}</i><div><small></small><h1></h1></div></div>
    <nav><button data-world-map-action="title" aria-label="Лагерь">${icon('camp')}<span>Лагерь</span></button>
    <button data-world-map-action="workshop" aria-label="Мастерская">${icon('workshop')}<span>Мастерская</span></button>
    <button data-journal aria-label="Дневник" title="Дневник · J">${icon('book')}<span>Дневник</span></button></nav>
    <button class="chart-open" data-overview aria-label="Карта Ардена" title="Карта Ардена · Tab">${icon('map')} Карта</button>
    <div class="trail-status" role="status"><span data-pursuit hidden>Погоня · Беги дальше, чтобы оторваться</span><span data-message hidden></span><span data-loot hidden></span></div>
    <footer><button data-world-map-start><i>${icon('player')}</i><span><small></small><strong></strong></span><b></b></button>
    <span class="walk-guide">Нажми на землю или иди с помощью WASD · Колесо меняет масштаб</span></footer>
    <dialog aria-labelledby="travel-heading"></dialog>`;
      document.body.appendChild(root);
      const get = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
      const dialog = get<HTMLDialogElement>('dialog');
      const go = get<HTMLButtonElement>('[data-world-map-start]');
      const alarm = get('[data-pursuit]');
      const notice = get('[data-message]');
      const loot = get('[data-loot]');
      const labels = new Map<string, HTMLButtonElement>();
      const bands = new Map<string, Patrol>();
      const keys = new Set<string>();
      const events = new AbortController();
      const { signal } = events;
      let messageUntil = 0,
        lootUntil = 0,
        frame = 0,
        last = 0,
        elapsed = 0,
        lastSave = 0,
        heading = 0.46,
        stride = 0,
        step = 0;
      let goal: string | undefined, focus: string | undefined;
      let path: Point[] = [],
        finished = false,
        transitioning = false;
      let confirm: (() => void) | undefined;
      let touch: { id: number; x: number; y: number; move?: Point } | undefined;
      function stop() {
        path = [];
        goal = undefined;
        keys.clear();
        touch = undefined;
        root.classList.remove('walking');
      }
      function message(line: string) {
        notice.textContent = line;
        messageUntil = elapsed + 3.1;
        notice.hidden = false;
      }
      function finish(id: string) {
        if (finished || transitioning) return;
        silence();
        const battle = !!worldMap.getNodeById(id);
        if (battle) journey.contact = id;
        save();
        transitioning = true;
        events.abort();
        cancelAnimationFrame(frame);
        const leave = () => {
          if (dialog.open) dialog.close();
          root.remove();
          finished = true;
          resolve(id);
        };
        if (battle && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
          sound.cue('blade', 0.38);
          root.classList.add('crossing');
          renderer.domElement.animate(
            [{ transform: 'scale(1)' }, { transform: 'scale(1.09)', opacity: 0.45 }],
            { duration: 225, easing: 'ease-in' },
          );
          window.setTimeout(leave, 220);
        } else leave();
      }
      function populate() {
        for (const id of info.markers()) {
          if (won(id) || labels.has(id)) continue;
          if (!npc(id)) bands.set(id, patrol(id, !info.locked(id), pos, id === journey.contact));
          const b = document.createElement('button');
          b.dataset.visit = id;
          b.className = 'world-tag';
          b.onclick = () => travel(id);
          get('.world-labels').append(b);
          labels.set(id, b);
        }
        for (const [id, b] of labels) {
          if (b.dataset.kind !== info.kind(id)) {
            b.dataset.kind = info.kind(id);
            b.innerHTML = `${icon(info.kind(id))}<span>${info.name(id)}</span>`;
          }
          const reason = info.locked(id);
          b.dataset.locked = String(!!reason);
          b.title = reason || info.activity(id);
          b.dataset.goal = String(id === info.destination());
          const band = bands.get(id);
          if (band) band.active = !reason;
        }
      }
      function modal(mode: string, html: string) {
        stop();
        dialog.className = mode;
        dialog.innerHTML = html;
        dialog.querySelector('h2')!.id = 'travel-heading';
        if (!dialog.open) dialog.showModal();
        dialog.scrollTop = 0;
        root.classList.add('reading');
      }
      function close() {
        silence();
        confirm = undefined;
        focus = undefined;
        dialog.close();
        root.classList.remove('reading');
        last = performance.now();
      }
      function page(data: StoryPage, action: () => void, portrait: string, extra = '', optional = false) {
        focus = portrait;
        confirm = action;
        void speak(data.speaker, data.body);
        modal(
          'letter',
          `<small>${icon('feather')}${data.speaker}</small><h2>${data.title}</h2><p>${data.body}</p>${extra}
      <div class="answers">${optional ? '<button data-dismiss>Позже</button>' : ''}<button class="gold" data-page-action>${data.action} ${icon('start')}</button></div>`,
        );
      }
      function tell(id: string) {
        page(
          id === 's8' ? { ...chronicle[id], speaker: 'Письмо Марты Вель' } : chronicle[id],
          () => {
            if (!journey.scenes.includes(id)) journey.scenes.push(id);
            journey.track = undefined;
            journey.contact = undefined;
            populate();
            save();
          },
          id === 'king' ? 'king' : 'player',
          won(id) ? `<small class="honour">${icon('crown')}${info.merit(id)}</small>` : '',
        );
      }
      function talk(id: string) {
        if (journey.track === id) {
          journey.track = undefined;
          populate();
          save();
        }
        if (id === 'broker') {
          page(fieldLines.broker, () => finish('broker'), id, '', true);
          return;
        }
        const quest = id.slice(4);
        const job = commissions[quest];
        if (id === 'king') {
          if (!info.met()) tell(id);
          else
            page(
              {
                ...chronicle.king,
                body: wonNorth(worldMap.north, 'dragon')
                  ? fieldLines.peace
                  : conquered(worldMap.north)
                    ? fieldLines.castle
                    : won('s16')
                      ? fieldLines.pursuit
                      : info.mission(info.story() ?? 'boss1'),
                action: 'В путь',
              },
              () => {},
              id,
            );
          return;
        }
        if (quest === 'side1' && won(quest)) {
          const delivered = roster.deliverOil(info.oilDue());
          if (delivered) {
            populate();
            save();
          }
          page(
            delivered ? { ...fieldLines.oilShop, title: job.task, body: job.done } : fieldLines.oilShop,
            () => finish('tikhon'),
            id,
            delivered
              ? `<small class="honour" data-oil-reward>${icon('trade')}+${oilReward} эсс. · Лавка открыта · Скидка 10%</small>`
              : '',
            true,
          );
          return;
        }
        const reason = info.locked(id);
        if (won(quest) || reason) {
          page(
            { title: job.task, speaker: job.person, body: won(quest) ? job.done : reason, action: 'В путь' },
            () => {},
            id,
          );
          return;
        }
        const accepted = journey.quests.includes(quest);
        const rescue = quest === 'trial_lyra';
        page(
          {
            speaker: job.person,
            title: job.task,
            body: accepted ? info.mission(quest) : job.offer,
            action: rescue ? 'Помочь Лире' : accepted ? 'Показать путь' : 'Взяться за дело',
          },
          () => {
            if (!accepted) journey.quests.push(quest);
            journey.track = quest;
            populate();
            save();
            if (rescue) finish(quest);
            else if (accepted) travel(quest);
            else message('Поручение принято · ' + job.task);
          },
          id,
          info.reward(quest),
          true,
        );
      }
      function book(map: boolean, site?: string) {
        const x = `<button data-dismiss class="dismiss" aria-label="Закрыть">${icon('close')}</button>`;
        modal(map ? 'survey-book' : 'logbook', (map ? info.overview() : info.journal()) + x);
        if (map) {
          get('.chart').prepend(chartRelief());
          select(site ?? info.destination() ?? (info.canSail ? 's16' : 'farm1'));
        } else if (get('[data-journal]').classList.contains('unread')) {
          get('[data-journal]').classList.remove('unread');
          get('.diary').classList.add('recent');
        }
      }
      function select(id: string) {
        for (const pin of dialog.querySelectorAll<HTMLElement>('[data-place]'))
          pin.setAttribute('aria-pressed', String(pin.dataset.place === id));
        get('.site-detail').innerHTML = info.detail(id);
      }
      dialog.oncancel = (event) => {
        event.preventDefault();
        if (!focus || dialog.querySelector('[data-dismiss]')) close();
        else get('[data-page-action]').click();
      };
      dialog.onclick = (e) => {
        const button = (e.target as Element).closest('button');
        if (!button) {
          const chart = (e.target as Element).closest('.chart');
          if (chart) {
            const r = chart.getBoundingClientRect();
            const p = {
              x: (200 * (e.clientX - r.left)) / r.width,
              z: (160 * (e.clientY - r.top)) / r.height,
            };
            close();
            stop();
            path = routeTo(pos, p);
          }
          return;
        }
        const d = button.dataset;
        if (d.pageAction !== undefined) {
          const action = confirm;
          close();
          action?.();
        } else if (d.north !== undefined && info.canSail) finish('north');
        else if (d.dismiss !== undefined) close();
        else if (d.place) select(d.place);
        else if (d.showSite) book(true, d.showSite);
        else if (d.revisit) {
          const site = landmarks.find(({ id }) => id === d.revisit);
          if (!site) return;
          close();
          stop();
          path = routeTo(pos, site.viewpoint);
        } else if (d.track) {
          if (info.locked(d.track) && !npc(d.track)) {
            close();
            message(info.locked(d.track));
            return;
          }
          close();
          journey.track = d.track;
          populate();
          save();
          travel(d.track);
        }
      };
      function travel(id: string) {
        if (!places[id] || !info.markers().includes(id)) return;
        if (!npc(id) && info.locked(id)) {
          message(info.locked(id));
          return;
        }
        if (npc(id) && distance(pos, places[id]) < 3.6) {
          stop();
          talk(id);
          return;
        }
        stop();
        goal = id;
        path = routeTo(pos, bands.get(id)?.at ?? places[id]);
        root.classList.add('walking');
      }
      go.onclick = () => {
        if (path.length) {
          stop();
          return;
        }
        const id = info.destination();
        if (id) travel(id);
        else if (info.canSail) finish('north');
        else book(true);
      };
      get('[data-overview]').onclick = () => book(true);
      get('[data-journal]').onclick = () => book(false);
      root
        .querySelectorAll<HTMLButtonElement>('[data-world-map-action]')
        .forEach((b) => (b.onclick = () => finish(b.dataset.worldMapAction!)));
      function interact() {
        const id = nearby(pos, info.npcs);
        if (id) talk(id);
      }
      const hit = get('[data-ground]');
      function interrupted() {
        return !!(
          dialog.open ||
          document.hidden ||
          document.querySelector('[data-feedback-panel]')?.getClientRects().length ||
          document.querySelector('.writ-mixer:not([hidden])')?.getClientRects().length
        );
      }
      function walkTo(x: number, y: number) {
        const point = view.ground(x, y);
        const stash = stashes.find((s) => !journey.looted.includes(s.id) && view.hitStash(s, x, y));
        if (stash) {
          stop();
          path = routeTo(pos, stash);
          return;
        }
        const id = [...labels.keys()].find(
          (id) => distance(point, bands.get(id)?.at ?? places[id]) < (npc(id) ? 1.9 : 2.4),
        );
        if (id) {
          travel(id);
          return;
        }
        stop();
        path = routeTo(pos, point);
        root.classList.add('walking');
      }
      hit.onpointerdown = (e) => {
        if (e.button !== 0 || interrupted()) return;
        hit.setPointerCapture(e.pointerId);
        stop();
        touch = { id: e.pointerId, x: e.clientX, y: e.clientY };
      };
      hit.onpointermove = (e) => {
        if (touch?.id !== e.pointerId) return;
        const x = e.clientX - touch.x,
          z = e.clientY - touch.y;
        if (Math.hypot(x, z) > 9) touch.move = { x, z };
      };
      hit.onpointerup = (e) => {
        if (touch?.id !== e.pointerId) return;
        const tap = !touch.move;
        touch = undefined;
        if (tap) walkTo(e.clientX, e.clientY);
      };
      hit.onpointercancel = () => {
        touch = undefined;
      };
      hit.onwheel = (e) => {
        e.preventDefault();
        view.zoom(Math.sign(e.deltaY) * 0.1);
      };
      window.addEventListener(
        'keydown',
        (e) => {
          if (e.ctrlKey || e.altKey || e.metaKey || interrupted() || transitioning) return;
          if (directions.includes(e.code)) {
            e.preventDefault();
            path = [];
            goal = undefined;
            keys.add(e.code);
          } else if (!e.repeat) {
            if (e.code === 'KeyE') interact();
            if (e.code === 'KeyJ') book(false);
            if (e.code === 'Tab' && e.target === document.body) {
              e.preventDefault();
              book(true);
            }
            if (e.code === 'Space' && e.target === document.body) {
              e.preventDefault();
              stop();
            }
          }
        },
        { signal },
      );
      window.addEventListener('keyup', (e) => keys.delete(e.code), { signal });
      window.addEventListener(
        'blur',
        () => {
          keys.clear();
          touch = undefined;
          save();
        },
        { signal },
      );
      window.addEventListener('pagehide', save, { signal });
      document.addEventListener(
        'visibilitychange',
        () => {
          if (document.hidden) {
            stop();
            save();
          }
        },
        { signal },
      );
      const held = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
      function advance(dt: number) {
        const speed = 8.1;
        const start = { ...pos };
        const vector = touch?.move ?? {
          x: held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft'),
          z: held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp'),
        };
        if (vector.x || vector.z) {
          approach(pos, { x: pos.x + vector.x * 2, z: pos.z + vector.z * 2 }, speed * dt);
        } else if (path.length) {
          approach(pos, path[0], speed * dt);
          if (distance(pos, path[0]) < 0.025) path.shift();
        }
        const moved = distance(pos, start);
        stride += ((moved > 0.001 ? 1 : 0) - stride) * Math.min(1, dt * 16);
        if (moved > 0.001) {
          heading = Math.atan2(pos.x - start.x, pos.z - start.z);
          step += moved;
          if (step > 2.1) {
            sound.cue('step', 0.17);
            step = 0;
          }
          if (elapsed - lastSave > 0.8) {
            save();
            lastSave = elapsed;
          }
        }
        let chased = false;
        for (const b of bands.values()) {
          if (tickPatrol(b, pos, dt, canPursue(b, pos, dt, goal === b.id))) {
            finish(b.id);
            return;
          }
          if (b.mode === 'chase') chased = true;
        }
        if (chased && alarm.hidden) {
          sound.cue('clang', 0.34);
          sound.scene('battle');
        }
        if (!chased && !alarm.hidden) {
          sound.scene('camp');
          message('Погоня закончилась');
        }
        alarm.hidden = !chased;
        const found = gatherLoot(pos, journey.looted, roster);
        if (found) {
          save();
          const item = getEquipmentItem(found.item);
          loot.dataset.loot = found.stash.id;
          loot.innerHTML = `${item ? itemIcon(item.id).outerHTML : icon('purse')}
            <span><small>${found.stash.name}</small>${item ? item.name : '+' + found.essence + ' эсс.'}</span>`;
          lootUntil = elapsed + 3.4;
          sound.cue(item ? 'equip' : 'learn', 0.44);
        }
        const site = discover(pos, journey.discoveries);
        if (site) {
          journey.discoveries.unshift(site.id);
          save();
          get('[data-journal]').classList.add('unread');
          if (!chased) message(site.name + ' · Новая запись в дневнике');
        }
        if (goal && npc(goal) && distance(pos, places[goal]) < 2.55) {
          const id = goal;
          stop();
          talk(id);
        } else if (!path.length && goal) {
          const band = bands.get(goal);
          if (band?.active) path = routeTo(pos, band.at);
          else goal = undefined;
        }
      }
      let clock = '';
      let previous = '',
        previousNearby = '';
      function update() {
        document.body.classList.toggle('workshop-news', roster.hasWorkshopNews());
        const district = region(pos);
        root.dataset.x = pos.x.toFixed(2);
        root.dataset.z = pos.z.toFixed(2);
        if (root.dataset.worldMapChapter !== String(district)) {
          root.dataset.worldMapChapter = String(district);
          get('h1').textContent = regions[district - 1];
        }
        const time = clockLabel();
        if (clock !== time) {
          clock = time;
          get('.location small').textContent = clock + '  ·  Слава ' + info.fame;
        }
        const closeNpc = nearby(pos, info.npcs) ?? '';
        if (closeNpc !== previousNearby) {
          labels.get(previousNearby)?.classList.remove('proximity');
          labels.get(closeNpc)?.classList.add('proximity');
          previousNearby = closeNpc;
        }
        for (const [id, label] of labels) {
          if (id === closeNpc) {
            label.hidden = !!focus;
            label.style.transform = '';
            continue;
          }
          const band = bands.get(id);
          const point = view.project(band?.at ?? places[id], band ? 3.5 : 3.24);
          label.hidden =
            !!focus || point.x < 0 || point.x > innerWidth || point.y < 24 || point.y > innerHeight - 12;
          if (label.hidden) continue;
          label.style.transform = `translate3d(${point.x.toFixed(1)}px,${point.y.toFixed(1)}px,0) translate(-50%,-100%)`;
          const mode = band?.mode ?? 'npc';
          if (label.dataset.mode !== mode) label.dataset.mode = mode;
        }
        const id = goal ?? info.destination();
        const walking = !!path.length;
        const status = [id, walking].join();
        if (previous !== status) {
          previous = status;
          root.classList.toggle('walking', walking);
          go.dataset.goal = id ?? (info.canSail ? 'north' : '');
          go.title = walking ? 'Остановиться' : id ? 'Идти к цели' : 'Отплыть от Чёрного маяка';
          get('footer small').textContent = walking
            ? 'В пути · нажми, чтобы остановиться'
            : id
              ? info.name(id)
              : 'Корабль у Чёрного маяка';
          get('footer strong').textContent =
            walking && !goal ? 'К отмеченному месту' : id ? info.mission(id) : info.sailing;
          get('footer i').innerHTML = icon(walking ? 'stop' : id ? 'player' : 'ship');
        }
        const aim = goal
          ? (bands.get(goal)?.at ?? places[goal])
          : (path[path.length - 1] ?? (id && places[id]));
        if (aim) {
          get('footer b').textContent = Math.round(distance(pos, aim)) + ' м';
          get('footer i').style.transform = walking
            ? ''
            : `rotate(${Math.atan2(aim.x - pos.x, pos.z - aim.z)}rad)`;
        } else {
          get('footer i').style.transform = '';
          get('footer b').textContent = '';
        }
        notice.hidden = messageUntil < elapsed || !alarm.hidden;
        loot.hidden = lootUntil <= elapsed;
      }
      function draw(ms: number) {
        const step = last ? Math.min(0.22, (ms - last) / 1000) : 0;
        last = ms;
        if (!interrupted() && step > 0) {
          elapsed += step;
          for (let left = step; left > 0 && !transitioning && !dialog.open; left -= 0.035)
            advance(Math.min(0.035, left));
        }
        if (transitioning) return;
        view.draw(
          pos,
          heading,
          stride,
          [...bands.values()],
          info.npcs,
          path,
          focus,
          step,
          ms * 0.001,
          journey.looted,
        );
        update();
        frame = requestAnimationFrame(draw);
      }
      populate();
      const id = journey.contact;
      if (!journey.scenes.includes('intro')) tell('intro');
      else if (id && won(id) && chronicle[id] && !journey.scenes.includes(id)) tell(id);
      else if (id === 'side1' && info.oilDue()) {
        journey.track = 'npc_side1';
        journey.contact = undefined;
        populate();
        page(
          fieldLines.oilFound,
          () => travel('npc_side1'),
          'player',
          `<small class="honour">${icon('quest')}${info.merit(id)}</small>`,
          true,
        );
      } else if (id && won(id) && commissions[id]) {
        const job = commissions[id];
        page(
          { title: job.task, speaker: 'Весточка · ' + job.person, body: job.done, action: 'Дальше' },
          () => {
            journey.contact = undefined;
            save();
          },
          'player',
          info.reward(id) + `<small class="honour">${icon('quest')}${info.merit(id)}</small>`,
        );
      } else {
        journey.contact = undefined;
        if (id && !won(id) && id !== 'farm1') message('Можно отойти от противника');
        else if (id && won(id)) message(info.achievement(id) + ' · ' + info.merit(id));
      }
      if (!dialog.open) playPendingSummary();
      save();
      draw(performance.now());
    });
}
