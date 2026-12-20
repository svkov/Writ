import type { Group } from 'three';
import { stashes } from '../core/roadsideLoot';
import { bake, box, glow, group, rock, rod, taper } from './geometry';
import { groundHeight } from './kingdomHeight';

const brass = '#efad45',
  wood = '#663631',
  light = '!#ffde69';
function purse(p: Group) {
  rock(p, '#af5c2c', 0, 0.49, 0, 0.72, 0.79, 0.62);
  taper(p, '#cf8543', 0, 1.26, 0, 0.21, 0.48, 0.49, 7);
  taper(p, brass, 0, 1.12, 0, 0.37, 0.34, 0.17, 8);
  rod(p, '#f7d180', [0.24, 1.08, 0], [0.54, 0.71, 0.23], 0.05);
  rock(p, light, 0, 0.54, 0.59, 0.22, 0.32, 0.07, true);
}

function chest(p: Group) {
  box(p, wood, 0, 0.27, 0, 1.82, 0.93, 1.13);
  for (let i = 0; i < 3; i++) box(p, '#9d4e28', 0, 0.09 + i * 0.24, 0.57, 1.8, 0.205, 0.08);
  const lid = group(p, 0, 0.76, -0.56);
  box(lid, '#71322c', 0, 0.15, 0.56, 1.89, 0.34, 1.16);
  box(lid, '#b9592d', 0, 0.36, 0.56, 1.82, 0.2, 0.91);
  for (const x of [-0.69, 0.69]) {
    box(p, brass, x, 0.29, 0, 0.16, 0.94, 1.24);
    box(lid, brass, x, 0.21, 0.55, 0.17, 0.55, 1.17);
  }
  box(lid, brass, 0, 0, 1.18, 0.42, 0.48, 0.13);
  box(p, light, 0, 0.74, 0, 1.79, 0.06, 1.14);
  rock(lid, '!#96ffe3', 0, 0.03, 1.27, 0.14, 0.21, 0.08, true);
  bake(lid);
  return lid;
}

function tent(p: Group) {
  box(p, '#493338', 0, 0.02, 0, 3.04, 0.27, 2.52);
  taper(p, '#301f2a', 0, 1, 0, 1.32, 0.07, 2.16, 4).scale.z = 1.95;
  for (const side of [-1, 1]) {
    const slope = group(p, 0.77 * side, 0.95, 0);
    slope.rotation.z = side * 0.62;
    box(slope, '#276174', 0, 0, 0, 0.18, 2.93, 2.83);
    for (const z of [-1.34, 1.34]) box(slope, '#f9ba6c', 0, 0, z, 0.23, 2.92, 0.22);
    rod(p, '#f3d09a', [0, 2.18, 1.36], [side * 1.52, -0.08, 1.72], 0.034);
    box(p, wood, side * 1.52, 0.12, 1.72, 0.14, 0.53, 0.14);
  }
  box(p, wood, 0, 2.17, 0, 0.19, 0.16, 3.22);
  rod(p, wood, [0, 1.8, 0], [0, 2.93, 0], 0.06);
  box(p, '#e55735', 0.37, 2.67, 0, 0.73, 0.39, 0.09);
  box(p, brass, 0.12, 2.67, 0, 0.11, 0.4, 0.1);
  const bag = group(p, 0.24, 0.17, 1.21);
  bag.scale.setScalar(0.65);
  purse(bag);
}

export function kingdomLoot(parent: Group) {
  const chests = stashes.map((s) => {
    const { x, z, kind } = s;
    const base = group(parent, x, groundHeight(x, z), z);
    const model = group(base);
    const dx = groundHeight(x + 1, z) - groundHeight(x - 1, z);
    const dz = groundHeight(x, z + 1) - groundHeight(x, z - 1);
    model.rotation.set(-Math.atan2(dz, 2), 0, Math.atan2(dx, 2));
    const prop = group(model);
    prop.rotation.y = Math.sin(x) * 0.37;
    const lid = kind === 'chest' ? chest(prop) : undefined;
    if (kind === 'tent') tent(prop);
    if (kind === 'purse') purse(prop);
    bake(model);
    const shine = group(base);
    for (const angle of [0, Math.PI / 2])
      rock(shine, light, 0, 0, 0, 0.09, 0.42, 0.09, true).rotation.z = angle;
    const lamp = glow(shine, '#ffb427', 0, 0, 0, 2.6);
    bake(shine);
    return { base, model, shine, lamp, lid, s, openedAt: undefined as number | undefined, seen: false };
  });
  return (time: number, opened: string[]) => {
    for (const chest of chests) {
      const { base, model, shine, lamp, lid, s } = chest;
      if (!opened.includes(s.id)) chest.openedAt = undefined;
      else if (time === 0 || !chest.seen) chest.openedAt = -Infinity;
      else chest.openedAt ??= time;
      chest.seen = true;
      const progress = chest.openedAt === undefined ? 0 : Math.min(1, (time - chest.openedAt) * 1.5);
      base.visible = progress < 1;
      if (!base.visible) continue;
      const wave = Math.sin(time * 2.7 + s.x);
      shine.position.y = (s.kind === 'tent' ? 3.74 : 2) + 0.15 * wave + progress * 1.5;
      shine.rotation.z = 0.28 * wave + progress * 3.1;
      lamp.material.opacity = (0.62 + 0.27 * wave) * (1 - progress);
      shine.scale.setScalar(1 - progress);
      model.scale.setScalar(Math.min(1, (1 - progress) * 1.7));
      if (lid) lid.rotation.x = -1.24 * Math.min(1, progress * 3);
    }
  };
}
