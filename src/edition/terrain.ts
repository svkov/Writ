import * as T from 'three';
import type { BiomeId } from '../render/battleBackground';
import { bake, box, glow, group, rock, rod, taper } from './geometry';
import { dust, fire, pine, randomSequence, spire } from './scenery';

const palettes: Record<BiomeId, string[]> = {
  meadow: ['#315b50', '#396952', '#52764c', '#8ab763', '#f4e486', '#234945', '#30675b', '#acbdcc'],
  dark_forest: ['#233e48', '#284952', '#335056', '#58ad91', '#98ffda', '#17283e', '#194748', '#536189'],
  swamp: ['#38433c', '#4f5c46', '#4c5648', '#91aa50', '#c0fb81', '#203a32', '#415637', '#789285'],
  ruins: ['#604d45', '#77665a', '#847161', '#bf9a6a', '#ffca62', '#543944', '#af5645', '#c59685'],
  fortress: ['#363a4a', '#454857', '#504f60', '#887193', '#ff9e56', '#222434', '#32344e', '#676789'],
  cave: ['#262538', '#302e48', '#3c3651', '#655593', '#8bfbff', '#272539', '#25759e', '#375269'],
  frost: ['#688195', '#8098a9', '#7793a9', '#b6d5e0', '#e4faff', '#264961', '#b2d8ea', '#95bdd9'],
  glacier: ['#294460', '#325774', '#35627c', '#88cde2', '#8af6ff', '#222e51', '#4489af', '#437f9c'],
  ice_palace: ['#3b3e60', '#4b5574', '#4a4d6c', '#bbc6ec', '#a8f4ff', '#25294e', '#91bde6', '#5574a4'],
  volcano: ['#422935', '#55323c', '#4c3441', '#932e26', '#ff8a30', '#2a1c30', '#934429', '#c65747'],
};

function lavaPools(floor: T.Group, rand: () => number) {
  // Keep molten rock at the foot of the cliffs, outside the formation and target markers.
  const pools = [
    [-33, 387, 70, 127],
    [-52, 813, 85, 185],
    [795, 495, 82, 166],
    [778, 1026, 60, 127],
    [465, 1260, 174, 108],
  ];
  return pools.map(([x, z, width, depth]) => {
    const basin = group(floor, x, 0, z);
    const crust = '#301e2b';
    const bed = taper(basin, crust, 0, -2, 0, width * 1.18, width, 5, 9);
    bed.scale.z *= depth / width;
    for (let i = 0; i < 3; i++) {
      const radius = width * [0.94, 0.75, 0.52][i];
      const lava = taper(basin, ['!#902b22', '!#d4411d', '!#ff7626'][i], 0, i * 0.6, 0, radius, radius, 2, 8);
      lava.scale.z *= depth / width;
    }
    for (let i = 0; i < 19; i++) {
      const angle = (i * Math.PI * 2) / 19;
      const r = 0.64 + rand() * 0.38;
      const size = 10 + rand() * 20;
      const stone = rock(
        basin,
        i % 3 ? crust : '#583039',
        Math.cos(angle) * width * r,
        0,
        Math.sin(angle) * depth * r,
        size,
        size * (0.25 + rand() * 0.6),
        size * 1.18,
      );
      stone.rotation.y = angle;
      // The rear rank's rings reach x = 48. Reserve a margin for the rotated stones.
      if (x < 0) stone.position.x = Math.min(stone.position.x, 40 - x - size * 1.18);
    }
    for (let i = 0; i < 9; i++) {
      const size = 4 + rand() * 14;
      rock(
        basin,
        i % 3 ? '#51222a' : '!#ffb442',
        (rand() - 0.5) * width,
        2,
        (rand() - 0.5) * depth,
        size,
        1 + rand() * 4,
        size * 0.7,
      );
    }
    return glow(basin, '#ff5313', 0, 18, 19, 208, 0.46);
  });
}

export function landscape(scene: T.Scene, biome: BiomeId, seed: number) {
  const rand = randomSequence(seed);
  const [base, a, b, leaf, shimmer, bark, tip, sky] = palettes[biome];
  const land = group(scene);
  scene.background = new T.Color(sky);
  scene.fog = new T.Fog(sky, 4810, 5800);
  const palace = biome === 'ice_palace';
  const winter = palace || biome === 'glacier' || biome === 'frost';
  const lush = ['meadow', 'dark_forest', 'swamp', 'frost'].includes(biome);
  const stone = palace || biome === 'fortress' || biome === 'ruins';
  const cave = biome === 'cave' || biome === 'glacier';
  const floor = group(land);
  // Tall viewports place the last party member beyond the decorated part of the arena.
  box(floor, base, 375, -29, 2000, 3600, 51, 4410);
  const surface = group(floor, 380, 0, 650);
  const patchCount = 195;
  for (let i = 0; i < patchCount; i++) {
    const x = rand() * 1700 - 850,
      z = rand() * 1700 - 800;
    const c = i % 4 === 0 ? a : i % 4 === 1 ? b : base;
    if (stone) {
      const col = i % 15,
        row = Math.floor(i / 15);
      box(surface, c, (col - 7) * 96 + (row % 2) * 47, -5 + rand(), (row - 6) * 117, 93, 7, 114);
    } else {
      // Separate overlapping colours in depth without exposing dark, sloping sides.
      const y = -3 + ((i + rand() * 0.5) * 2.5) / patchCount;
      const radius = 38 + rand() * 76;
      const patch = taper(surface, c, x, y, z, radius, radius, 0.002, 7);
      patch.rotation.y = rand() * 6.28;
      patch.scale.z *= 1.28;
    }
  }
  const dais = group(floor, 354, 0, 610);
  // The highest inlay (8 units) must sit below contact shadows at 1.5 and target rings at 2.
  dais.scale.y = 0.15;
  const slab = winter ? '#456581' : stone ? '#65606c' : lush ? '#647664' : '#483b4c';
  const trim = winter ? '#bdddea' : stone ? '#b1996c' : lush ? '#a59f6b' : '#89615e';
  // Worn stone circle and a compass inlay mark the centre of the arena.
  for (let i = 0; i < 36; i++) {
    const section = group(dais);
    section.rotation.y = (i * Math.PI) / 18;
    const distance = 225 + rand() * 5;
    const block = box(section, i % 4 === 0 ? a : slab, 0, -3.3 + rand(), distance, 37, 8, 32);
    block.rotation.y = rand() * 0.1 - 0.05;
    box(section, trim, 0, 1.8, distance, 1.8, 1, 16);
    if (i % 3 === 0) {
      rock(section, trim, 0, 1, distance - 18, 8, 2, 21, true);
      box(section, slab, 0, -2, distance + 36, 21, 6, 25).rotation.y = 0.785;
    }
  }
  taper(dais, slab, 0, -2, 0, 97, 96, 6, 16);
  taper(dais, trim, 0, 1.3, 0, 82, 82, 1, 16);
  taper(dais, base, 0, 2, 0, 79, 79, 1, 16);
  for (let i = 0; i < 8; i++) {
    const spoke = group(dais);
    spoke.rotation.y = (i * Math.PI) / 4;
    rock(spoke, trim, 0, 3, i % 2 ? 34 : 52, 9, 1.6, i % 2 ? 26 : 47, true);
  }
  taper(dais, slab, 0, 4, 0, 19, 18, 3);
  rock(dais, trim, 0, 6, 0, 10, 2, 14, true);
  for (let i = 0; i < 34; i++) {
    const x = -940 + i * 82;
    rock(floor, bark, x, -137 + rand() * 62, -361 - rand() * 211, 225, 230 + rand() * 215, 177, true);
    if (lush) {
      pine(floor, x, -54, -110 - rand() * 200, 190 + rand() * 175, bark, tip);
      pine(floor, x, -19, rand() * 127 - 60, 112 + rand() * 102, bark, tip);
    } else if (stone) {
      if (i % 4 === 0) spire(floor, x, -22, -161, 46, 129 + rand() * 170, bark, palace ? '#73bad4' : '#722e48', true);
      box(floor, a, x, -10, -20, 82, 179, 73);
      for (const s of [-1, 1]) box(floor, b, x + s * 20, 94, -20, 22, 32, 74);
    }
  }
  const campX = [190, 560];
  const campZ = 158;
  for (let i = 0; i < 170; i++) {
    let z = i < 60 ? rand() * 199 - 72 : rand() * 1580;
    const x = i < 60 ? -530 + rand() * 1860 : (i % 2 ? -1 : 1) * (450 + rand() * 330) + 375;
    if (campX.some((cx) => Math.abs(cx - x) < 115)) {
      z = Math.min(z, campZ - (cave || biome === 'volcano' ? 120 : 70));
    }
    if (cave || biome === 'volcano') {
      rock(floor, bark, x, 0, z, 85, rand() * 191, 87);
      if (i % 3 === 0) {
        const sp = rock(floor, tip, x, 32, z, 28, rand() * 141, 29, true);
        sp.rotation.z = rand() - 0.5;
        rock(floor, '!' + shimmer, x, 35, z + 25, 8, 38, 12, true);
        if (i % 12 === 0) glow(floor, shimmer, x, 52, z + 39, 144, 0.57);
      }
    } else {
      rock(floor, i % 3 === 0 ? b : bark, x, -10, z, 45, 20 + rand() * 37, 34);
      if (lush && i % 4 === 0) pine(floor, x, 0, z, 110 + rand() * 143, bark, tip);
      if (palace && i % 6 === 0) {
        taper(floor, '#26365f', x, 47, z, 23, 18, 106, 6);
        for (const y of [16, 95]) taper(floor, '#b39b74', x, y, z, 24, 24, 6, 6);
        rock(floor, tip, x, 115, z, 15, 44, 15, true);
        rock(floor, '!' + shimmer, x, 104, z + 10, 5, 23, 6, true);
      } else if (stone && i % 6 === 0) {
        taper(floor, '#727080', x, 48, z, 26, 22, 112, 7);
        box(floor, '#8e8a94', x, 107, z, 50, 14, 54);
      }
    }
  }
  for (let i = 0; i < 415; i++) {
    const x = rand() * 1230 - 230,
      z = rand() * 1450;
    if (Math.hypot(x - 354, z - 610) < 250) continue;
    const inFormation = x > 30 && x < 780 && z > 210 && (x < 260 || z < 930);
    const nearFire = campX.some((cx) => Math.hypot(cx - x, campZ - z) < 53);
    // Sample sizes before omitting clutter so later details (including lava) keep the same seed.
    if (lush || biome === 'ruins') {
      const length = (rand() * 10 + 6) * (x < 0 || x > 760 || z < 220 ? 2 : 1);
      if (inFormation || nearFire) continue;
      for (let j = -1; j < 2; j++) {
        taper(floor, i % 2 ? leaf : a, x + 3 * j, length * 0.4, z, 3, 0, length, 3).rotation.z = -j * 0.45;
      }
      if (i % 6 === 0) rock(floor, '!' + shimmer, x + 2, length, z, 3, 4, 3);
    } else {
      const width = rand() * 10,
        height = rand() * 6,
        depth = rand() * 8;
      if (inFormation || nearFire) continue;
      rock(floor, a, x, 0, z, width, height, depth);
    }
  }
  const embers = biome === 'volcano' ? lavaPools(floor, rand) : [];
  for (const x of [14, 736]) {
    const post = group(floor, x, 0, 290);
    post.scale.x = 0.8;
    rod(post, '#483145', [0, 0, -6], [0, 145, -6], 4);
    rock(post, '#ffd688', 0, 148, -6, 7, 16, 7, true);
    rod(post, '#c7a364', [-37, 133, 0], [37, 133, 0], 3);
    const color = x < 200 ? '#164d78' : '#992f36';
    box(post, color, 0, 91, 0, 53, 78, 3);
    box(post, color, 0, 54, 0, 37, 37, 3).rotation.z = 0.785;
    rock(post, '#efca72', 0, 86, 3, 12, 28, 2, true);
    rock(post, color, 0, 86, 4, 6, 16, 2, true);
  }
  bake(floor);
  const mote = dust(land, 1500, 455, winter ? 156 : 71, shimmer);
  const flames = campX.map((x) => fire(land, x, 0, campZ, 0.65));
  return {
    land,
    animate(t: number) {
      flames.forEach((f, i) => f(t + i));
      embers.forEach((light, i) => {
        light.material.opacity = 0.46 + 0.07 * Math.sin(t * 1.6 + i * 2);
      });
      mote.position.set(346 + Math.sin(t) * 26, -42 + Math.sin(t * 1.6) * 11, 860);
    },
  };
}
