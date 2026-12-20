import type { Group } from 'three';
import { distance, obstacles, places, region, roads, type Point } from '../core/kingdom';
import { bake, box, glow, group, rock, rod, taper } from './geometry';
import { trailDistance, trailSegments } from './kingdomGround';
import { groundHeight, streamX } from './kingdomHeight';
import { randomSequence } from './scenery';

const timber = '#62362c',
  plank = '#b86737',
  cut = '#edb76b',
  cord = '#dca870';
const iron = '#323044',
  steel = '#69758a',
  brass = '#ffc45c',
  snow = '#def6fd';
const sides = [-1, 1];

function waypost(p: Group) {
  taper(p, timber, 0, 1.08, 0, 0.145, 0.105, 2.64, 6);
  taper(p, iron, 0, 0.22, 0, 0.22, 0.18, 0.63, 6);
  for (const s of sides) {
    const arrow = group(p, 0, 1.35 + s * 0.245, 0.15);
    arrow.rotation.z = s * 0.09;
    const paint = s === 1 ? '#21857f' : '#a43b30';
    box(arrow, paint, 0.21 * s, 0, 0, 1.52, 0.37, 0.15);
    box(arrow, paint, 0.96 * s, 0, 0, 0.27, 0.27, 0.14).rotation.z = Math.PI / 4;
    box(arrow, '#ffe4ab', 0.56 * s, 0, 0.08, 0.39, 0.055, 0.03);
    box(arrow, '#ffe4ab', 0.76 * s, 0, 0.08, 0.14, 0.14, 0.03).rotation.z = Math.PI / 4;
    rock(arrow, brass, 0, 0, 0.09, 0.059, 0.059, 0.06);
  }
  box(p, timber, -0.31, 2.29, 0, 1.45, 0.12, 0.14);
  rod(p, timber, [0, 1.83, 0], [-0.52, 2.27, 0], 0.06);
  rod(p, iron, [-0.84, 2.32, 0], [-0.84, 2.09, 0], 0.042);
  taper(p, iron, -0.84, 2.07, 0, 0.26, 0.07, 0.18, 5);
  taper(p, '!#ffdc69', -0.84, 1.8, 0, 0.16, 0.19, 0.36, 5);
  taper(p, iron, -0.84, 1.57, 0, 0.12, 0.21, 0.11, 5);
  glow(p, '#ff962e', -0.84, 1.81, 0.13, 1.96, 0.56);
}

function fence(p: Group) {
  const c = Math.cos(p.rotation.y),
    s = Math.sin(p.rotation.y);
  let prev = 0;
  for (const x of [-1.76, 0, 1.76]) {
    const y = groundHeight(p.position.x + c * x, p.position.z - s * x) - p.position.y;
    const post = group(p, x, y, 0);
    post.rotation.z = x * 0.055;
    box(post, timber, 0, 0.46, 0, 0.2, 1.36, 0.19);
    box(post, cut, 0, 1.15, 0, 0.2, 0.04, 0.19);
    if (x >= 0) {
      const fall = y - prev;
      for (const h of [0.36, 0.86]) {
        const rail = box(
          p,
          h < 0.5 ? '#884831' : plank,
          x - 0.88,
          prev + fall / 2 + h,
          0.1,
          Math.hypot(fall, 1.76) + 0.26,
          0.16,
          0.1,
        );
        rail.rotation.z = Math.atan2(fall, 1.76);
      }
    }
    prev = y;
  }
  const wheel = group(p, 0.27, 0.49, 0.44);
  wheel.rotation.x = -0.35;
  for (let i = 0; i < 8; i++) {
    const spoke = group(wheel);
    spoke.rotation.z = (i * Math.PI) / 4;
    box(spoke, cut, 0, 0.25, 0, 0.065, 0.5, 0.07);
    box(spoke, timber, 0, 0.5, 0, 0.44, 0.106, 0.15);
  }
  taper(wheel, iron, 0, 0, 0.04, 0.13, 0.13, 0.27).rotation.x = Math.PI / 2;
}

function lumber(p: Group) {
  for (const [x, y] of [
    [-0.8, 0.15],
    [-0.37, 0.15],
    [0.06, 0.15],
    [-0.58, 0.51],
    [-0.15, 0.51],
    [-0.37, 0.87],
  ]) {
    rod(p, timber, [x, y, -0.62], [x, y, 0.67], 0.226);
    rod(p, cut, [x, y, 0.63], [x, y, 0.68], 0.18);
  }
  taper(p, timber, 0.87, 0.18, 0.13, 0.47, 0.36, 0.81, 7);
  taper(p, cut, 0.87, 0.59, 0.13, 0.32, 0.32, 0.04, 7);
  rod(p, plank, [0.82, 0.72, 0.13], [1.31, 1.36, 0.18], 0.056);
  box(p, steel, 0.83, 0.76, 0.13, 0.4, 0.3, 0.14).rotation.z = -0.49;
}

function cairn(p: Group) {
  for (let i = 0; i < 3; i++) {
    const stone = group(p, 0.06 * i, i * 0.37, 0);
    stone.rotation.y = 1.8 * i;
    const size = 0.85 - i * 0.16;
    rock(stone, i === 1 ? '#6880a2' : '#384567', 0, 0.06, 0, size, 0.43, size * 0.83);
    rock(stone, snow, 0, 0.29, 0, size * 0.93, 0.22, size * 0.81);
  }
  const staff = group(p, 0.13, 0.97, 0);
  staff.rotation.z = 0.14;
  taper(staff, timber, 0, 0.6, 0, 0.07, 0.055, 1.64, 5);
  taper(staff, '#ed4531', 0.51, 1.02, 0, 0.39, 0, 1.1, 4).rotation.z = -1.65;
  box(staff, brass, 0.2, 1.01, 0, 0.1, 0.59, 0.29);
  rock(staff, brass, 0, 1.45, 0, 0.106, 0.165, 0.106, true);
}

function stores(p: Group) {
  for (const x of [-0.96, 0.96])
    for (const z of [-0.45, 0.45]) taper(p, timber, x, -0.05, z, 0.15, 0.13, 0.85, 6);
  for (let i = -3; i <= 3; i++)
    box(p, i % 2 ? '#855239' : plank, i * 0.36, 0.37, 0, 0.34, 0.15, 1.4 - i * 0.04);
  for (const s of sides) {
    const crate = group(p, 0.56 * s, 0.85 - 0.041 * s, -0.06 * s);
    crate.rotation.y = s * 0.19;
    crate.scale.setScalar(s === 1 ? 0.82 : 1);
    box(crate, timber, 0, 0, 0, 0.92, 0.86, 0.88);
    for (const side of sides) {
      box(crate, '#cd8550', side * 0.41, 0, 0, 0.12, 0.94, 0.96);
      box(crate, '#ad6140', 0, side * 0.39, 0.44, 0.88, 0.12, 0.08);
    }
    box(crate, cut, 0, 0.44, 0, 0.1, 0.06, 1.12).rotation.y = -0.72 * s;
    box(crate, plank, 0, 0, 0.46, 0.1, 1.04, 0.09).rotation.z = s * 0.8;
  }
}

function brazier(p: Group) {
  for (const i of [0, 1, 2]) {
    const leg = group(p);
    leg.rotation.y = (i * 2 * Math.PI) / 3;
    rod(leg, iron, [0, -0.39, 0.54], [0, 0.99, 0.2], 0.092);
  }
  taper(p, iron, 0, 1, 0, 0.22, 0.57, 0.39);
  taper(p, brass, 0, 1.21, 0, 0.59, 0.59, 0.08);
  taper(p, '!#f75019', 0, 1.36, 0, 0.43, 0.23, 0.26);
  for (const i of [-1, 0, 1])
    rock(p, '!#ffcd49', i * 0.22, 1.44, i * 0.12, 0.2, i ? 0.31 : 0.54, 0.2, true).rotation.z = -0.29;
  glow(p, '#ff7828', 0, 1.56, 0.22, 2.68, 0.64);
}

function catchRack(p: Group) {
  for (const s of sides) {
    taper(p, timber, s * 1.07, 0.59, 0, 0.106, 0.093, 1.98, 6);
    taper(p, cord, s * 1.07, 1.28, 0, 0.124, 0.124, 0.22, 6);
    rod(p, cord, [s * 1.07, 1.28, 0], [0, 1.09, 0], 0.038);
  }
  for (let i = -2; i <= 2; i++) {
    const fish = group(p, i * 0.35, 0.67 + 0.062 * Math.abs(i), 0);
    taper(fish, '#dc754c', 0, 0.33, 0, 0.042, 0.16, 0.19, 4);
    rock(fish, i % 2 ? '#80bec0' : '#ede1c5', 0, 0, 0, 0.14, 0.32, 0.115);
    rock(fish, iron, 0, -0.13, 0.096, 0.034, 0.034, 0.03, true);
  }
}

function salvage(p: Group) {
  const cask = group(p, -0.61, 0, -0.09);
  taper(cask, plank, 0, 0.34, 0, 0.39, 0.5, 0.8);
  taper(cask, plank, 0, 0.9, 0, 0.5, 0.4, 0.34);
  for (const y of [0.18, 0.86]) taper(cask, iron, 0, y, 0, 0.49, 0.49, 0.09);
  taper(cask, cut, 0, 1.07, 0, 0.34, 0.34, 0.025);
  const hook = group(p, 0.35, 0.02, 0.31);
  hook.rotation.z = 0.45;
  hook.rotation.x = -0.25;
  rod(hook, iron, [0, -0.05, 0], [0, 1.68, 0], 0.1);
  box(hook, plank, 0, 1.27, 0, 1.2, 0.17, 0.16);
  for (const s of sides) {
    rod(hook, iron, [0, 0, 0], [0.56 * s, 0.48, 0], 0.088);
    taper(hook, steel, s * 0.58, 0.56, 0, 0.18, 0, 0.38, 4).rotation.z = -s * 0.46;
  }
  taper(hook, brass, 0, 1.68, 0, 0.21, 0.21, 0.1).rotation.x = Math.PI / 2;
  taper(hook, iron, 0, 1.68, 0, 0.12, 0.12, 0.12).rotation.x = Math.PI / 2;
}

export function kingdomVerge(parent: Group) {
  type Prop = (p: Group) => void;
  const patches = new Map<number, Group>();
  const trails = trailSegments;
  const occupied: (Point & { build?: Prop })[] = Object.values(places);
  const random = randomSequence(21569);
  function place(x: number, z: number, angle: number, build: Prop) {
    const key = Math.floor(z / 32) * 8 + Math.floor(x / 32);
    if (!patches.has(key)) patches.set(key, group(parent));
    const p = group(patches.get(key)!, x, groundHeight(x, z), z);
    p.rotation.y = angle;
    if (build === lumber || build === stores || build === salvage || build === catchRack) {
      // Rest wide bases against both local slopes, while keeping wayposts vertical.
      const c = Math.cos(angle),
        s = Math.sin(angle);
      const across = groundHeight(x + c, z - s) - groundHeight(x - c, z + s);
      const along = groundHeight(x + s, z + c) - groundHeight(x - s, z - c);
      p.rotation.set(-Math.atan2(along, 2), angle, Math.atan2(across, 2), 'YXZ');
    }
    build(p);
    occupied.push({ x, z, build });
  }
  place(21.3, 135.7, -0.17, waypost);
  place(21.7, 126.2, 0.23, fence);
  place(16.9, 125.8, 0.19, lumber);
  place(7.5, 129.5, -0.68, fence);
  const sets = [
    [fence, lumber, waypost],
    [brazier, stores, waypost],
    [cairn, lumber, brazier, cairn],
    [catchRack, stores, waypost, salvage],
  ];
  for (const road of roads) {
    for (let j = 1; j < road.length; j++) {
      const a = road[j - 1],
        b = road[j];
      const length = distance(a, b),
        count = Math.round(length / 13);
      const dx = (b.x - a.x) / length,
        dz = (b.z - a.z) / length;
      for (let i = 0; i < count; i++) {
        const along = (length * (i + 0.38 + random() * 0.24)) / count;
        const offset = (random() < 0.5 ? -1 : 1) * (3.15 + random() * 0.45);
        for (const side of [offset, -offset]) {
          const x = a.x + along * dx - side * dz,
            z = a.z + along * dz + side * dx;
          if (z > 88 && Math.abs(x - streamX(z)) < 3.7) continue;
          const point = { x, z };
          if (occupied.some((o) => distance(point, o) < 5.2)) continue;
          if (obstacles.some((o) => distance(point, o) < o.r + 2.3)) continue;
          if (trailDistance(x, z, trails) < 2.85) continue;
          const set = sets[region(point) - 1];
          const fresh = set.filter(
            (prop) => !occupied.some((o) => o.build === prop && distance(point, o) < 16),
          );
          const choices = fresh.length ? fresh : set;
          const build = choices[Math.floor(random() * choices.length)];
          const angle = build === fence ? Math.atan2(-dz, dx) : (random() - 0.5) * 0.79;
          place(x, z, angle, build);
          break;
        }
      }
    }
  }
  for (const patch of patches.values()) bake(patch);
}
