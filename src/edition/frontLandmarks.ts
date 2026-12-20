import { homestead, ferryLanding } from './kingdomBuildings';
import type { Group } from 'three';
import type { Point } from '../core/kingdom';
import { fronts, landing, regionNumber, type North } from '../core/north';
import { parts } from '../core/forging';
import { bake, box, glow, group, rock, rod, taper } from './geometry';

const timber = '#743e2d',
  brass = '#e69e4b',
  steel = '#3b3f53';
const { sin, cos, PI } = Math;

function hive(p: Group) {
  taper(p, timber, 0, 0.24, 0, 0.68, 0.68, 0.46);
  for (let i = 0; i < 5; i++) {
    const radius = 0.56 - 0.017 * i * i;
    taper(p, i % 2 ? '#e79c36' : '#ffd36e', 0, 0.52 + i * 0.23, 0, radius, radius - 0.05, 0.26, 10);
  }
  box(p, '#321c29', 0, 0.64, 0.56, 0.27, 0.15, 0.06);
}

function valve(p: Group) {
  rod(p, brass, [0, 0, -0.7], [0, 0, 0.21], 0.12);
  for (let i = 0; i < 8; i++) {
    const angle = (i * PI) / 4;
    const a = [cos(angle), sin(angle), 0];
    rod(p, '#c5462e', a, [cos(angle + PI / 4), sin(angle + PI / 4), 0], 0.118);
    if (i % 2 === 0) rod(p, brass, [0, 0, 0], a, 0.061);
  }
  rock(p, brass, 0, 0, 0.18, 0.23, 0.23, 0.18);
}

function glass(p: Group) {
  taper(p, brass, 0, 0, 0, 0.76, 0.76, 0.33, 12);
  taper(p, '!#8cffff', 0, 0.19, 0, 0.62, 0.62, 0.075, 12);
  glow(p, '#64d6ff', 0, 0.27, 0, 2.1, 0.65);
  return p;
}

// The missing parts reappear on the villagers' equipment when the parcel is returned.
export function frontLandmarks(
  parent: Group,
  n: North,
  points: Point[],
  height: (x: number, z: number) => number,
) {
  const index = regionNumber(n.zone),
    f = fronts[index - 1],
    done = n.flags.includes(n.zone + '-help-done');
  const paint = parts[f.seal][2];
  const fixed = group(parent),
    moving: ((time: number) => void)[] = [];
  const place = (point: Point, dx: number, dz: number) => {
    const x = point.x + dx,
      z = point.z + dz;
    return group(fixed, x, height(x, z), z);
  };
  const entry = landing(n.zone);
  const post = place(entry, -4, -1.7);
  taper(post, timber, 0, 1.46, 0, 0.22, 0.16, 3.8, 7);
  for (const [i, direction] of [1, -1].entries()) {
    const arm = group(post, 0.51 * direction, 2.95 - i * 0.71, 0.19);
    arm.rotation.z = direction * 0.12;
    box(arm, timber, 0, 0, 0, 2.15, 0.55, 0.18);
    box(arm, paint, 0.55 * direction, 0, 0.12, 0.34, 0.34, 0.06).rotation.z = PI / 4;
    box(arm, brass, -0.41 * direction, 0, 0.12, 0.74, 0.08, 0.07);
  }
  rock(post, '!' + paint, 0, 3.72, 0, 0.26, 0.56, 0.26, true);
  for (let i = 0; i < 5; i++) {
    const marker = place(points[i], -4.9, -2.5);
    const clear = n.wins.includes(n.zone + '_' + (i + 1));
    taper(marker, steel, 0, 0.07, 0, 0.84, 0.59, 1.2, 6);
    taper(marker, brass, 0, 0.76, 0, 0.61, 0.66, 0.23, 6);
    rod(marker, timber, [0, 0.7, 0], [0, 4.7, 0], 0.083);
    rod(marker, brass, [-0.95, 4.21, 0], [0.95, 4.21, 0], 0.064);
    box(marker, clear ? '#164d69' : '#78293a', 0, 3.11, 0, 1.49, 2.13, 0.09);
    rock(marker, clear ? '#90ffd6' : paint, 0, 3.09, 0.075, 0.46, 0.74, 0.083, true);
    if (!clear) box(marker, '#4e1f31', 0, 3.08, 0.16, 0.19, 0.56, 0.06).rotation.z = -0.42;
  }
  const village = points[5],
    parcel = points[6];
  if (index === 4) {
    const landing = place(entry, -5.7, 2);
    landing.position.y = 0.23;
    landing.rotation.y = -PI / 2;
    moving.push(ferryLanding(landing, -0.32));
    const pier = place(points[7], 0.9, -4.75);
    pier.position.y = 0.24;
    pier.rotation.y = PI;
    moving.push(ferryLanding(pier, -0.28));
  }
  homestead(place(village, -4, -5));
  homestead(place(points[7], -4, index === 4 ? -2.4 : -5));
  const here = place(village, 4.6, -2.1);
  const missing = n.flags.includes(n.zone + '-help') && !n.flags.includes(n.zone + '-help-got');
  const cargo = place(parcel, 0, 0);
  if (index === 1) {
    for (const x of [-1, 1])
      for (const z of [0.1, 2.23]) taper(here, timber, x * 1.31, -0.42, z, 0.14, 0.14, 1.5);
    here.position.y += 0.36;
    for (let i = 0; i < 6; i++)
      rod(
        here,
        i % 2 ? timber : '#b55c35',
        [-2 + i * 0.14, -0.27, i * 0.47],
        [2 - i * 0.13, -0.27, i * 0.47],
        0.26,
      );
    hive(here);
    for (const side of [-1, 1]) {
      if (done) hive(group(here, side * 1.22, 0, 0.93));
      if (missing) hive(group(cargo, side * 0.63, 0, 0));
    }
    const swarm = Array.from({ length: 8 }, (_, i) => {
      const bee = group(parent);
      rock(bee, '!#ffbb36', 0, 0, 0, 0.093, 0.076, 0.073);
      rock(bee, '!#fff4bf', 0, 0.09, 0, 0.055, 0.026, 0.13);
      bake(bee);
      return (t: number) =>
        bee.position.set(
          here.position.x + sin(2.1 * t + i * 2.9) * 1.8,
          here.position.y + 1.6 + 0.53 * cos(i + 3.1 * t),
          here.position.z + 1.5 * cos(t + i),
        );
    });
    moving.push(...swarm);
  } else if (index === 2) {
    for (const side of [-1, 1]) {
      const x = side * 1.2;
      taper(here, steel, x, 1.91, 0, 0.91, 0.7, 5.25);
      for (const y of [0.5, 2.7, 4.44]) taper(here, brass, x, y, 0, 0.94, 0.94, 0.22);
      taper(here, '!#ff5e20', x, 4.59, 0, 0.6, 0.6, 0.1);
      glow(here, '#ff632b', x, 4.62, 0, 3.85, 0.85);
      rod(here, '#993e26', [x, 1.65, 0.3], [0, 1.65, 1.45], 0.39);
    }
    if (done) valve(group(here, 0, 1.65, 1.79));
    if (missing) valve(group(cargo, 0, 1.07, 0));
  } else if (index === 3) {
    for (const x of [-1.4, 1.4]) rod(here, timber, [x, -0.3, 1], [0, 2.87, 0], 0.15);
    rod(here, timber, [0, -0.3, -1.4], [0, 2.87, 0], 0.15);
    const tube = group(here, 0, 3.4, 0);
    tube.rotation.set(0.82, 0.83, 0, 'YXZ');
    taper(tube, '#203865', 0, 0, 0, 0.29, 0.72, 4.45, 12);
    for (const y of [-2, -0.44, 1.98]) taper(tube, brass, 0, y, 0, 0.61 + 0.1 * y, 0.61 + 0.1 * y, 0.21, 12);
    if (done) glass(group(tube, 0, 2.23, 0));
    if (missing) glass(group(cargo, 0, 0.94, 0)).rotation.x = 1.03;
  } else {
    const mast = done ? here : cargo;
    taper(here, timber, 0, 2.84, 0, 0.33, 0.15, 6.65, 7);
    for (const side of [-1, 1]) rod(here, brass, [side * 2.43, -0.11, 0], [0, 5.21, 0], 0.053);
    if (missing) taper(cargo, timber, 0, 0.86, 0, 0.18, 0.11, 2.05);
    if (done || missing) {
      const flag = group(parent, mast.position.x, mast.position.y + (done ? 5.4 : 1.55), mast.position.z);
      for (let j = 0; j < 8; j++) {
        const segment = group(flag, 0.31 * j, 0, 0);
        box(segment, j === 3 || j === 4 ? '#ffe199' : '#0d9eb1', 0.16, 0, 0, 0.37, 1.38 - 0.086 * j, 0.063);
        bake(segment);
        moving.push((t) => {
          segment.position.z = j * 0.041 * sin(3 * t - 0.58 * j);
        });
      }
    }
  }
  bake(fixed);
  return (time: number) => {
    for (const tick of moving) tick(time);
  };
}
