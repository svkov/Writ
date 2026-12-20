import type { Group, Scene } from 'three';
import { bake, box, glow, group, rock, rod, taper } from './geometry';
import { pine, randomSequence, shadow } from './scenery';

const oak = '#6f3928',
  brass = '#eca645',
  dark = '#271e33',
  cloth = '#16746e';
const ember = '!#ffe099';
function lantern(parent: Group, x: number, y: number, z: number) {
  const piece = group(parent, x, y, z);
  taper(piece, brass, 0, 9, 0, 10, 4, 7, 5);
  taper(piece, dark, 0, -9, 0, 7, 9, 4, 5);
  taper(piece, ember, 0, 0, 0, 7, 8, 15, 5);
  glow(piece, '#ff962c', 0, 0, 9, 84, 0.79);
}

function barrel(parent: Group, x: number, z: number) {
  const b = group(parent, x, 0, z);
  taper(b, oak, 0, 20, 0, 16, 16, 39, 10);
  for (const y of [5, 29, 38]) taper(b, '#3a3644', 0, y, 0, 17, 17, 4, 10);
  taper(b, '#a35f28', 0, 40, 0, 14, 14, 1, 10);
}

function wheel(parent: Group, x: number) {
  const hub = group(parent, x, 24, 30);
  for (let i = 0; i < 10; i++) {
    const s = group(hub);
    s.rotation.z = (i * Math.PI) / 5;
    box(s, oak, 0, 12, 0, 3, 21, 3);
    box(s, dark, 0, 24, 0, 16, 6, 8);
    box(s, '#a0562b', 0, 23, 3, 16, 4, 4);
  }
  rock(hub, brass, 0, 0, 5, 7, 7, 6);
}

function wagon(parent: Group) {
  const cart = group(parent, 263, 0, -199);
  cart.rotation.y = -0.29;
  box(cart, dark, 0, 32, 0, 142, 17, 67);
  for (const x of [-60, 60]) {
    rod(cart, oak, [x, 30, 26], [x, 127, 26], 5);
    lantern(cart, x, 91, 40);
    wheel(cart, x * 0.77);
  }
  for (let i = -4; i <= 4; i++) {
    const c = i % 2 ? '#f4cc8b' : '#a0344a';
    const x = i * 17;
    box(cart, c, x, 127, -19, 17.1, 6, 52).rotation.x = -0.55;
    box(cart, c, x, 124, 30, 17.1, 7, 72).rotation.x = 0.49;
    box(cart, c, x, 101, 60, 17, 15, 3);
    taper(cart, c, x, 94, 60, 8.5, 0, 12, 4).rotation.z = Math.PI;
    const hue = ['#19727a', '#643973', '#a54842'][(i + 4) % 3];
    for (let j = 0; j < 3; j++) {
      if (j === 2 && i % 2) continue;
      const bottle = group(cart, i * 12.5, 52 + 6 * j, 23 - j * 13);
      rock(bottle, hue, 0, 0, 0, 7, 10, 7);
      taper(bottle, brass, 0, 10, 0, 3, 3, 5);
    }
  }
  box(cart, oak, 0, 43, 0, 155, 6, 80);
  box(cart, '#9c2940', 0, 36, 39, 47, 21, 4);
  box(cart, brass, 0, 35, 42, 12, 12, 2).rotation.z = Math.PI / 4;
  barrel(cart, -93, 26);
  barrel(cart, 89, 29);
}

function tent(parent: Group) {
  const canvas = group(parent, -265, 0, -175);
  canvas.rotation.y = 0.28;
  for (const s of [-1, 1]) {
    const side = group(canvas, s * 45, 70, 0);
    side.rotation.z = s * 0.57;
    box(side, cloth, 0, 0, 0, 5, 175, 130);
    for (const z of [-62, 33, 61]) box(side, brass, 0, 0, z, 7, 175, 4);
    rod(canvas, oak, [s * 90, 2, 67], [-s * 9, 162, 67], 4);
    rod(canvas, '#d6a674', [s * 56, 55, 55], [s * 120, 2, 77], 1.4);
    rod(canvas, oak, [s * 120, 0, 77], [s * 123, 14, 77], 3);
  }
  rod(canvas, oak, [0, 143, -78], [0, 143, 78], 4);
  const door = taper(canvas, '#102034', 0, 69, 33, 125, 0, 145, 4);
  door.rotation.y = Math.PI * 0.25;
  door.scale.z *= 0.31;
  lantern(canvas, -44, 64, 71);
  barrel(canvas, 75, 79);
  box(canvas, '#ba6b42', 1, 4, 56, 83, 6, 18);
  const anvil = group(canvas, -41, 0, 105);
  taper(anvil, oak, 0, 18, 0, 25, 21, 35, 7);
  taper(anvil, dark, 0, 38, 0, 16, 10, 12, 7);
  box(anvil, '#676687', 0, 48, 0, 47, 9, 22);
  taper(anvil, '#abbdce', 30, 49, 0, 8, 0, 18, 6).rotation.z = -Math.PI / 2;
  box(anvil, '#373240', -5, 57, 0, 10, 9, 18);
  rod(anvil, '#b38042', [0, 56, 0], [24, 56, 8], 2.4);
}

export function furnishings(scene: Scene) {
  const props = group(scene);
  tent(props);
  wagon(props);
  const rng = randomSequence(8249);
  for (const sign of [-1, 1]) {
    const rack = group(props, sign * 121, 0, -210);
    rod(rack, oak, [0, 0, 0], [0, 132, 0], 4);
    rock(rack, brass, 0, 138, 0, 6, 12, 6, true);
    for (const direction of [-1, 1]) {
      const dx = sign * direction * 26;
      rod(rack, oak, [0, 121, 0], [dx, 121, 0], 2);
      lantern(rack, dx, 107, 0);
    }
    for (let i = 0; i < 18; i++) {
      const x = sign * (326 + rng() * 360);
      pine(props, x, -100, -240 - rng() * 120, 180 + rng() * 245, '#153248', '#235455');
    }
    const log = group(props, sign * 85, 16, 53);
    log.rotation.y = sign * 1.12;
    rod(log, oak, [-51, 0, 0], [51, 0, 0], 14);
    rod(log, '#be8450', [-52, 0, 0], [52, 0, 0], 10);
    for (const x of [-34, 34]) box(log, '#502e2e', x, -8, 0, 12, 15, 32);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI;
      const p = group(props, sign * (222 + Math.cos(a) * 38), 0, 205 + Math.sin(a) * 31);
      rock(p, '#20584b', 0, 10, 0, 8, 19, 6, true).rotation.z = sign * (rng() - 0.5);
      rock(p, i % 2 ? '#ffa64a' : '#efdca6', 0, 25, 0, 4, 5, 4, true);
    }
  }
  bake(props);
  return props;
}

export function trader(scene: Scene) {
  const base = group(scene);
  shadow(base, 39);
  const body = group(base);
  const head = group(body, 0, 74, 0);
  for (const s of [-1, 1]) {
    box(body, dark, s * 10, 8, 5, 14, 16, 24);
    rod(body, '#8e3154', [s * 17, 50, 0], [s * 24, 33, 12], 7);
    rock(body, dark, s * 24, 33, 13, 7, 7, 7);
    rock(head, '!#ffc566', s * 7, 0, 19, 2, 4, 2);
    taper(head, '#9e7a54', s * 7, 0, 18, 6, 6, 1, 8).rotation.x = Math.PI / 2;
    rock(head, '#fbf2cc', s * 6, -9, 21, 10, 4, 5, true).rotation.z = -s * 0.32;
  }
  taper(body, '#792f4e', 0, 33, 0, 24, 17, 45);
  taper(body, brass, 0, 19, 0, 25, 25, 3);
  taper(body, dark, 0, 35, 0, 22, 22, 6);
  box(body, brass, 0, 36, 23, 10, 9, 3);
  box(body, oak, 14, 30, 17, 18, 15, 10).rotation.z = 0.2;
  rock(head, dark, 0, 0, 0, 22, 22, 21);
  rock(head, '#e1bd89', 0, -15, 14, 14, 17, 9, true);
  rock(head, '#ba5342', 0, 14, -4, 25, 15, 25);
  taper(head, '#7e233e', 0, 9, 0, 24, 27, 6, 12);
  taper(head, brass, 0, 6, 0, 25, 25, 2, 12);
  rock(head, '#47f1e7', 0, 10, 25, 5, 8, 3, true);
  rock(head, '#4eaf9d', 13, 26, 0, 5, 16, 2, true).rotation.z = -0.42;
  bake(head);
  bake(body);
  return { base, body, head };
}
