import { channels, channelBed } from './northChannels';
import { bounds, regionNumber, type North, type Zone } from '../core/north';
import { frontLayout, roadsFor, shoreDistance } from '../core/northSites';
import { elevation } from './northTerrain';
import { randomSequence } from './scenery';

// All drawings use world coordinates. Only the width of the ink strokes and symbols is fixed.
const palette = {
  pine: ['#315a52', '#929359', '#173c3b', '#52855b', '#f4db95'],
  amber: ['#435c3e', '#b49045', '#5a3929', '#d08030', '#ffd776'],
  lava: ['#482a3e', '#a65335', '#302136', '#834839', '#ffb058'],
  ice: ['#467694', '#b2d8d8', '#224164', '#6fa6c3', '#f0faff'],
  tide: ['#1a5268', '#538978', '#223a56', '#498177', '#9cdbcc'],
  crypt: ['#23344a', '#536076', '#15253b', '#364d64', '#b6dce2'],
} as const;
function theme(zone: Zone) {
  switch (zone) {
    case 'front1':
      return palette.amber;
    case 'front2':
    case 'engineer':
    case 'dragon':
      return palette.lava;
    case 'front3':
      return palette.ice;
    case 'front4':
    case 'mage':
      return palette.tide;
    case 'crypt':
      return palette.crypt;
    default:
      return palette.pine;
  }
}
let last: { zone: Zone; canvas: HTMLCanvasElement } | undefined;
export function relief(zone: Zone) {
  if (last?.zone === zone) return last.canvas;
  const { width: w, depth: h } = bounds(zone);
  const colors = theme(zone);
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.width = 480;
  canvas.height = Math.round((canvas.width * h) / w);
  const { width, height } = canvas;
  const ctx = canvas.getContext('2d')!;
  const pixels = ctx.createImageData(width, height);
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const low = rgb(colors[0]),
    high = rgb(colors[1]);
  const heights = new Float32Array((width + 2) * (height + 2));
  const stride = width + 2;
  for (let row = -1; row <= height; row++)
    for (let col = -1; col <= width; col++)
      heights[(row + 1) * stride + col + 1] = elevation(zone, (col * w) / width, (row * h) / height);
  const noise = randomSequence(347);
  for (let row = 0; row < height; row++)
    for (let col = 0; col < width; col++) {
      const x = (col * w) / width,
        z = (row * h) / height;
      const i = (row + 1) * stride + col + 1;
      const peak = heights[i];
      const light = heights[i + stride + 1] - heights[i - stride - 1];
      const ripple = Math.cos(z * 0.13 + x * 0.091) + Math.sin(z * 0.097 - x * 0.14);
      const tint = Math.max(0.08, Math.min(0.94, 0.38 + peak * 0.061 + ripple * 0.098));
      const border = Math.min(col, row, width - col, height - row);
      const shade =
        (0.92 +
          Math.max(-0.24, Math.min(0.24, light * 0.18)) +
          noise() * 0.09 -
          (peak > 0.3 && peak % 1.12 < 0.085 ? 0.085 : 0)) *
        (0.74 + 0.26 * Math.min(1, border / 22));
      const offset = (row * width + col) * 4;
      for (let c = 0; c < 3; c++) pixels.data[offset + c] = (low[c] + (high[c] - low[c]) * tint) * shade;
      pixels.data[offset + 3] = 255;
    }
  ctx.putImageData(pixels, 0, 0);
  last = { zone, canvas };
  return canvas;
}

function stamps(zone: Zone) {
  const [, , dark, mid, tip] = theme(zone);
  return `<defs>
  <g id="nr-pine"><path d="M-1 0v-3h-5l3-4h-1l4-8 4 8H3l3 4H1v3Z" fill="${dark}"/>
  <path d="M0-14v10h-4l3-4h-1Z" fill="${mid}"/><path d="M0-14l-2 5 2-1 2 1Z" fill="${tip}" opacity=".72"/></g>
  <g id="nr-peak"><path d="M-17 0 -7-9 -4-10 1-20 8-9 10-9 17 0 6-1 1-4-7-2Z" fill="${dark}"/>
  <path d="M-14-1 -5-9 1-19 0-11 3-9-3-7-6-3Z" fill="${mid}"/>
  <path d="M1-19 6-11 2-13 1-10-1-12-5-8Z" fill="${tip}"/>
  <path d="M-13 0-6-4m-5 5 4-2m10-8 6 6M6-4l1 2" fill="none" stroke="${mid}" stroke-width=".8"/></g>
  <g id="nr-house" stroke="#372638" stroke-width=".8" stroke-linejoin="round"><path fill="#efd29a" d="M-6 0v-8l5-6 9 5v8L0 1Z"/><path d="M0-8v9l8-2v-8" fill="#ba825c"/>
  <path d="M-8-7-3-15 5-15 10-8 0-7-3-12-6-7Z" fill="#a34c3a"/><path d="M-4 0v-5h2v5M3-6h2v2H3Z" fill="#392f30"/></g>
  <g id="nr-tower" stroke="#342b3b" stroke-width=".7">
  <path fill="#d2c49e" d="M-6 0-5-14 5-14 6 0Z"/><path d="M0-14H5L6 0H0Z" fill="#82705e"/>
  <path d="M-7-15 0-28 7-15Z" fill="#853f34"/><path d="M-7-15 0-28-1-15Z" fill="#db7647"/>
  <path d="M-7-15H7v3H-7Z" fill="#e1ba7a"/><path d="M-2-9v4m4-4v4" stroke-width="1.5"/></g>
  <g id="nr-ruin" fill="#a2a4a8" stroke="#222e40" stroke-width=".9">
  <path d="M-9 0v-3H9V0M-7-3v-14h3v14m8 0v-14h3v14M-9-17v-2l9-5 9 5v2Z"/><path d="M-1-18 0-21 1-18Z" fill="${tip}"/></g>
  <g id="nr-wave" stroke="#a5efeb" stroke-width="1" opacity=".62" fill="none"><path d="M-9 0q3-3 6 0t6 0t6 0m-11 3h7"/></g>
  </defs>`;
}

type Feature = [number, number, string];
const captions: Record<Zone, Feature[]> = {
  pursuit: [
    [100, 7, 'Кром'],
    [44, 155, 'Пристань'],
    [159, 83, 'Стылый тракт'],
  ],
  crypt: [
    [100, 9, 'Склеп Орена'],
    [100, 104, 'Тайный ход'],
  ],
  castle: [
    [100, 14, 'Донжон'],
    [100, 58, 'Ворота'],
  ],
  engineer: [
    [100, 10, 'Литейный двор'],
    [100, 103, 'Тропа к кузне'],
  ],
  mage: [
    [100, 10, 'Обсерватория'],
    [100, 103, 'Затопленный тракт'],
  ],
  dragon: [
    [100, 8, 'Логово Арката'],
    [100, 103, 'Пепельная тропа'],
  ],
  front1: [
    [54, 85, 'Пасека'],
    [350, 17, 'Янтарное сердце'],
    [239, 220, 'Южная опушка'],
  ],
  front2: [
    [113, 226, 'Плавильня'],
    [353, 65, 'Горнило'],
    [80, 27, 'Серные шахты'],
  ],
  front3: [
    [72, 110, 'Обсерватория'],
    [337, 40, 'Озеро без дна'],
    [277, 220, 'Белый перевал'],
  ],
  front4: [
    [117, 95, 'Причал'],
    [233, 22, 'Звонница'],
    [302, 218, 'Пролив гроз'],
  ],
};

export function surveyArt(n: North) {
  const zone = n.zone;
  const { width: w, depth: h } = bounds(zone);
  const k = w / 550;
  const index = regionNumber(zone);
  const climate = theme(zone);
  const lava = climate === palette.lava;
  const rand = randomSequence(465 + zone.charCodeAt(zone.length - 1) * 65);
  const roads = roadsFor(zone);
  const chunks: string[] = [];
  const use = (id: string, x: number, z: number, scale: number) =>
    `<use href="#nr-${id}" transform="translate(${x.toFixed(1)} ${z.toFixed(1)}) scale(${(scale * k).toFixed(3)})"/>`;
  function channel(path: string) {
    return `<g fill="none" stroke-linejoin="round" stroke-linecap="round">
      <path d="${path}" stroke="${lava ? '#4c1b22' : '#82b598'}" stroke-width="${20 * k}" opacity=".7"/>
      <path d="${path}" stroke="${lava ? '#d64921' : '#1d6773'}" stroke-width="${17 * k}"/>
      <path d="${path}" stroke="${lava ? '#ffa23d' : '#23465c'}" stroke-width="${lava ? 5 * k : 12 * k}"/></g>`;
  }
  if (zone === 'pursuit') {
    chunks.push(
      '<path fill="#255a72" stroke="#89c8bd" stroke-width="1" d="M-3 43 Q4 75 13 107 L18 130 23 138 28 165H-3Z"/>',
    );
    for (let i = 0; i < 8; i++) chunks.push(use('wave', 2 + rand() * 9, 110 + rand() * 45, 1));
  }
  const bank = channelBed(zone);
  for (const path of channels(zone)) chunks.push(channel('M' + path.map(([x, z]) => x + ' ' + z).join('L')));
  const castle = zone === 'pursuit' || zone === 'castle';
  const nearRoad = (x: number, z: number) =>
    roads.some((road) =>
      road.some((a, i) => {
        const b = road[i - 1];
        if (!b) return false;
        const dx = b.x - a.x,
          dz = b.z - a.z;
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
        return (x - a.x - t * dx) ** 2 + (z - a.z - t * dz) ** 2 < (k * 8) ** 2;
      }),
    );
  if (zone === 'crypt') {
    chunks.push(`<g stroke="#8891a2" stroke-width=".66" fill="#192c40">
      <path d="M32 43H67V15H133V43H168V73H124V94H76V73H32Z" stroke="#1b2233" stroke-width="4"/>
      <path d="M32 43H67V15H133V43H168V73H124V94H76V73H32Z" stroke-width="1.6"/>
      <path d="M58 44V72M143 44V72M67 43H83V33H117V43H133M58 58H88M112 58H143M76 73H91M109 73H124" fill="none" stroke="#3b5565" stroke-width="4"/>
      <circle cx="100" cy="58" r="14" stroke="#9cbdc0" fill="#335263"/><circle cx="100" cy="58" r="11"/>
      <path d="M100 44 104 54 114 58 104 62 100 72 96 62 86 58 96 54Z" fill="#74cace"/>
      <path d="M95 89h10m-9-3h8m-7-3h6m-5-3h4" stroke="#9cbdc0"/>
      </g>`);
    for (const z of [49, 59, 69]) for (const x of [39, 49, 151, 161]) chunks.push(use('ruin', x, z, 0.88));
    for (const z of [24, 36, 49, 67, 81, 91])
      for (const x of [73, 127])
        chunks.push(`<circle cx="${x}" cy="${z}" r="2" fill="#98dace" stroke="#596c84" stroke-width="1.4"/>`);
  }
  const items: { z: number; markup: string }[] = [];
  for (let i = 0; i < 59; i++) {
    const cx = rand() * w,
      cz = rand() * h;
    const mountains = lava || zone === 'crypt' || rand() < 0.26;
    for (let j = 0; j < (mountains ? 5 : 13); j++) {
      const x = cx + k * (rand() - 0.5) * 53,
        z = cz + k * (rand() - 0.5) * 30;
      if (
        (castle && x > 68 && x < 132 && z < 57) ||
        (zone === 'pursuit' && shoreDistance(x, z) < 2) ||
        bank(x, z) < 1 ||
        nearRoad(x, z)
      )
        continue;
      if (zone === 'crypt' && x > 27 && x < 173) continue;
      if (x < 33 * k && z < 44 * k) continue;
      const symbol = mountains ? 'peak' : 'pine';
      items.push({ z, markup: use(symbol, x, z, (mountains ? 0.65 : 0.71) + rand() * 0.65) });
    }
  }
  chunks.push(
    '<g opacity=".82">' +
      items
        .sort((a, b) => a.z - b.z)
        .map((v) => v.markup)
        .join('') +
      '</g>',
  );
  if (castle)
    chunks.push(
      '<rect x="73" y="21" width="54" height="29" fill="#877968" stroke="#352a32" stroke-width="2"/>',
    );
  const trail = roads
    .map((path) => '<polyline points="' + path.map((p) => p.x + ',' + p.z).join(' ') + '"/>')
    .join('');
  chunks.push(`<g fill="none" stroke-linejoin="round" stroke-linecap="round"><g stroke="#452b26" stroke-width="${5 * k}" opacity=".6">${trail}</g>
    <g stroke="#d3a366" stroke-width="${3.5 * k}">${trail}</g>
    <g stroke="#ffdfa1" stroke-width="${1.7 * k}" stroke-dasharray="${3 * k} ${3 * k}">${trail}</g></g>`);
  if (castle) {
    for (const x of [73, 127]) for (const z of [21, 50]) chunks.push(use('tower', x, z, 1.3));
    for (const [i, x] of [82, 100, 118].entries())
      if (n.breaches.includes(i))
        chunks.push(`<path d="M${x - 3} 50h6" stroke="#e5c074" stroke-width="2.6"/>`);
    if (zone === 'pursuit') {
      chunks.push(
        use('house', 38, 130, 1),
        use('tower', 65, 115, 1.45),
        use('house', 93, 105, 1.4),
        use('house', 94, 79, 1),
      );
      chunks.push(
        '<path d="M89 97l8 8m-8 0 8-8" stroke="#431d14" stroke-width="1.2"/><path d="M19 140q-10 2-12-3h14ZM14 127v10m-1-8-4 7h4Z" fill="#fff1ce" stroke="#463743" stroke-width=".6"/>',
      );
    }
    for (const [x, z] of [
      [79, 26],
      [79, 38],
      [121, 29],
    ].slice(0, n.upgrades))
      chunks.push(use('house', x, z, 1.2));
    chunks.push(use('tower', 95, 23, 1.3), use('tower', 105, 23, 1.3), use('tower', 100, 24, 1.9));
  } else if (index) {
    const [, , , , boss, town, , rescue] = frontLayout(index);
    for (const p of [town, rescue])
      for (const dir of [-1, 1]) chunks.push(use('house', p.x + 10 * dir, p.z, 1.15));
    chunks.push(use('ruin', boss.x - 13, boss.z, 1.3), use('ruin', boss.x + 13, boss.z, 1.3));
  } else if (zone === 'dragon') {
    for (const dir of [-1, 1])
      chunks.push(`<g transform="translate(100 19) scale(${dir} 1)" stroke="#341932" stroke-width="1">
      <path d="M0 6 14-7 27 1 43-2 31 16 26 9 15 13 14 7 3 10Z" fill="#cb4d2e"/>
      <path d="M14-7 31 16M14-7 26 9M14-7 15 13M14-7 3 10" fill="none"/>
      <path d="M0 12 3 10 5 0 9-5 2-3 0-5" fill="#501f2f"/><path d="M1 3 4 1 3 4H1Z" fill="#ffda59" stroke="none"/></g>`);
  } else {
    for (const x of [91, 109])
      chunks.push(use(zone === 'mage' || zone === 'engineer' ? 'tower' : 'ruin', x, 27, 1.7));
  }
  const labels = captions[zone].map(([x, y, name]) => `<text x="${x}" y="${y}">${name}</text>`).join('');
  const ring = [0, 45, 90, 135, 180, 225, 270, 315]
    .map(
      (a) =>
        `<g transform="rotate(${a}) scale(${a % 90 ? 0.58 : 1})"><path d="M-4 0 0-19 4 0" fill="#ffe1a3"/><path d="M0-19V0H4Z" fill="#9a713b"/></g>`,
    )
    .join('');
  return `<svg class="parchment" viewBox="0 0 ${w} ${h}" aria-hidden="true">${stamps(zone)}${chunks.join('')}
    <g text-anchor="middle" fill="#fff1ce" stroke="#112230" stroke-width="${k * 2.7}" paint-order="stroke" font-size="${k * 11}" font-family="Georgia,serif" font-weight="bold">${labels}</g>
    <g transform="translate(${k * 28} ${k * 33}) scale(${k})" stroke="#122731" stroke-width=".8"><circle r="13" fill="#263e4d" stroke="#d8ae6a"/>${ring}<circle r="2" fill="#ffe7a4"/><text y="-20" text-anchor="middle" fill="#fff1ce" font-size="10">С</text></g>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round" pointer-events="none">
      <polyline data-route stroke="#123b3b" stroke-width="${k * 4}" opacity=".86"/>
      <polyline data-route stroke="#82ffe2" stroke-width="${k * 2.4}" stroke-dasharray="${k * 4} ${k * 5}"/>
    </g></svg>`;
}
