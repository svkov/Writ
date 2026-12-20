import type { Group } from 'three';
import type { DiscoveryModel } from '../core/northDiscoveries';
import { parts, type Material } from '../core/forging';
import { bake, box, glow, group, rock, rod, taper } from './geometry';
import { buildLandmark } from './kingdomLandmarks';

const wood = '#8b4935',
  dark = '#4f3030',
  brass = '#e9aa4d',
  copper = '#be5933',
  iron = '#465468';
const { sin, cos, PI } = Math;

function wagon(p: Group, model: 'sledge' | 'herb' | 'wagon') {
  const sled = model === 'sledge';
  const base = group(p, 0, sled ? 0.38 : 0.73);
  if (!sled) base.rotation.x = 0.175;
  const stain = sled ? '#437798' : model === 'herb' ? '#799444' : '#9f3c34';
  for (const s of [-1, 1]) {
    if (sled) {
      box(base, wood, 0, -0.3, s * 0.83, 4.6, 0.24, 0.21);
      rod(base, brass, [2.2, -0.31, s * 0.83], [2.67, 0.24, s * 0.83], 0.12);
    } else {
      const wheel = group(p, s * 1.35, 0.76, -1.14);
      for (let i = 0; i < 10; i++) {
        const a = (i * PI) / 5;
        box(wheel, dark, 0.72 * cos(a), 0.72 * sin(a), 0, 0.19, 0.5, 0.18).rotation.z = a;
        rod(wheel, wood, [0, 0, 0], [0.69 * cos(a), 0.69 * sin(a), 0], 0.06);
      }
      rod(wheel, brass, [0, 0, -0.16], [0, 0, 0.2], 0.22);
      rod(base, wood, [1.52, 0, s * 0.65], [3.43, -0.44, s * 0.74], 0.1);
    }
    for (let i = 0; i < 3; i++) {
      box(base, stain, 0, 0.28 + i * 0.32, s * 1.02, 4.18, 0.29, 0.12);
      box(base, wood, 2 * s, 0.28 + i * 0.32, 0, 0.13, 0.29, 1.98);
    }
    for (const x of [-1.76, 0, 1.76]) box(base, brass, x, 0.57, s * 1.11, 0.12, 1.24, 0.12);
  }
  box(base, wood, 0, 0, 0, 4, 0.28, 2.1);
  if (model === 'herb') {
    for (const s of [-1, 1]) {
      const trunk = group(base, s, 1, 0);
      trunk.rotation.z = -s * 0.18;
      taper(trunk, wood, 0, 0.92, 0, 0.19, 0.12, 2.5);
      rock(trunk, '#568338', 0, 2.14, 0, 1.38, 1.12, 1.19);
      rock(trunk, '#90ad38', -0.24, 2.87, 0.12, 0.87, 0.79, 0.88);
      for (let i = 0; i < 6; i++)
        rock(trunk, '#ee5936', cos(i * 2.4), 2.26 + sin(i * 2) * 0.49, sin(i * 2.4), 0.18, 0.2, 0.17);
    }
  } else if (sled) {
    for (let i = -1; i <= 1; i++) {
      const load = group(base, i, 1.05, 0);
      box(load, '#ddbc8b', 0, 0, 0, 0.88, 0.92, 1.67);
      box(load, wood, 0, 0, 0, 0.12, 0.97, 1.72);
      box(load, '#f1e9d8', 0.22, 0.5, 0.1, 0.4, 0.06, 0.36);
      taper(load, copper, 0.22, 0.54, 0.1, 0.1, 0.1, 0.06);
    }
  } else {
    for (const s of [-1, 1])
      for (const x of [-1.78, 1.78]) box(base, dark, x, 1.73, s * 0.85, 0.15, 2.6, 0.15);
    box(base, brass, 0, 2.96, 0, 4.24, 0.12, 2.3);
    box(base, '#4e4050', 0, 3.2, 0, 4.4, 0.4, 2.38);
    box(base, '#602a48', 1.72, 1.17, 0.92, 1.31, 0.2, 1.47);
    box(base, '#602a48', 1.72, 0.47, 1.62, 1.31, 1.49, 0.14);
    box(base, brass, 1.72, 0.59, 1.7, 0.54, 0.54, 0.09).rotation.z = PI / 4;
  }
}

export function northernFind(p: Group, model: DiscoveryModel) {
  let animate: ((t: number) => void) | undefined;
  if (model === 'post') {
    taper(p, wood, 0, 1.14, 0, 0.29, 0.22, 2.77);
    box(p, '#1b5367', 0, 2.32, 0, 1.69, 1.34, 1.16);
    for (const s of [-1, 1]) box(p, copper, s * 0.49, 3.18, 0, 1.28, 0.2, 1.58).rotation.z = -s * 0.57;
    box(p, brass, 0, 2.49, 0.61, 1.26, 0.24, 0.08);
    box(p, dark, 0, 2.49, 0.66, 1.07, 0.14, 0.08);
    box(p, '#ffecbe', 0.06, 2.42, 0.84, 0.83, 0.07, 0.53).rotation.x = 0.31;
    for (const s of [-1, 1]) box(p, wood, s * 0.88, 1.23, 0, 1.93, 0.36, 0.19).rotation.z = s * 0.16;
    rod(p, brass, [-0.69, 2.8, 0], [-0.69, 4.81, 0], 0.05);
    const flag = group(p, -0.69, 4.8, 0);
    box(flag, '#167a90', 0.83, -0.44, 0, 1.66, 0.88, 0.07);
    box(flag, brass, 0.55, -0.44, 0.05, 0.38, 0.38, 0.08).rotation.z = PI / 4;
    bake(flag);
    animate = (t) => (flag.rotation.y = 0.23 * sin(t * 3.1));
  } else if (model === 'wagon' || model === 'herb' || model === 'sledge') wagon(p, model);
  else if (model === 'hammer') {
    rock(p, '#563947', 0, 0.12, 0, 2.5, 1.54, 1.93);
    for (const s of [-1, 1]) {
      const hammer = group(p, s, 1.03, 0);
      hammer.rotation.z = -s * 0.28;
      if (s > 0) hammer.scale.setScalar(0.68);
      box(hammer, iron, 0, 0.58, 0, 2.3, 1.2, 1.1);
      for (const x of [-0.79, 0.79]) box(hammer, brass, x, 0.58, 0, 0.22, 1.26, 1.19);
      taper(hammer, wood, 0, 2.57, 0, 0.26, 0.23, 3.4);
      for (const y of [1.32, 3.91, 4.13]) taper(hammer, copper, 0, y, 0, 0.3, 0.3, 0.18);
      box(hammer, '!#ff974a', 0, 0.58, 0.57, 0.44, 0.44, 0.07).rotation.z = PI / 4;
    }
  } else if (model === 'chimes') {
    for (const s of [-1, 1]) taper(p, wood, s * 2, 2, 0, 0.21, 0.17, 4.64);
    box(p, '#6291b5', 0, 4, 0, 4.99, 0.28, 0.36);
    box(p, '#e1faff', 0, 4.22, 0, 5, 0.2, 0.43);
    const bells = Array.from({ length: 7 }, (_, i) => {
      const b = group(p, (i - 3) * 0.51, 4, 0);
      const h = 1.1 + i * 0.28;
      taper(b, brass, 0, -0.34, 0, 0.05, 0.05, 0.66);
      taper(b, i % 2 ? '!#88dee6' : '#b8f5ff', 0, -0.55 - h / 2, 0, 0.03, 0.24, h, 5);
      taper(b, brass, 0, -0.61, 0, 0.25, 0.25, 0.18);
      bake(b);
      return b;
    });
    animate = (t) => bells.forEach((b, i) => (b.rotation.z = 0.052 * sin(t * 2.5 + i * 0.62)));
  } else if (model === 'beacon') {
    const tower = group(p);
    tower.rotation.z = -0.23;
    taper(tower, '#28566a', 0, 0.63, 0, 1.3, 1.12, 1.62);
    taper(tower, '#ffdfaf', 0, 1.38, 0, 1.19, 1.16, 0.22);
    taper(tower, copper, 0, 2.23, 0, 1.16, 0.47, 1.52);
    taper(tower, brass, 0, 3, 0, 0.71, 0.71, 0.19);
    taper(tower, '!#ffcc7b', 0, 3.51, 0, 0.41, 0.42, 0.87);
    taper(tower, '#386077', 0, 4.11, 0, 0.66, 0.08, 0.56);
    const flash = glow(tower, '#ffab45', 0, 3.52, 0, 6, 0.76);
    animate = (t) => (flash.material.opacity = 0.26 + 0.65 * sin(t * 1.6) ** 6);
  } else animate = buildLandmark(p, model, 3.05);
  bake(p);
  return animate;
}

export function supply(p: Group, material: Material) {
  const c = parts[material][2];
  if (material === 'silk' || material === 'plate') {
    box(p, wood, 0, 0.3, 0, 1.9, 0.65, 1.14);
    for (const s of [-1, 1]) {
      box(p, brass, 0.7 * s, 0.3, 0, 0.1, 0.7, 1.19);
      if (material === 'silk') {
        taper(p, c, s * 0.44, 1, 0, 0.32, 0.32, 0.83);
        for (const y of [0.68, 0.9, 1.38])
          taper(p, y === 0.9 ? '#de95cb' : brass, s * 0.44, y, 0, 0.4, 0.4, 0.09);
      }
    }
    if (material === 'plate')
      for (let i = 0; i < 4; i++)
        box(p, i % 2 ? c : '#84bed1', 0, 0.7 + i * 0.16, 0, 1.53, 0.14, 0.95).rotation.y = i * 0.16;
  } else if (material === 'pearl') {
    for (let i = -3; i <= 3; i++) {
      const petal = group(p);
      petal.rotation.z = i * 0.36;
      rock(petal, i % 2 ? '#b184be' : '#e2afbd', 0, 0.8, -0.4, 0.39, 0.91, 0.24);
    }
    rock(p, '#e7c4c2', 0, 0.14, 0, 1.34, 0.27, 0.87);
    rock(p, '!' + c, 0, 0.61, 0.12, 0.54, 0.54, 0.54);
  } else if (material === 'amber') {
    taper(p, wood, 0, 0.49, 0, 0.89, 0.73, 1.46, 7);
    taper(p, '#df9f54', 0, 1.2, 0, 0.63, 0.64, 0.06, 7);
    for (const s of [-1, 0, 1]) rock(p, '!' + c, s * 0.37, 0.89, 0.69, 0.17, s ? 0.26 : 0.48, 0.16, true);
  } else {
    for (let i = 0; i < 6; i++)
      rock(p, iron, 0.8 * cos(i * 1.05), 0.13, 0.53 * sin(i * 1.05), 0.39, 0.47, 0.42);
    for (const i of [-1, 0, 1]) {
      const jewel = material === 'jade' || material === 'ice' || material === 'ore';
      rock(
        p,
        jewel ? c : '#382e39',
        i * 0.43,
        0.56,
        0,
        0.44,
        jewel ? (i ? 0.68 : 1.16) : 0.65,
        0.43,
        jewel,
      ).rotation.z = -i * 0.5;
      if (!jewel) box(p, '!' + c, i * 0.44, 0.65, 0.31, 0.16, 0.56, 0.11).rotation.z = -i * 0.56 - 0.2;
    }
  }
  glow(p, c, 0, 0.9, 0, 3, 0.54);
  bake(p);
}
