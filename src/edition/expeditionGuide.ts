import { currentFame, discountNote } from './reputation';
import { oilReward } from '../core/commerce';
import { text } from '../content/texts';
import { chronicle, commissions, missions } from '../content/kingdomStory';
import { places, roads, obstacles, region, regions, type Point } from '../core/kingdom';
import { landmarks } from '../core/landmarks';
import { stashes } from '../core/roadsideLoot';
import { conquered } from '../core/north';
import { barrier, campaignGoal, glory, jobs, led, type Journey } from '../core/journey';
import { worldMap } from '../core/worldMap';
import { roster } from '../core/roster';
import { getHeroTrial } from '../core/heroTrials';
import { getEquipmentItem } from '../core/equipment';
import { itemIcon } from '../ui/itemArt';
const stormAdvice: Record<string, string> = {
  s13: text('worldmap.storm.s13'),
  s14: text('worldmap.storm.s14'),
  s15: text('worldmap.storm.s15'),
  s12: 'Срази Оракула до того, как у королевы останется 65% здоровья. Тогда при смене фазы лёд скуёт её саму.',
  s16: 'Ветролов питает маяк. Убей его или прерви «Око бури», иначе молния ударит по всем даже за пределами круга.',
};

const paths = {
  ship: 'M12 2v14m-1-12L4 14h7m3-8 6 8h-6M2 16h20l-4 5H6z',
  purse: 'M10 7 6 2l6 1 6-1-4 5zM8 7h8M9 8C1 15 1 22 12 22S23 15 15 8M12 11l-2 4 2 4 2-4z',
  trade: 'M3 9h18l-3-6H6L3 9zm1 0v11h16V9M9 20v-6h6v6M7 9l2-6m8 6-2-6M3 9q2 5 6 0 3 5 6 0 4 5 6 0',
  crown: 'M3 17 2 6l6 5 4-8 4 8 6-5-1 11H3Zm1 3h16',
  map: 'M3 19V5l6-2 6 2 6-2v14l-6 2-6-2zM9 3v14m6-12v14M5 8l2 3m-2 0 2-3',
  book: 'M12 6C8 3 6 4 2 4v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-4 0-6-1-10 2v14M5 8l4 1m-4 3 4 1m6-4 4-1m-4 5 4-1',
  quest: 'M5 22V3c6-4 9 5 15 0v11c-6 5-9-5-15 0',
  talk: 'M3 4h18v13H11l-6 4v-4H3zM7 10h.3m4.5 0h.3m4.5 0h.3',
  feather: 'M2 22 17 7M7 17l-2-4c1-5 7-11 17-11 0 6-3 10-6 12l-4 .2 1.5 1.5L9 19z',
  player: 'M12 2 20 21l-8-4-8 4Z',
  stop: 'M5 5h14v14H5Z',
  close: 'M5 5 19 19M19 5 5 19',
  camp: 'M4 23l16-4M20 23 4 19M12 17C3 17 4 10 8 7c0 3 2 3 2 3-1-3 3-5 2-9 5 3 4 8 4 8l2-2c3 7 0 10-6 10Zm0 0c-3-1-2-4 0-5 2 2 3 4 0 5Z',
  workshop: 'm3 17 10-10 3 3L6 20l-4 1zm8-14 3-2 8 8-2 3zm2 11 7 7 2-2-7-7M8 9 2 3l1-2 5 3 2 3',
  battle: 'M19 3h3v3L7 21l-3-3zM3 14l7 7M3 3h3l4 4-3 3-4-4zm14 11 5 5-3 3-5-5m0 4 7-7',
  locked: 'M6 10V7a6 6 0 0 1 12 0v3M4 10h16v12H4zm8 4v4',
  completed: 'M2 12l7 7L22 4',
  failed: 'M5 5l14 14m0-14L5 19',
  available: 'M12 1 21 12 12 23 3 12zm0 7 3 4-3 4-3-4z',
  compass: 'M12 0v5m0 14v5M0 12h5m14 0h5M4 12a8 8 0 1 1 16 0 8 8 0 1 1-16 0m4 4 2-6 6-2-2 6z',
  start: 'M2 12h20m-7-7 7 7-7 7',
};
export function icon(id: keyof typeof paths) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="${paths[id]}"/></svg>`;
}

const won = (id: string) => worldMap.getState(id) === 'completed';
const at = (p: Point) => `left:${p.x / 2}%;top:clamp(14px, ${p.z / 1.6}%, calc(100% - 14px))`;
const jobsFor = (id: string) => id.replace(/^npc_/, '');
const terrain = `<svg class="parchment" viewBox="0 0 200 160" aria-hidden="true">
  <g opacity=".46" fill="#0b2934">${obstacles
    .map(
      (p) =>
        `<path transform="translate(${p.x} ${p.z})" d="${region(p) === 1 ? 'M-1 1 0-2 1 1H.3V2H-.3V1Z' : 'M-2 1 0-1.6 1 0 2-1 3 1Z'}"/>`,
    )
    .join('')}</g>
  <g fill="none" stroke="#ffe0a6" stroke-dasharray=".9 .9" stroke-width=".48" opacity=".66">${roads.map((path) => `<polyline points="${path.map((p) => p.x + ',' + p.z).join(' ')}"/>`).join('')}</g>
  <g text-anchor="middle" fill="#fff1ce" stroke="#112230" stroke-width="1.1" paint-order="stroke" font-size="5" font-family="Georgia,serif">
  <text x="54" y="12">${regions[3]}</text><text x="150" y="9">${regions[2]}</text>
  <text x="46" y="93">${regions[0]}</text><text x="146" y="155">${regions[1]}</text></g>
</svg>`;

export function guide(journey: Journey) {
  const nodes = worldMap.getNodes();
  const fame = currentFame();
  const met = () => journey.scenes.includes('king');
  const story = () => campaignGoal(won, met());
  const locked = (id: string) => barrier(jobsFor(id), won, met(), !!roster.getState('paladin')?.unlocked);
  const npcs = ['broker', ...jobs.map((id) => 'npc_' + id)];
  const oilDue = () => won('side1') && !roster.hasDeliveredOil();
  const shop = (id: string) => id === 'npc_side1' && roster.hasDeliveredOil();
  const finished = (id: string) => (id === 'side1' ? roster.hasDeliveredOil() : won(id));
  if (won('boss1')) npcs.push('king');
  const active = (id: string) => journey.quests.includes(id);
  const objective = (id: string) =>
    jobs.includes(id) && (!active(id) || id === 'trial_lyra') ? 'npc_' + id : id;
  const name = (id: string) =>
    id === 'broker'
      ? 'Механик Левон'
      : id === 'king'
        ? 'Тайный лагерь Радана'
        : id.startsWith('npc_')
          ? commissions[jobsFor(id)].person
          : (worldMap.getNodeById(id)?.name ?? 'Арден');
  const canSail = won('s16');
  const sailing = conquered(worldMap.north) ? 'Вернуться в Кром' : 'В погоню';
  const main = () => journey.track ?? (canSail ? undefined : oilDue() ? 'npc_side1' : story());
  const destination = () => {
    const id = main();
    return id ? objective(id) : undefined;
  };
  const activity = (id: string) =>
    id === 'broker'
      ? 'Наём миньонов'
      : shop(id)
        ? 'Торговля · скидка 10%'
        : id === 'npc_side1' && oilDue()
          ? 'Верни маслёнку Тихону'
          : id === 'farm1'
            ? 'Учебный поединок'
            : id === 'king'
              ? 'Тайная станция'
              : (commissions[jobsFor(id)]?.task ?? (led.has(id) ? 'Отряд регента' : 'Дикие миньоны'));
  const kind = (id: string) =>
    id === 'broker' || shop(id)
      ? 'trade'
      : id === 'king'
        ? 'crown'
        : id.startsWith('npc_')
          ? 'quest'
          : worldMap.getNodeById(id)?.type === 'boss'
            ? 'crown'
            : 'battle';
  const completed = (id: string) => (id === 'king' ? met() : id !== 'npc_side1' && won(jobsFor(id)));
  const statuses = (id: string) => (completed(id) ? 'completed' : locked(id) ? 'locked' : 'available');
  const markers = () =>
    nodes
      .filter(
        (n) =>
          (won(n.id) || !locked(n.id)) && (!jobs.includes(n.id) || (active(n.id) && n.id !== 'trial_lyra')),
      )
      .map((n) => n.id)
      .concat(npcs);
  const mission = (id: string) =>
    id === 'broker'
      ? 'У Левона можно нанять Зару, Кайоса и Грима.'
      : shop(id)
        ? 'Купи снаряжение со скидкой или продай лишнее.'
        : id.startsWith('npc_')
          ? activity(id)
          : (missions[id] ?? name(id));
  const discoveries = () =>
    (journey.discoveries ?? []).map((id) => landmarks.find((site) => site.id === id)!);
  function overview() {
    return `<header><h2>Королевство Арден</h2>${canSail ? `<button data-north class="gold">${icon('ship')} ${sailing}</button>` : '<span>Выбери место на карте</span>'}</header>
    <div class="survey"><div class="chart">${terrain}
      ${discoveries()
        .map(
          ({ id, name, point }) =>
            `<button data-place="${id}" data-kind="landmark" aria-label="${name}" title="${name}" style="${at(point)}">${icon('feather')}</button>`,
        )
        .join('')}
      ${markers()
        .map(
          (id) =>
            `<button data-place="${id}" data-place-state="${statuses(id)}" aria-label="${name(id)}" title="${name(id)}" style="${at(places[id])}" data-kind="${kind(id)}">${icon(completed(id) ? 'completed' : kind(id))}</button>`,
        )
        .join('')}
      <i class="here" style="${at(journey.position)}">${icon('player')}</i>
    </div><aside class="site-detail"></aside></div>`;
  }
  function detail(id: string) {
    const site = discoveries().find((entry) => entry.id === id);
    if (site)
      return `<small>${regions[region(site.point) - 1]} · Из дневника Яна</small>
        <h3>${site.name}</h3><p>${site.note}</p>
        <button class="gold" data-revisit="${id}">${icon('compass')} Идти сюда</button>`;
    const job = jobsFor(id);
    const node = worldMap.getNodeById(job);
    const done = completed(id);
    return `<small>${regions[region(places[id]) - 1]} · ${activity(id)}</small>
      <h3>${name(id)}</h3><p>${done ? 'Завершено' : mission(id)}</p>
      ${node && !id.startsWith('npc_') ? `<p class="roster-note">${node.enemies}</p>` : ''}
      ${locked(id) && !done ? `<p class="need">${icon('locked')} ${locked(id)}</p>` : ''}
      ${stormAdvice[id] && !done ? `<p data-storm-advice>${stormAdvice[id]}</p>` : ''}
      ${!done && (!locked(id) || id.startsWith('npc_')) ? `<button class="gold" data-track="${id}">${icon('compass')} Идти сюда</button>` : ''}`;
  }
  const feats: Record<string, string> = {
    s1: 'Почта возвращена',
    s2: 'Гонец на свободе',
    s3: 'Эйтан снова в строю',
    boss1: 'Крепость взята',
    s8: 'Двести мастеров на свободе',
    s12: 'Перевал открыт',
    s16: 'Три фонаря над гаванью',
    trial_lyra: 'Лира сбежала от ловцов',
    trial_eitan: 'Знамя дозора спасено',
  };
  const achievement = (id: string) => feats[id] ?? commissions[id]?.task ?? name(id);
  const merit = (id: string) => '+' + glory(worldMap.getNodeById(id)!) + ' славы';
  function journal() {
    const goal = story();
    const notes = discoveries();
    return `<header><h2>Дневник гонца</h2><span>Слава ${fame} · Победы ${nodes.filter((n) => won(n.id)).length}</span></header>
    <div class="diary"><section><small>${met() ? 'Глас Железных Сердец' : 'Ян Вель · королевская почта'}</small>
    <h3>${conquered(worldMap.north) ? 'Кром освобождён' : canSail ? 'Вейр ушёл на север' : met() ? 'За короля' : 'Письмо от покойника'}</h3>
    ${canSail ? `<button class="errand" data-north>${icon('ship')}<span>${sailing}<small>Корабль ждёт у Чёрного маяка</small></span>${icon('start')}</button>` : ''}
    ${goal ? `<button class="errand" data-track="${goal}">${icon('crown')}<span>${missions[goal] ?? name(goal)}<small>${name(goal)}</small></span>${icon('start')}</button>` : ''}
    <p class="fame" data-fame>${discountNote(fame)}</p>
    <button class="errand" data-track="broker">${icon('trade')}<span>Нанять миньонов<small>Механик Левон · Зелёный тракт</small></span>${icon('start')}</button>
    ${roster.hasDeliveredOil() ? `<button class="errand" data-track="npc_side1">${icon('trade')}<span>Лавка Тихона<small>Зелёный тракт · скидка 10%</small></span>${icon('start')}</button>` : ''}
    <h4>Просьбы жителей</h4>
    ${jobs
      .map(
        (
          id,
        ) => `<button class="errand" data-track="${objective(id)}" ${finished(id) ? 'disabled' : ''}>${icon(finished(id) ? 'completed' : locked(id) ? 'locked' : 'quest')}
    <span>${commissions[id].task}<small>${finished(id) ? 'Выполнено' : id === 'side1' && oilDue() ? activity('npc_side1') : active(id) ? missions[id] : name('npc_' + id) + ' · ' + regions[region(places['npc_' + id]) - 1]}</small></span>${finished(id) ? '' : icon('start')}</button>`,
      )
      .join('')}
    </section><section>
    <small class="notes-heading">${icon('feather')} Путевые заметки · ${notes.length} из ${landmarks.length}</small>
    ${
      notes.length
        ? notes
            .map(
              ({ id, name, note, point }, i) => `<details data-note="${id}" ${i ? '' : 'open'}>
          <summary>${name}</summary><p>${note}</p>
          <button data-show-site="${id}">${icon('map')} ${regions[region(point) - 1]} · На карте</button></details>`,
            )
            .join('')
        : '<p>По слухам, мельница к северу от мастерской всё ещё работает. Надо заглянуть.</p>'
    }
    <details data-stash-log><summary>Тайники · ${journey.looted?.length ?? 0} из ${stashes.length}</summary>
    <p>Замечу золотой огонёк — загляну в палатку, сундук или мешочек. Если вещь у меня уже есть, заберу эссенции.</p>
    ${regions
      .map((name, i) => {
        const local = stashes.filter((s) => region(s) === i + 1);
        return `<div>${name}<b>${local.filter((s) => journey.looted?.includes(s.id)).length} из ${local.length}</b></div>`;
      })
      .join('')}</details>
    <small class="letters-heading">Письма и записи</small>
    ${['past', 'lore', ...journey.scenes].map((key) => `<details ${key === 'past' && !notes.length ? 'open' : ''}><summary>${chronicle[key].title}</summary><p>${chronicle[key].body}</p><small>${chronicle[key].speaker}</small></details>`).join('')}
    ${
      fame
        ? `<details class="deeds"><summary>Подвиги · ${fame} славы</summary>${nodes
            .filter((n) => won(n.id))
            .map(
              (n) =>
                `<div>${icon(n.type === 'boss' ? 'crown' : n.type === 'side' ? 'quest' : 'battle')}<span>${achievement(n.id)}</span><b>+${glory(n)}</b></div>`,
            )
            .join('')}</details>`
        : ''
    }
    <h4>В пути</h4>
    <p>Нажми на землю или иди стрелками и WASD. По карте можно проложить путь к людям и отрядам. На развилке сверни с дороги, если хочешь обойти дозор.</p>
    <p>Красное кольцо означает погоню. Беги без остановки, пока отряд не повернёт назад. Рядом с жителем нажми на его имя или E.</p>
    <p>За победу над отрядом дают 10 славы, за просьбу жителя — 20, за личное испытание — 30, за командующего — 50.</p>
    </section></div>`;
  }
  function reward(id: string) {
    if (id === 'side1')
      return `<small class="honour">${icon('trade')}За возврат · ${oilReward} эсс. и скидка 10% у Тихона</small>`;
    const trial = getHeroTrial(worldMap.getNodeById(id)?.levelId ?? 0);
    const item = getEquipmentItem(trial?.rewardItemId);
    return trial && item
      ? `<div class="trial-loot" data-trial-reward="${item.id}">${itemIcon(item.id).outerHTML}<span data-trial-hero="${trial.soloCharId}">${trial.title}<strong>${item.name}</strong></span></div>`
      : '';
  }
  return {
    canSail,
    sailing,
    fame,
    oilDue,
    merit,
    achievement,
    locked,
    npcs,
    name,
    kind,
    mission,
    activity,
    markers,
    overview,
    detail,
    journal,
    reward,
    met,
    won,
    destination,
    story,
  };
}
