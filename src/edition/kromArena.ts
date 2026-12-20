import * as T from 'three';
import { northNode } from '../core/northBattles';
import { bake, box, glow, group, rock, rod, taper } from './geometry';
import { dust, fire, pine as fir, randomSequence, spire } from './scenery';

const { sin, PI } = Math;
const basalt = '#353e56',
  slate = '#5c6b81',
  ashlar = '#7b8ba0',
  iron = '#282536';
const oak = '#60342b',
  pine = '#ad6744',
  brass = '#b47540',
  gold = '#e2b363',
  red = '#91243a';
const sides = [-1, 1];
const scenes = ['gate1', 'gate2', 'gate3', 'crypt', 'veir'] as const;
type Site = (typeof scenes)[number];
type Motion = (time: number) => void;

function pillar(p: T.Group, x: number, z: number, height: number, color = slate) {
  const block = group(p, x, 0, z);
  taper(block, color, 0, height / 2, 0, 37, 32, height);
  for (const [y, radius, h, c] of [
    [6, 51, 15, basalt],
    [20, 45, 17, color],
    [29, 42, 4, brass],
    [height - 21, 37, 6, brass],
    [height - 5, 43, 20, color],
    [height + 8, 48, 7, basalt],
  ] as const) {
    taper(block, c, 0, y, 0, radius, radius, h);
  }
  for (const s of sides) box(block, basalt, s * 14, height / 2, 31, 5, height - 76, 6);
}

function standard(p: T.Group, x: number, z: number, y: number, color: string) {
  const cloth = group(p, x, y, z);
  rod(cloth, gold, [-49, 0, 0], [49, 0, 0], 4);
  box(cloth, color, 0, -51, 0, 76, 101, 4);
  box(cloth, color, 0, -101, 0, 53.7, 53.7, 4).rotation.z = PI / 4;
  for (const s of sides) {
    box(cloth, brass, s * 31, -51, 3, 3, 99, 1);
    rock(cloth, gold, s * 14, -48, 4, 6, 25, 2, true).rotation.z = -s * 0.59;
    rock(cloth, brass, s * 46, 0, 0, 9, 10, 9, true);
  }
  rock(cloth, gold, 0, -66, 4, 10, 43, 3, true);
}

function masonry(p: T.Group, x: number, z: number, count: number, rows: number) {
  const wall = group(p, x, 0, z);
  box(wall, basalt, 0, rows * 24 - 4, -26, count * 78, rows * 48, 44);
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < count; j++) {
      const px = (j - (count - 1) / 2) * 78;
      box(wall, [slate, '#505b72', '#626e83'][(j + 2 * i) % 3], px, i * 48 + 22, 0, 76, 46, 16);
    }
  }
  box(wall, basalt, 0, 7, 9, count * 78 + 6, 18, 19);
  box(wall, ashlar, 0, rows * 48, -12, count * 78 + 6, 12, 72);
  for (let i = 0; i < count; i++) {
    const px = (i - (count - 1) / 2) * 78;
    box(wall, slate, px, rows * 48 + 20, -6, 39, 35, 46);
    box(wall, ashlar, px, rows * 48 + 39, -6, 44, 7, 48);
  }
}

function horizon(p: T.Group, rand: () => number) {
  for (let i = 0; i < 24; i++) {
    const x = i * 93 - 690;
    rock(p, '#5e718b', x, -152, -504, 247, 169 + rand() * 178, 153, true);
    rock(p, '#4b6a73', x, -166, -302, 162, 146 + rand() * 115, 111);
    if (i % 3 === 0 && Math.abs(x - 375) > 86)
      spire(p, x, -87, -192, 42, 90 + rand() * 95, slate, '#354064', true);
  }
}

function paving(p: T.Group, site: Site, rand: () => number) {
  const colors = {
    gate1: ['#665951', '#695b54', '#715f55'],
    gate2: ['#805341', '#805843', '#875843'],
    gate3: ['#45536a', '#4e596f', '#4c5369'],
    crypt: ['#24263f', '#302e49', '#2a2a46'],
    veir: ['#737184', '#736a79', '#696578'],
  }[site];
  const wood = site === 'gate2';
  const w = wood ? 224 : 112,
    d = wood ? 44 : 104;
  box(p, wood ? oak : basalt, 375, -56, 1800, 4300, 100, 4010);
  // Tall portrait windows expose the floor far beyond the last rank.
  for (let i = 0; i * d < 2780; i++) {
    for (let j = 0; j * w < 1900; j++) {
      const x = 375 + (j + (i % 2) * 0.5) * w - 940;
      const z = 5 + i * d;
      box(p, colors[Math.floor(rand() * 3)], x, -5.7 + rand() * 0.45, z, w - 1.6, 10, d - 2);
      if (wood && z < 1330)
        for (const side of sides) taper(p, oak, x + (w / 2 - 9) * side, -1, z, 2.4, 2.4, 2);
    }
  }
  if (wood)
    for (const x of [6, 744]) {
      box(p, oak, x, -0.4, 629, 50, 1, 1180);
      for (let i = 0; i < 20; i++) {
        box(p, iron, x, 0.18, 60 + i * 60, 50, 0.6, 13);
        for (const s of sides) taper(p, brass, x + s * 14, 0.6, 60 + i * 60, 3, 3, 0.6);
      }
    }
}

// All floor inlays are below the contact shadows at y = 1.5.
function medallion(p: T.Group, crypt: boolean) {
  const seal = group(p, 375, 0, 612);
  const metal = crypt ? '#677597' : '#ba9363';
  const stone = crypt ? '#343956' : '#57566f';
  const gem = crypt ? '#435375' : '#8f3847';
  for (const [j, r, c] of [
    [0, 193, metal],
    [1, 189, stone],
    [2, 163, metal],
    [3, 160, stone],
    [4, 72, metal],
    [5, 68, gem],
  ] as const)
    taper(seal, c, 0, 0.3 + j * 0.09, 0, r, r, 0.06, 24);
  for (let i = 0; i < 24; i++) {
    const ray = group(seal);
    ray.rotation.y = (i * PI) / 12;
    box(ray, metal, 0, 0.47, 176, i % 3 ? 5 : 12, 0.05, i % 3 ? 11 : 17);
    if (crypt && i % 4 === 0) {
      for (const s of sides) {
        box(ray, '#628ba7', s * 17, 0.76, 129, 4, 0.08, 72).rotation.y = -s * 0.52;
        box(ray, metal, s * 17, 0.76, 95, 4, 0.08, 72).rotation.y = s * 0.52;
      }
      rock(ray, '#608eaa', 0, 0.89, 112, 7, 0.04, 17, true);
    } else if (!crypt && i % 3 === 0) rock(ray, metal, 0, 0.76, 112, 14, 0.08, 41, true);
  }
  for (const s of sides) rock(seal, metal, s * 23, 0.98, -10, 8, 0.06, 32, true).rotation.y = -s * 0.49;
  rock(seal, metal, 0, 1.02, 6, 16, 0.09, 51, true);
}

function breach(p: T.Group, land: T.Group, ticks: Motion[], rand: () => number) {
  for (let i = 0; i < 5; i++) {
    const z = 82 - i * 22;
    box(p, i % 2 ? '#625959' : '#746a5d', 375, 5 + i * 10, z, 172, 10, 26);
    for (const s of sides) {
      fir(p, 375 + s * (137 + rand() * 43), -16, z - 106, 120 + rand() * 110, '#243b4c', '#37575c');
      rock(p, basalt, 375 + s * (82 + rand() * 22), 0, z, 33, 12 + i * 16, 31);
    }
  }
  spire(p, 362, -20, -83, 37, 97, slate, '#354064', true);
  for (const s of sides) {
    const side = group(p, 375, 0, 0);
    side.rotation.y = s * 0.055;
    masonry(side, s * 544, 116, 10, 4);
    pillar(side, s * 222, 145, s < 0 ? 153 : 182);
    standard(side, s * 342, 171, 126, s < 0 ? '#384f70' : red);
    for (let i = 0; i < 30; i++) {
      const r = 9 + rand() * 34;
      const x = s * (76 + rand() * 120);
      const h = (Math.abs(x) - 76) * rand() * 0.81;
      const stone = box(side, [slate, basalt, ashlar][i % 3], x, h, 94 + rand() * 72, r * 1.6, r, r * 1.14);
      stone.rotation.set(0.37 * rand(), rand() * 4, rand() - 0.5);
    }
    const timber = group(side, s * 107, 31, 188);
    timber.rotation.z = s < 0 ? -0.48 : 0.21;
    timber.rotation.y = s < 0 ? 0.27 : -0.63;
    box(timber, oak, 0, 0, 0, 144, 14, 16);
    box(timber, pine, 0, 6, 7, 144, 3, 4);
    for (const a of sides) box(timber, iron, 44 * a, 0, 0, 9, 18, 19);
    for (let i = 0; i < 70; i++) {
      const x = 375 + s * (342 + rand() * 174),
        z = 174 + rand() * 1130;
      const r = rand() * 32 + 6;
      if ((x > 5 && x < 745 && z < 1020) || Math.hypot(x - 375 - s * 470, z - (s === 1 ? 724 : 934)) < 71)
        continue;
      rock(p, i % 2 ? basalt : slate, x, 0, z, r * 1.6, r, r * 1.3);
    }
    const x = 375 + s * 153;
    ticks.push(fire(land, x, 0, 218, 0.67), fire(land, 375 + s * 470, 0, s === 1 ? 724 : 934, 0.95));
    for (let i = 0; i < 4; i++) {
      const cloud = group(land);
      rock(cloud, '#51414b', 0, 0, 0, 24, 18, 21);
      bake(cloud);
      const smoke = cloud.children.find((c): c is T.Mesh => c instanceof T.Mesh)!;
      const tint = (smoke.material as T.Material).clone();
      tint.transparent = true;
      tint.depthWrite = false;
      smoke.material = tint;
      ticks.push((t) => {
        const f = (t * 0.21 + i * 0.25) % 1;
        cloud.position.set(x + s * 36 * f + sin(i + f * 10) * 6, 44 + f * 124, 165);
        tint.opacity = 0.47 * sin(f * PI);
        cloud.scale.setScalar(0.43 + 1.24 * f);
      });
    }
  }
  for (let i = 0; i < 40; i++) {
    const x = 250 + rand() * 254,
      z = 145 + rand() * 122;
    const r = rand() * 8 + 2;
    rock(p, i % 2 ? basalt : slate, x, 0, z, r * 1.6, r, r);
  }
  // Shallow burn marks from the bombardment, flush with the paving.
  for (const [x, z, r] of [
    [420, 638, 98],
    [77, 327, 68],
    [672, 925, 52],
  ]) {
    const mark = group(p, x, 0, z);
    for (let i = 0; i < 3; i++) {
      const radius = r * (0.94 - i * 0.23);
      const plate = taper(
        mark,
        ['#554c49', '#473f40', '#403946'][i],
        0,
        0.08 + i * 0.1,
        0,
        radius,
        radius,
        0.06,
        8,
      );
      plate.scale.z *= 1.34;
      plate.rotation.y = rand() * 0.31;
    }
    for (let i = 0; i < 41; i++) {
      const a = i * 2.39,
        d = r * (0.45 + rand() * 0.95);
      const chip = rock(
        mark,
        i % 2 ? '#433d43' : '#796966',
        d * sin(a),
        0.48 + rand() * 0.46,
        d * Math.cos(a) * 1.24,
        2 + rand() * 6,
        0.11,
        3 + rand() * 15,
        true,
      );
      chip.rotation.y = a;
    }
  }
}

function tower(p: T.Group, land: T.Group, ticks: Motion[]) {
  masonry(p, 375, 32, 20, 1);
  const frame = group(p, 0, 0, 74);
  for (const s of sides) {
    const x = 375 + s * 143;
    box(frame, oak, x, 98, 117, 30, 198, 33);
    box(frame, pine, x, 98, 132, 19, 183, 6);
    for (const h of [13, 40, 148, 185]) box(frame, iron, x, h, 117, 38, 12, 39);
    rod(frame, oak, [x, 88, 117], [x - s * 94, 183, 117], 12);
    standard(p, 375 + s * 272, 170, 135, '#983841');
    for (let i = 0; i < 9; i++) {
      const post = 375 + s * 429,
        z = 112 + i * 130;
      box(p, oak, post, 42, z, 32, 94, 32);
      box(p, iron, post, 79, z, 38, 13, 38);
      if (i < 8) box(p, pine, post, 64, z + 65, 8, 17, 137);
      if (i === (s === 1 ? 4 : 7)) {
        const c = group(p, post + s * 74, 0, z - 27);
        taper(c, oak, 0, 44, 0, 31, 34, 88, 10);
        for (const y of [8, 42, 81]) taper(c, iron, 0, y, 0, 37, 37, 9, 10);
        for (let j = 0; j < 7; j++) {
          const end = [(j - 3) * 14, 132 + 8 * sin(j), j * 7];
          rod(c, pine, [(j - 3) * 6, 71, j * 3], end, 2.4);
          rock(c, ashlar, end[0], end[1], end[2], 6, 14, 5, true).rotation.z = (3 - j) * 0.12;
        }
      } else if (i % 3 === 1) {
        const c = group(p, post + s * 32, 0, z);
        c.rotation.y = -s * 0.25;
        box(c, oak, 0, 32, 0, 70, 64, 70);
        for (const a of sides) {
          box(c, pine, 0, 32 + 26 * a, 36, 72, 8, 6);
          box(c, pine, 31 * a, 32, 36, 8, 48, 6);
        }
        box(c, pine, 0, 32, 36, 6, 77, 5).rotation.z = 0.88;
      }
    }
    const brazier = 375 + s * 352;
    taper(p, iron, brazier, 11, 205, 16, 23, 20);
    taper(p, brass, brazier, 21, 205, 24, 24, 4);
    ticks.push(fire(land, brazier, 18, 205, 0.52));
  }
  box(frame, oak, 375, 191, 117, 350, 28, 37);
  box(frame, pine, 375, 201, 138, 363, 6, 7);
  const bell = group(land, 375, 175, 188);
  rod(bell, iron, [0, 0, 0], [0, -39, 0], 10);
  taper(bell, brass, 0, -72, 0, 55, 33, 78, 14);
  taper(bell, brass, 0, -29, 0, 33, 11, 15, 14);
  for (const [h, r] of [
    [-111, 62],
    [-97, 55],
    [-49, 42],
  ])
    taper(bell, gold, 0, h, 0, r, r - 2, 7, 14);
  rock(bell, gold, 0, -75, 46, 12, 24, 8, true);
  rock(bell, iron, 0, -121, 0, 16, 19, 16);
  bake(bell);
  ticks.push((t) => {
    bell.rotation.z = 0.16 * sin(t * 1.7);
  });
}

function gate(p: T.Group, land: T.Group, ticks: Motion[]) {
  masonry(p, 375, 70, 20, 6);
  for (const s of sides) spire(p, 375 + s * 234, 0, -94, 77, 265, slate, '#354064', true);
  box(p, '#1c1c31', 375, 91, 96, 274, 182, 32);
  for (let j = 0; j < 24; j++) box(p, j % 2 ? '#615459' : '#65575a', 375, 0, 134 + j * 50, 226, 0.23, 48);
  const grate = group(land, 375, 0, 133);
  for (let i = -5; i <= 5; i++) {
    const x = i * 24;
    box(grate, iron, x, 111, 0, 10, 180, 13);
    box(grate, '#73685f', x, 111, 8, 4, 174, 3);
    rock(grate, brass, x, 25, 0, 11, 26, 10, true);
  }
  for (const y of [45, 107, 169]) {
    box(grate, iron, 0, y, 12, 270, 16, 16);
    for (let i = -5; i <= 5; i++) rock(grate, gold, i * 24, y, 22, 4, 5, 4, true);
  }
  bake(grate);
  ticks.push((t) => {
    grate.position.y = 24 + 6 * sin(t * 0.97);
  });
  for (const s of sides) {
    const x = 375 + s * 178;
    pillar(p, x, 119, 244);
    standard(p, 375 + s * 354, 139, 145, red);
    for (let i = 0; i < 11; i++) {
      const z = 158 + i * 91;
      if (i % 2 === 0) pillar(p, 375 + s * 456, z, 145);
      box(p, basalt, 375 + s * 456, 42, z, 72, 84, 92);
    }
    const axle = 375 + s * 267;
    for (let j = 0; j < 12; j++) {
      const link = group(p, axle, 114 + j * 16, 136);
      link.rotation.y = j % 2 ? PI / 2 : 0;
      for (const a of sides) {
        box(link, iron, 6 * a, 0, 0, 5, 21, 5);
        box(link, iron, 0, a * 10, 0, 14, 5, 5);
      }
    }
    const windlass = group(land, axle, 69, 150);
    windlass.rotation.set(PI / 2, 0, 0, 'ZXY');
    taper(windlass, iron, 0, 0, 0, 49, 49, 26, 16);
    taper(windlass, brass, 0, 14, 0, 44, 44, 5, 16);
    taper(windlass, iron, 0, 18, 0, 38, 38, 5, 16);
    for (let i = 0; i < 12; i++) {
      const ray = group(windlass);
      ray.rotation.y = (i * PI) / 6;
      box(ray, brass, 0, 0, 50, 12, 24, 16);
      if (i % 2) box(ray, brass, 0, 22, 17, 7, 5, 34);
    }
    taper(windlass, gold, 0, 29, 0, 14, 12, 13, 6);
    bake(windlass);
    ticks.push((t) => {
      windlass.rotation.z = s * 0.1 * sin(t * 0.97);
    });
    ticks.push(fire(land, x, 0, 189, 0.54));
    const rail = 375 + s * 116;
    for (let j = 0; j < 14; j++) {
      box(p, iron, rail, -0.12, 151 + j * 82, 18, 0.91, 81);
      for (const d of sides) taper(p, brass, rail, 0.42, 151 + j * 82 + d * 31, 3, 3, 0.4);
    }
  }
}

function shrine(p: T.Group, land: T.Group, ticks: Motion[]) {
  const jade = '!#80f4ec';
  box(p, '#26243c', 375, 480, -21, 2440, 990, 66);
  for (const s of sides) {
    box(p, basalt, 375 + s * 262, 413, 26, 34, 486, 26);
    rock(p, slate, 375 + s * 262, 296, 49, 39, 91, 12, true);
    rock(p, jade, 375 + s * 262, 296, 62, 7, 32, 5, true);
    glow(p, '#66c7ff', 375 + s * 262, 296, 78, 144, 0.54);
  }
  for (let i = 0; i < 10; i++) {
    const arch = group(p, 375, 57, 51 - i * 4);
    arch.rotation.z = ((i - 4.5) * PI) / 10;
    box(arch, i % 2 ? basalt : slate, 0, 165, 0, 50, 34, 41);
    rock(arch, jade, 0, 165, 24, 5, 13, 6, true);
  }
  for (const s of sides) {
    for (let i = 0; i < 5; i++) {
      const x = 375 + s * (159 + i * 136);
      pillar(p, x, 92, 226, '#494968');
      if (i > 0) {
        const c = group(p, x - s * 65, 0, 95);
        box(c, iron, 0, 72, 0, 78, 144, 63);
        box(c, '#494862', 0, 72, 34, 68, 132, 9);
        rock(c, basalt, 0, 88, 45, 34, 52, 15, true);
        rock(c, jade, 0, 88, 57, 6, 15, 4, true);
        glow(c, '#5e93ff', 0, 88, 76, 71, 0.52);
      }
    }
    for (let i = 0; i < 7; i++) {
      const x = 375 + s * 435,
        z = 200 + 154 * i;
      if (i % 2 === 0) pillar(p, x, z, 183, '#4e4b71');
      else {
        const grave = group(p, x, 0, z);
        box(grave, basalt, 0, 18, 0, 108, 38, 172);
        box(grave, slate, 0, 39, 0, 113, 9, 180);
        box(grave, '#353857', 0, 45, 0, 93, 7, 158);
        rock(grave, '#97acc3', 0, 48, 0, 27, 6, 61, true);
        rock(grave, basalt, 0, 51, 0, 19, 6, 44, true);
      }
    }
    const x = 375 + s * 151;
    taper(p, slate, x, 23, 190, 20, 13, 50);
    taper(p, brass, x, 47, 190, 12, 27, 14);
    const flame = group(land, x, 54, 190);
    for (const a of [-1, 0, 1]) {
      rock(flame, a ? '!#2794cb' : jade, a * 10, 17, a ? -4 : 7, 11, a ? 26 : 38, 11, true).rotation.z =
        a * -0.36;
    }
    bake(flame);
    const mist = glow(flame, '#47def9', 0, 21, 20, 150, 0.75);
    ticks.push((t) => {
      flame.scale.y = 0.94 + 0.15 * sin(t * 3 + s);
      mist.material.opacity = 0.62 + 0.13 * sin(t * 3 + s);
    });
  }
  for (let i = 0; i < 4; i++)
    box(p, i % 2 ? basalt : slate, 375, 5 + i * 10, 137 - i * 9, 237 - i * 18, 10, 109);
  // An empty crown at the base of Oren's sword echoes the vision in the tomb.
  rock(p, '#527aa4', 375, 84, 132, 16, 45, 12, true);
  rock(p, jade, 375, 86, 143, 7, 39, 7, true);
  box(p, gold, 375, 121, 142, 76, 8, 15);
  rod(p, brass, [375, 120, 142], [375, 149, 142], 6);
  rock(p, gold, 375, 150, 142, 10, 11, 10, true);
  taper(p, brass, 375, 49, 155, 28, 30, 17);
  for (let i = 0; i < 8; i++) {
    const tooth = group(p, 375, 0, 155);
    tooth.rotation.y = (i * PI) / 4;
    rock(tooth, gold, 0, 58, 27, 10, 16, 7, true);
  }
  glow(p, '#5ed2ff', 375, 100, 153, 165, 0.56);
  medallion(p, true);
}

function court(p: T.Group, land: T.Group, ticks: Motion[]) {
  box(p, basalt, 375, 186, 0, 1910, 375, 90);
  masonry(p, 375, -56, 16, 8);
  standard(p, 375, 63, 315, red);
  box(p, '#732037', 375, 0.06, 1400, 224, 0.13, 2860);
  for (const s of sides) {
    for (const offset of [91, 103])
      box(p, brass, 375 + s * offset, 0.19, 1400, offset === 91 ? 3 : 6, 0.07, 2860);
    for (let i = 0; i < 36; i++) rock(p, gold, 375 + s * 91, 0.21, i * 75, 6, 0.035, 15, true);
    for (let i = 0; i < 4; i++) {
      const x = 375 + s * (160 + 162 * i);
      pillar(p, x, 77, 290);
      standard(p, x, 125, 174, red);
      const window = group(p, x + s * 81, 0, 48);
      for (let j = -1; j <= 1; j++) {
        const h = j ? 168 : 200;
        box(window, '!#ffc577', j * 24, h / 2 + 13, 0, 17, h, 4);
        rock(window, '!#ffdd9b', j * 24, h + 13, 0, 8, 18, 3, true);
      }
      glow(window, '#ffb468', 0, 105, 19, 170, 0.32);
    }
    for (let i = 0; i < 6; i++) {
      const x = 375 + s * 454,
        z = 172 + i * 185;
      if (i % 2 === 1) pillar(p, x, z, 180);
      else {
        taper(p, basalt, x, 18, z, 36, 49, 40);
        taper(p, brass, x, 37, z, 50, 50, 5);
        rock(p, '#295051', x, 89, z, 57, 94, 58);
        rock(p, '#396663', x, 124, z, 45, 96, 47);
      }
    }
    ticks.push(fire(land, 375 + s * 189, 0, 185, 0.54));
    const rand = randomSequence(145 + s);
    for (let i = 0; i < 5; i++) {
      const petal = group(land);
      for (let j = 0; j < 5; j++) {
        const x = 375 + s * (200 + rand() * 224),
          z = 170 + rand() * 972;
        rock(petal, '#bb4252', x, rand() * 56, z, 4, 2, 3, true);
        rock(p, '#a53753', x, 0.19, z - 31, 3, 0.12, 6, true).rotation.y = rand() * PI;
      }
      bake(petal);
      ticks.push((t) => {
        const f = (t * 0.15 + 0.2 * i) % 1;
        petal.position.set(33 * sin(f * PI * 2 + i), 96 - f * 133, f * 90);
        petal.rotation.y = s * 0.033 * sin(f * PI * 2 + i);
        petal.scale.y = sin(PI * f);
      });
    }
  }
  for (let i = 0; i < 6; i++) {
    box(p, i % 2 ? slate : ashlar, 375, 4 + i * 8, 103, 278 - 18 * i, 8, 209 - i * 28);
    box(p, '#8c263a', 375, 5 + i * 8, 106, 108, 8, 210 - i * 28);
  }
  const throne = group(p, 375, 49, 110);
  throne.scale.y = 0.69;
  box(throne, oak, 0, 53, 0, 84, 108, 24);
  box(throne, red, 0, 60, 15, 68, 91, 10);
  box(throne, brass, 0, 16, 20, 99, 30, 51);
  box(throne, red, 0, 29, 29, 83, 10, 45);
  for (const s of sides) {
    box(throne, gold, s * 43, 70, 7, 9, 131, 16);
    box(throne, brass, s * 45, 25, 34, 13, 43, 48);
    rock(throne, gold, s * 45, 44, 51, 11, 17, 13, true);
    rock(throne, gold, s * 44, 137, 8, 11, 19, 9, true);
  }
  rock(throne, brass, 0, 107, 10, 50, 46, 19, true);
  rock(throne, gold, 0, 111, 28, 14, 31, 9, true);
  medallion(p, false);
}

// Fade the paving beneath the side galleries and the rear wall without another shadow pass.
function shadeEdges(layer: T.Group) {
  for (const child of layer.children) {
    if (!(child instanceof T.Mesh) || !(child.material instanceof T.MeshStandardMaterial)) continue;
    const { position, color } = child.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      if (position.getY(i) > 1.4) continue;
      const z = position.getZ(i),
        x = Math.abs(position.getX(i) - 375);
      const light =
        0.44 + 0.56 * T.MathUtils.smoothstep(z, 110, 360) * (1 - T.MathUtils.smoothstep(x, 240, 480));
      color.setXYZ(i, color.getX(i) * light, color.getY(i) * light, color.getZ(i) * (0.22 + 0.78 * light));
    }
  }
}

export function kromArena(scene: T.Scene, levelId: number) {
  const site = scenes.find((id) => northNode(id)?.levelId === levelId);
  if (!site) return;
  const rand = randomSequence(levelId * 1027);
  const land = group(scene),
    masonryLayer = group(land);
  const ticks: Motion[] = [];
  const indoor = site === 'crypt';
  const sky = indoor ? '#292a45' : '#8faab9';
  scene.background = new T.Color(sky);
  scene.fog = new T.Fog(sky, 4680, 5310);
  paving(masonryLayer, site, rand);
  if (!indoor) horizon(masonryLayer, rand);
  switch (site) {
    case 'gate1':
      breach(masonryLayer, land, ticks, rand);
      break;
    case 'gate2':
      tower(masonryLayer, land, ticks);
      break;
    case 'gate3':
      gate(masonryLayer, land, ticks);
      break;
    case 'crypt':
      shrine(masonryLayer, land, ticks);
      break;
    case 'veir':
      court(masonryLayer, land, ticks);
      break;
  }
  bake(masonryLayer);
  shadeEdges(masonryLayer);
  const motes = dust(land, 1430, 184, 76, indoor ? '#75eaf1' : '#ffd780');
  return {
    land,
    animate(t: number) {
      for (const tick of ticks) tick(t);
      motes.position.set(375 + 18 * sin(t * 1.3), -48 + 31 * sin(t * 0.96), 220);
    },
  };
}
