import * as T from 'three';
import { text, textf } from '../content/texts';
import { worldMap, NODE_TYPE_LABELS, type WorldNode } from '../core/worldMap';
import { chapterOf, type Chapter } from '../core/worldMapCatalog';
import { getHeroTrial } from '../core/heroTrials';
import { getEquipmentItem } from '../core/equipment';
import { roster } from '../core/roster';
import { itemIcon } from '../ui/itemArt';
import { getLevelEncounterViewModel, getLevelEnemyNames, getLevelObjectives } from '../core/levelManager';
import { bake, box, dispose, glow, group, lights, rock, rod, taper } from './geometry';
import { randomSequence, spire, pine } from './scenery';
import { planOpening } from './tactics';
import './atlas.css';

type Point = [number, number];
const sites: Record<string, Point> = {
  s1: [-296, 230],
  s2: [-102, 56],
  side1: [-302, -95],
  s3: [98, 225],
  farm1: [325, 140],
  s4: [205, -33],
  s4b: [1, -172],
  boss1: [269, -262],
  s5: [-296, 230],
  side2: [-320, -65],
  s6: [-66, 60],
  side3: [-106, -210],
  s7: [169, 208],
  s8: [270, -47],
  trial_lyra: [147, -258],
  s9: [-286, 208],
  s10: [-170, -106],
  s11: [84, 146],
  s12: [252, -176],
  trial_eitan: [-7, -305],
  s13: [-288, 180],
  s14: [-110, -132],
  s15: [93, 176],
  s16: [283, -152],
};

const chapterNames = ['I', 'II', 'III', 'IV'];
const stormAdvice: Record<string, string> = {
  s13: text('worldmap.storm.s13'),
  s14: text('worldmap.storm.s14'),
  s15: text('worldmap.storm.s15'),
  s12: 'Срази Оракула до того, как у королевы останется 65% здоровья. Тогда при смене фазы лёд скуёт её саму.',
  s16: 'Ветролов питает маяк. Убей его или прерви «Око бури», иначе молния ударит по всем даже за пределами круга.',
};

const paths = {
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
function icon(id: keyof typeof paths) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="${paths[id]}"/></svg>`;
}

function coast(p: T.Group, id: string, lit: boolean) {
  const lamp = lit ? '#ffd478' : '#71ebff';
  const slate = '#414269', brass = '#db985b';
  if (id === 's16') {
    taper(p, slate, 0, 47, 0, 32, 18, 83, 10);
    for (const y of [26, 52, 78]) taper(p, brass, 0, y, 0, 36 - y / 6, 35 - y / 6, 4, 10);
    taper(p, slate, 0, 86, 0, 28, 29, 9, 10);
    taper(p, '!' + lamp, 0, 102, 0, 16, 16, 23);
    for (const x of [-16, 16]) rod(p, brass, [x, 84, 9], [x, 117, 9], 2.5);
    taper(p, '#874668', 0, 124, 0, 27, 0, 27);
    glow(p, lamp, 0, 102, 15, 155);
  } else if (id === 's14') {
    box(p, slate, 0, 24, 0, 68, 34, 20);
    box(p, '#191a35', 0, 19, 11, 16, 26, 2);
    for (const side of [-1, 1]) {
      spire(p, side * 28, 6, 0, 13, 44, '#8582a7', '#80456d', true);
      box(p, brass, side * 10, 22, 12, 3, 32, 3);
    }
    rock(p, '!' + lamp, 0, 43, 11, 6, 11, 6, true);
    glow(p, lamp, 0, 43, 16, 70);
  } else {
    taper(p, '#1b8caa', 0, 8, 0, 43, 43, 3, 12);
    if (id === 's15') {
      p.rotation.y = -0.55;
      taper(p, '#583246', 0, 15, 0, 29, 42, 17).scale.z = 16;
      taper(p, brass, 0, 24, 0, 42, 42, 3).scale.z = 16;
      rod(p, brass, [0, 20, 0], [0, 83, 0], 2);
      rod(p, brass, [-22, 68, 0], [22, 68, 0], 2);
      box(p, '#e3d8c6', 0, 51, 2, 39, 31, 3).rotation.x = -0.2;
      rock(p, '#884268', 0, 51, 6, 7, 12, 2, true);
      box(p, '#d64b5f', 9, 80, 0, 18, 8, 2);
    } else {
      box(p, '#8a749a', 0, 18, 0, 78, 7, 23);
      for (const side of [-1, 1]) {
        taper(p, slate, side * 27, 23, 0, 11, 9, 32);
        rock(p, '!' + lamp, side * 27, 50, 0, 7, 13, 7, true);
        glow(p, lamp, side * 27, 50, 5, 65);
        rod(p, brass, [-27, 32, 10 * side], [27, 32, 10 * side], 2);
      }
    }
  }
}

function landmark(parent: T.Group, node: WorldNode) {
  const [x, z] = sites[node.id];
  const p = group(parent, x, 0, z);
  const lit = worldMap.getState(node.id) !== 'locked';
  const winter = chapterOf(node) === 3;
  const accent = winter ? (lit ? '#2b92ae' : '#505989') : lit ? '#d67832' : '#873b48';
  const stone = winter ? '#b1c6de' : '#81919a';
  p.rotation.y = Math.sin(node.row + 1) * 0.34;
  taper(p, '#192e33', 0, 1, 0, 49, 47, 5, 12);
  taper(p, lit ? '!#ffcd76' : '#b99b6f', 0, 4, 0, 47, 45, 2, 12);
  taper(p, '#334750', 0, 6, 0, 44, 43, 3, 12);

  if (node.soloCharId) {
    const color = node.soloCharId === 'archer' ? '#66edc9' : '#fbd279';
    const metal = '!' + color;
    p.rotation.y = -0.2;
    taper(p, stone, 0, 12, 0, 33, 25, 10, 8);
    box(p, '#314765', 0, 40, -8, 48, 53, 12);
    if (node.soloCharId === 'archer') {
      rod(p, metal, [-19, 20, 2], [19, 65, 2], 1.4);
      rod(p, metal, [-19, 20, 2], [-14, 48, 2], 3.2);
      rod(p, metal, [-14, 48, 2], [19, 65, 2], 3.2);
      rod(p, '#db985b', [-22, 65, 5], [17, 26, 5], 2.2);
      rock(p, metal, 16, 26, 5, 6, 8, 4, true).rotation.z = 0.79;
    } else {
      for (const [scale, c] of [[1, metal], [.82, '#284e8c']] as const) {
        const face = group(p, 0, 42, scale === 1 ? 1 : 7);
        face.scale.setScalar(scale);
        box(face, c, 0, 7, 0, 42, 28, 8);
        const tip = taper(face, c, 0, -17, 0, 21, 0, 21, 4);
        tip.scale.z = 4;
        tip.rotation.x = Math.PI;
      }
      rock(p, metal, 0, 42, 16, 9, 17, 5, true);
    }
    glow(p, color, 0, 46, 8, 112, 0.6);
  } else if (chapterOf(node) === 4) {
    coast(p, node.id, lit);
  } else if (node.id === 's10') {
    for (let i = -2; i <= 2; i++) {
      const height = 37 - Math.abs(i) * 7;
      const crystal = rock(p, i % 2 ? '#579ed2' : '#a9effa', i * 13, height + 5, i % 2 ? 10 : -3, 10, height, 12, true);
      crystal.rotation.z = -i * 0.19;
    }
    glow(p, '#58edff', 0, 27, 18, 83, 0.68);
  } else if (node.type === 'boss' || node.id === 's4b' || node.id === 's11') {
    if (winter) {
      for (let i = -2; i <= 2; i++) {
        rock(p, '#90e8ff', i * 10, 40, 10, 4, 17 - Math.abs(i) * 3, 5, true);
      }
      glow(p, '#74f6ff', 0, 28, 20, 72, 0.6);
    }
    if (node.type === 'boss') spire(p, 0, 6, -12, 18, 69, stone, accent, true);
    box(p, stone, 0, 20, 10, 57, 25, 11);
    box(p, '#142234', 0, 19, 16, 15, 23, 2);
    for (const side of [-1, 1]) {
      spire(p, side * 26, 6, 12, 12, 38, stone, accent, true);
      if (node.type === 'boss') spire(p, side * 23, 6, -21, 9, 48, stone, accent);
    }
  } else if (node.col || node.id === 's5') {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      taper(p, stone, 32 * Math.cos(a), 16, 32 * Math.sin(a), 5, 4, 22, 5);
    }
    const color = node.type === 'farm' ? '#f68d57' : '#61ffea';
    rock(p, '!' + color, 0, 32, 0, 13, 26, 13, true);
    glow(p, color, 0, 35, 6, 92, 0.88);
  } else if (node.id === 's3' || node.id === 's6') {
    rock(p, '#465768', 0, 23, 0, 40, 36, 35);
    rock(p, '#0c1826', 0, 11, 22, 21, 23, 19);
    for (const side of [-1, 1]) {
      rock(p, '#707a88', side * 25, 12, 16, 13, 25, 13);
      rock(p, '!#ff9559', side * 18, 17, 32, 3, 8, 3, true);
    }
  } else {
    for (const [tx, tz] of [
      [-18, 3],
      [14, -14],
      [17, 18],
    ]) {
      taper(p, accent, tx, 24, tz, 23, 1, 32, 6);
      taper(p, '#ffdea2', tx, 18, tz, 17, 15, 3, 6);
      box(p, '#3b2b35', tx, 14, tz + 14, 9, 13, 6);
      rod(p, '#f8bc6d', [tx, 38, tz], [tx, 49, tz], 1);
    }
    glow(p, '#ff8833', -8, 20, 28, 66, 0.86);
  }
}

function landscape(nodes: WorldNode[], chapter: Chapter) {
  const ash = chapter === 2;
  const winter = chapter === 3;
  const storm = chapter === 4;
  const land = new T.Group();
  const rand = randomSequence(storm ? 401 : winter ? 263 : ash ? 134 : 52);
  const grass = storm ? '#424468' : winter ? '#7796ae' : ash ? '#493949' : '#27585c';
  const foliage = storm ? '#273e56' : winter ? '#204765' : ash ? '#754147' : '#1c5d57';
  box(land, storm ? '#142441' : '#10293e', 0, -73, 0, 8000, 2, 8000);
  taper(land, storm ? '#338fa7' : winter ? '#6cb4c9' : '#377383', 0, -71, 0, 589, 581, 4, 22).scale.z *= 0.86;
  taper(land, winter ? '#36456c' : '#283643', 0, -41, 0, 550, 514, 70, 19).scale.z *= 0.86;
  taper(land, grass, 0, -6, 0, 516, 500, 12, 19).scale.z *= 0.86;
  for (let i = 0; i < 65; i++) {
    const a = (2 * Math.PI * i) / 65;
    const x = Math.cos(a) * 495,
      z = Math.sin(a) * 418;
    const radius = 32 + rand() * 33;
    taper(land, '#364956', x, -43, z, radius + 4, radius, 74, 6);
    taper(land, grass, x, -6, z, radius, radius * 0.98, 11, 6);
    rock(land, '#30445a', x * 1.15, -65, z * 1.15, radius * 0.4, 24, radius * 0.4);
  }
  for (let i = 0; i < 580; i++) {
    box(land, '!#235369', rand() * 2000 - 1000, -71, rand() * 1600 - 800, 4 + rand() * 38, 1, 1 + rand() * 3);
  }

  const trail: Point[] = [];
  for (const node of nodes) {
    const [x, z] = sites[node.id];
    landmark(land, node);
    if (node.unlockCondition.type !== 'complete') continue;
    const parent = worldMap.getNodeById(node.unlockCondition.nodeId);
    if (!parent || !nodes.includes(parent)) continue;
    const [px, pz] = sites[parent.id];
    const count = Math.floor(Math.hypot(x - px, z - pz) / (node.col ? 24 : 16));
    for (let i = 1; i < count; i++) {
      const t = i / count;
      const bend = Math.sin(t * Math.PI) * 0.11;
      const u = px + (x - px) * t + (pz - z) * bend,
        v = pz + (z - pz) * t + (x - px) * bend;
      if (Math.min(Math.hypot(u - x, v - z), Math.hypot(u - px, v - pz)) < 50) continue;
      trail.push([u, v]);
      taper(land, storm ? '!#78e7f2' : winter ? '!#19385b' : node.col ? '!#80d3cb' : '!#e4b466', u, 2, v, 4, 4, 3, 6);
    }
  }
  const anchors = nodes.map((node) => sites[node.id]);
  for (let i = 0; i < 520; i++) {
    const x = rand() * 990 - 495,
      z = rand() * 840 - 420;
    if (
      Math.hypot(x, z / 0.86) > 480 ||
      anchors.some(([u, v]) => Math.hypot(x - u, z - v) < 74) ||
      trail.some(([u, v]) => Math.hypot(x - u, z - v) < 23)
    )
      continue;
    if (i % 5 === 0) {
      if (winter && i % 10 === 0) {
        const height = 14 + rand() * 18;
        rock(land, '#66cae2', x, height - 2, z, 8, height, 8, true).rotation.z = rand() * 0.45 - 0.22;
        rock(land, '#badff1', x + 7, height * 0.4, z, 5, height * 0.6, 6, true).rotation.z = -0.3;
      } else {
        rock(land, winter ? '#d5e7f2' : '#546673', x, 1, z, 10 + rand() * 15, rand() * 19, 17);
      }
    } else {
      const h = 12 + rand() * 40;
      rock(land, ash ? '#302432' : '#183d42', x + h * 0.13, 0.5, z, h * 0.35, 0.7, h * 0.26);
      pine(land, x, 0, z, h, foliage, storm ? '#467790' : winter ? '#e5f8ff' : ash ? '#955453' : '#377c66');
    }
  }
  for (let i = 0; i < 220; i++) {
    const x = rand() * 940 - 470,
      z = rand() * 820 - 410;
    if (Math.hypot(x, z / 0.86) > 455) continue;
    const c = storm ? ['#4b5672', '#393e61'] : winter ? ['#91aabd', '#6c89a7'] : ash ? ['#583a45', '#413643'] : ['#326061', '#25505a'];
    rock(land, c[i % 2], x, -1, z, 20 + rand() * 74, 1.3 + rand(), 20 + rand() * 36);
  }
  for (let i = 0; i < 24; i++) {
    const x = rand() * 390 - 380,
      z = rand() * 130 - 394;
    if (anchors.some(([u, v]) => Math.hypot(x - u, z - v) < 105)) continue;
    const h = 60 + rand() * 130;
    taper(land, winter ? '#354875' : '#515a73', x, h * 0.4, z, h * 0.52, h * 0.1, h * 0.8, 6);
    taper(land, storm ? '#a58ebe' : ash ? '#ec7958' : '#c6daed', x, h * 0.87, z, h * 0.18, 0.1, h * 0.3, 6);
  }
  bake(land);
  return land;
}

function routeData(node: WorldNode) {
  if (!node.route) return '';
  const route = node.route;
  return `data-world-map-lesson-tag="${route.lessonTag}" data-world-map-reward-link="${route.rewardLink.id}"
    data-world-map-comeback-target="${route.comebackTargetNodeIds.join(',')}"`;
}

function briefing(node: WorldNode, suggestedId?: string) {
  const state = worldMap.getState(node.id);
  const encounter = getLevelEncounterViewModel(node.levelId);
  const objectives = getLevelObjectives(node.levelId);
  const trial = getHeroTrial(node.levelId);
  const item = getEquipmentItem(trial?.rewardItemId);
  const collected = item && roster.hasItem(item.id);
  const plan = trial ? null : planOpening(encounter, getLevelEnemyNames(node.levelId), objectives);
  const condition = node.unlockCondition;
  const parent = condition.type === 'complete' ? worldMap.getNodeById(condition.nodeId) : undefined;
  const status = { locked: 'Закрыто', completed: 'Пройдено', available: 'Доступно', failed: 'Поражение' }[
    state
  ];
  return `
    <div class="atlas-report">
      <small>${NODE_TYPE_LABELS[node.type]} · ${status}</small>
      <h2>${node.name}</h2>
      ${trial ? `<strong data-trial-hero="${trial.soloCharId}">В одиночку · ${roster.getDef(trial.soloCharId)?.name}</strong>
        <p>${trial.hint}</p>
        ${item ? `<div data-trial-reward="${item.id}">${itemIcon(item.id).outerHTML}
          <div><small>${collected ? 'Трофей получен' : 'За первую победу'}</small><br>${item.name}</div></div>` : ''}` : ''}
      ${suggestedId === node.id ? `<strong>${text('worldmap.nextMission')}</strong>` : ''}
      ${stormAdvice[node.id] ? `<p data-storm-advice>${stormAdvice[node.id]}</p>` : ''}
      ${node.col && !trial ? `<p data-worldmap-optional="true">${node.repeatable ? 'Можно проходить повторно.' : 'Можно пропустить и продолжить путь по главе.'}</p>` : ''}
      ${node.route ? `<p data-world-map-route="${node.id}" ${routeData(node)}>Возможный трофей — ${node.route.rewardLink.label}.</p>` : ''}
      ${worldMap.hasComebackMarker(node.id) ? `<p data-world-map-comeback="${node.id}">${text('worldmap.comeback.marker')}</p>` : ''}
      <h3>${icon('battle')} Противники</h3>
      <p>${encounter.summary || node.enemies}</p>
      ${
        plan
          ? `<article data-atlas-advice><h3>${icon('compass')} Первая цель</h3>
        <b>${plan.name}</b><p>${plan.reason}</p></article>`
          : ''
      }
      ${
        objectives.length
          ? `<h3>${icon('available')} Дополнительные задания</h3>
        <ul>${objectives.map((o) => `<li>${o.description}</li>`).join('')}</ul>`
          : ''
      }
      ${encounter.enemies
        .map(
          (enemy) => `<details><summary>${enemy.name} · ${enemy.roleLabel}</summary>
        <p>${enemy.summary} ${enemy.focusHint ?? ''}</p></details>`,
        )
        .join('')}
    </div>
    ${
      state === 'locked'
        ? `<footer>${icon('locked')} ${textf('worldmap.locked.complete', { missionName: parent?.name ?? '' })}</footer>`
        : trial && !roster.getState(trial.soloCharId)?.unlocked
        ? `<footer>${icon('locked')} Требуется герой · ${roster.getDef(trial.soloCharId)?.name}</footer>`
        : `<button data-world-map-start="true">К подготовке ${icon('start')}</button>`
    }`;
}

export function showAtlas(renderer: T.WebGLRenderer): Promise<string> {
  return new Promise((resolve) => {
    const overlay = document.createElement('section');
    overlay.className = 'atlas';
    overlay.dataset.worldMapScreen = 'true';
    overlay.innerHTML = `
      <header>
        <button data-world-map-action="title" aria-label="В лагерь" title="В лагерь">${icon('camp')} Лагерь</button>
        <h1></h1>
        <button data-world-map-action="workshop">${icon('workshop')} Мастерская</button>
      </header>
      <main>
        <nav aria-label="Главы">${chapterNames.map((name, i) => `<button data-chapter="${i+1}">Глава ${name}</button>`).join('')}</nav>
        <div class="atlas-places"></div>
      </main>
      <aside aria-live="polite"></aside>`;
    document.body.appendChild(overlay);
    const places = overlay.querySelector<HTMLElement>('.atlas-places')!;
    const scene = new T.Scene();
    lights(scene);
    scene.fog = new T.Fog(0x243450, 2100, 2720);
    const camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 5000);
    camera.position.set(0, 1500, 1280);
    camera.lookAt(0, 0, 0);
    const pin = group(scene);
    rock(pin, '!#ffe79d', 0, 0, 0, 9, 17, 9, true);
    glow(pin, '#ffad31', 0, 0, 2, 86, 0.95);
    bake(pin);
    const beacon = glow(scene, '#ffb942', 0, 0, 0, 192, 0.65);
    const suggested = worldMap.getSuggestedMainPathNode();
    let selected: WorldNode;
    let land: T.Group;
    let frame = 0;
    const buttons = () => places.querySelectorAll<HTMLButtonElement>('[data-world-map-node]');

    function layout() {
      const bounds = places.getBoundingClientRect();
      const scale = Math.min(bounds.width / 950, bounds.height / 615);
      if (scale <= 0) return;
      const cx = bounds.left + bounds.width / 2,
        cy = bounds.top + bounds.height / 2;
      camera.left = -cx / scale;
      camera.right = (innerWidth - cx) / scale;
      camera.top = cy / scale;
      camera.bottom = (cy - innerHeight) / scale;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      buttons().forEach((b) => {
        const [x, z] = sites[b.dataset.worldMapNode!];
        const point = new T.Vector3(x, 0, z).project(camera);
        b.style.left = ((point.x + 1) * innerWidth) / 2 - bounds.left + 'px';
        b.style.top = ((1 - point.y) * innerHeight) / 2 - bounds.top + scale * 33 + 'px';
      });
      if (staticMap) draw(0);
    }

    function choose(node: WorldNode) {
      const snap = !selected || staticMap;
      selected = node;
      if (snap) {
        const [x, z] = sites[node.id];
        pin.position.set(x, 0, z);
      }
      buttons().forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.worldMapNode === node.id)));
      overlay.querySelector('aside')!.innerHTML = briefing(node, suggested?.id);
      if (staticMap) draw(0);
    }

    function open(chapter: Chapter) {
      const nodes = worldMap.getNodes().filter((node) => chapterOf(node) === chapter);
      overlay.dataset.worldMapChapter = String(chapter);
      overlay.querySelector('h1')!.textContent = text(`worldmap.chapter.${chapter}.title`);
      overlay.querySelectorAll<HTMLElement>('[data-chapter]').forEach((button) => {
        button.setAttribute('aria-pressed', String(button.dataset.chapter === String(chapter)));
      });
      if (land) dispose(land);
      land = landscape(nodes, chapter);
      scene.add(land);
      places.innerHTML = nodes
        .map((node) => {
          const state = worldMap.getState(node.id);
          const comeback = worldMap.hasComebackMarker(node.id);
          return `<button data-world-map-node="${node.id}" data-world-map-node-state="${state}" ${node.soloCharId ? 'data-solo' : ''}
          data-world-map-node-type="${node.type}" ${routeData(node)} ${comeback ? 'data-world-map-comeback="true"' : ''}>
          ${icon(state)} ${node.name}${comeback ? ' · возврат' : ''}</button>`;
        })
        .join('');
      choose(
        nodes.find((n) => n.id === suggested?.id) ??
          nodes.find((n) => worldMap.getState(n.id) === 'failed') ??
          nodes.find((n) => worldMap.getState(n.id) === 'available') ??
          nodes[0],
      );
      layout();
    }

    const staticMap = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const resize = new ResizeObserver(layout);
    let lastMs = 0;
    function draw(ms: number) {
      const phase = Math.sin(ms * 0.003);
      const [x, z] = sites[selected.id];
      const blend = 1 - Math.exp((lastMs - ms) / 70);
      lastMs = ms;
      pin.position.x += (x - pin.position.x) * blend;
      pin.position.z += (z - pin.position.z) * blend;
      beacon.position.set(pin.position.x, 35, pin.position.z + 16);
      pin.position.y = (selected.type === 'boss' ? 176 :
        ['s4b', 's11', 's14', 's15'].includes(selected.id) ? 126 : 94) + phase * 7;
      pin.rotation.y = ms * 0.0015;
      beacon.material.opacity = 0.52 + phase * 0.14;
      renderer.render(scene, camera);
      if (!staticMap) frame = requestAnimationFrame(draw);
    }
    function finish(id: string) {
      cancelAnimationFrame(frame);
      dispose(scene);
      resize.disconnect();
      overlay.remove();
      resolve(id);
    }
    overlay.onclick = (event) => {
      const button = (event.target as Element).closest('button');
      if (!button) return;
      const data = button.dataset;
      if (data.worldMapAction) finish(data.worldMapAction);
      if (data.chapter) open(Number(data.chapter) as Chapter);
      if (data.worldMapNode) choose(worldMap.getNodeById(data.worldMapNode)!);
      if (data.worldMapStart && worldMap.getState(selected.id) !== 'locked') finish(selected.id);
    };
    open(worldMap.currentChapter);
    resize.observe(places);
    draw(0);
  });
}
