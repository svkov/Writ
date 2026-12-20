import type { Group } from 'three';
import { bake, box, group, glow, rock, rod, taper } from './geometry';
import { fire } from './scenery';

const timber = '#693829',
  trim = '#c6783f',
  brass = '#efb95f';
const iron = '#281f34',
  linen = '#fbe5b1',
  ember = '!#ffdb68';

function barrel(p: Group, x: number, z: number) {
  taper(p, timber, x, 0.43, z, 0.4, 0.4, 0.84, 9);
  for (const h of [0.14, 0.69]) taper(p, iron, x, h, z, 0.42, 0.42, 0.1, 9);
  taper(p, trim, x, 0.86, z, 0.35, 0.35, 0.05, 9);
}

function light(p: Group, x: number, y: number, z: number) {
  const post = group(p, x, 0, z);
  taper(post, timber, 0, y * 0.5, 0, 0.09, 0.07, y, 5);
  taper(post, iron, 0, y, 0, 0.16, 0.23, 0.15, 5);
  taper(post, ember, 0, y + 0.29, 0, 0.19, 0.16, 0.46, 5);
  taper(post, iron, 0, y + 0.63, 0, 0.29, 0.01, 0.31, 5);
  glow(post, '#ffb02e', 0, y + 0.28, 0.16, 2.4, 0.62);
}

export function homestead(p: Group) {
  const home = group(p, -0.5, 0, -0.76);
  home.rotation.y = 0.16;
  const wall = '#dba969',
    tile = '#983c33';
  box(home, wall, 0, 1.08, 0, 3.98, 2.2, 3.25);
  box(home, '#604045', 0, 0.18, 0, 4.2, 0.47, 3.42);
  for (const x of [-1.9, -0.56, 0.56, 1.9]) box(home, timber, x, 1.22, 0, 0.17, 2.38, 3.4);
  for (const z of [-1.63, 1.63]) box(home, timber, 0, 2.03, z, 4.21, 0.22, 0.14);
  const gable = box(home, wall, 0, 2.16, 0, 2.52, 2.52, 3.21);
  gable.rotation.z = Math.PI / 4;
  rock(home, timber, 0, 2.76, 1.68, 0.41, 0.41, 0.11, true);
  rock(home, ember, 0, 2.76, 1.77, 0.25, 0.25, 0.09, true);
  for (const side of [-1, 1]) {
    const roof = group(home, side * 1.12, 2.92, 0);
    roof.rotation.z = -side * 0.69;
    box(roof, timber, 0, -0.11, 0, 3.23, 0.27, 4.13);
    for (let i = -2; i <= 2; i++)
      box(roof, i % 2 ? tile : '#af4331', i * 0.61, 0.08, 0, 0.68, 0.24, 4.04).rotation.z = side * 0.07;
    box(home, timber, 1.25 * side, 1.33, 1.68, 0.91, 1.06, 0.14);
    box(home, ember, 1.25 * side, 1.33, 1.78, 0.72, 0.88, 0.08);
    box(home, timber, 1.25 * side, 1.33, 1.86, 0.09, 0.88, 0.06);
    box(home, timber, 1.25 * side, 1.33, 1.86, 0.72, 0.08, 0.06);
    glow(home, '#ffae22', 1.25 * side, 1.33, 1.9, 3.7, 0.35);
  }
  box(home, timber, 0, 3.98, 0, 0.27, 0.27, 4.23).rotation.z = Math.PI / 4;
  box(home, timber, 0, 1, 1.7, 1.13, 1.93, 0.12);
  box(home, trim, 0, 1, 1.82, 0.86, 1.66, 0.12);
  box(home, timber, 0, 1.15, 1.91, 0.67, 0.11, 0.06);
  box(home, brass, 0.24, 1, 1.93, 0.12, 0.12, 0.1);
  box(home, '#54344a', 0, 0.13, 1.99, 1.34, 0.26, 0.55);
  box(home, '#665566', -1.11, 3.75, -0.88, 0.58, 1.86, 0.56);
  box(home, '#473c52', -1.11, 4.51, -0.88, 0.77, 0.3, 0.75);
  box(home, iron, -1.11, 4.67, -0.88, 0.51, 0.1, 0.51);
  barrel(p, -2.36, 1.23);
  barrel(p, -1.56, 1.79);
  light(p, 2.32, 1.81, -0.67);
  for (const s of [-1, 1]) {
    const log = group(p, 1.14 * s, 0.26, 2.55);
    log.rotation.y = 0.45 * s;
    rod(log, timber, [-0.74, 0, 0], [0.74, 0, 0], 0.25);
    rod(log, trim, [-0.75, 0, 0], [0.75, 0, 0], 0.18);
  }
  const hearth = fire(p, 0, 0, 2.87, 0.023);
  const smoke = Array.from({ length: 5 }, () => {
    const puff = group(home, -1.11, 4.67, -0.88);
    rock(puff, '#b3a5a1', 0, 0, 0, 0.34, 0.31, 0.32);
    bake(puff);
    return puff;
  });
  return (time: number) => {
    hearth(time);
    smoke.forEach((puff, i) => {
      const t = (time * 0.32 + i * 0.2) % 1;
      puff.position.set(-1.11 + 1.23 * t * t, 4.65 + 2.67 * t, -0.88);
      puff.scale.setScalar(Math.sin(Math.PI * t) * 1.12);
    });
  };
}

function wagon(p: Group, hue: string) {
  p.rotation.y = -0.34;
  box(p, timber, 0, 0.63, 0, 3.16, 0.35, 1.56);
  for (const x of [-1.13, 1.13]) {
    const wheel = group(p, x, 0.55, 0.86);
    for (let i = 0; i < 8; i++) {
      const spoke = group(wheel);
      spoke.rotation.z = (Math.PI * i) / 4;
      box(spoke, timber, 0, 0.25, 0, 0.08, 0.53, 0.08);
      box(spoke, iron, 0, 0.5, 0, 0.45, 0.14, 0.17);
    }
    rock(wheel, brass, 0, 0, 0.12, 0.13, 0.13, 0.09);
    for (const z of [-0.7, 0.7]) box(p, trim, x, 1.32, z, 0.09, 1.23, 0.09);
  }
  for (let i = -3; i <= 3; i++) {
    const c = i % 2 ? hue : linen;
    for (const sign of [-1, 1]) {
      box(p, c, i * 0.45, 2.11, sign * 0.51, 0.46, 0.15, 1.25).rotation.x = sign * 0.5;
    }
    taper(p, c, i * 0.45, 1.7, 1.07, 0.24, 0, 0.34, 4).rotation.z = Math.PI;
  }
  box(p, trim, 0, 0.96, 0, 3.1, 0.28, 1.58);
  for (let i = -2; i < 3; i++) rock(p, i % 2 ? '#85545b' : '#9d875a', i * 0.42, 1.16, 0.31, 0.32, 0.29, 0.31);
  barrel(p, -1.77, 0.49);
}

export function mechanicStall(p: Group) {
  const steel = '#61708a';
  p.rotation.y = 0.18;
  for (const x of [-1.24, 1.24]) {
    box(p, timber, x, 1.54, -0.69, 0.15, 3.14, 0.15);
    box(p, timber, x, 0.51, 0.75, 0.17, 1.1, 0.17);
    rod(p, trim, [x, 2.03, -0.69], [x, 2.67, 0.04], 0.07);
    rock(p, brass, x, 3.18, -0.69, 0.15, 0.23, 0.15, true);
  }
  for (let i = -3; i <= 3; i++) {
    const cloth = i % 2 ? '#0d6e76' : '#23a59a';
    box(p, cloth, i * 0.44, 2.91, -0.45, 0.44, 0.11, 1.54).rotation.x = 0.29;
    taper(p, cloth, i * 0.44, 2.58, 0.28, 0.22, 0, 0.28, 4).rotation.z = Math.PI;
  }
  box(p, brass, 0, 2.69, 0.29, 3.1, 0.075, 0.11);
  box(p, timber, 0, 0.72, 0.12, 2.58, 0.59, 1.26);
  box(p, trim, 0, 1.04, 0.12, 2.91, 0.18, 1.61);
  for (const x of [-0.71, 0, 0.71]) {
    box(p, trim, x, 0.69, 0.77, 0.65, 0.36, 0.09);
    box(p, brass, x, 0.72, 0.84, 0.25, 0.07, 0.11);
  }
  const hammer = group(p, -0.93, 1.24, 0.36);
  hammer.rotation.y = -0.36;
  rod(hammer, timber, [0, 0, -0.38], [0, 0, 0.46], 0.069);
  box(hammer, steel, 0, 0, -0.32, 0.55, 0.26, 0.27);
  for (const s of [-1, 1]) {
    rod(p, steel, [1.01 + s * 0.14, 1.18, 0.77], [1.01 - s * 0.11, 1.18, -0.07], 0.047);
    rod(p, steel, [1.01 - s * 0.11, 1.18, -0.07], [1.01, 1.18, -0.26], 0.047);
  }
  taper(p, iron, 0, 1.29, 0.31, 0.44, 0.29, 0.32);
  const heart = group(p, 0, 1.85, 0.33);
  heart.rotation.x = -0.57;
  for (let i = 0; i < 6; i++) {
    box(heart, steel, 0, 0, 0, 1.3, 0.17, 0.17).rotation.z = (Math.PI * i) / 6;
  }
  taper(heart, brass, 0, 0, 0.04, 0.54, 0.5, 0.23, 12).rotation.x = Math.PI / 2;
  taper(heart, iron, 0, 0, 0.16, 0.42, 0.42, 0.06, 12).rotation.x = Math.PI / 2;
  rock(heart, '!#16ebe8', 0, -0.025, 0.21, 0.31, 0.32, 0.12, true);
  for (const x of [-0.14, 0.14]) rock(heart, '!#95fff4', x, 0.09, 0.23, 0.19, 0.18, 0.11);
  const pulse = glow(heart, '#20fff5', 0, 0, 0.39, 2, 0.89);
  return (time: number) => {
    pulse.scale.setScalar(1.86 + 0.65 * Math.max(0, Math.sin(time * 4)) ** 4);
  };
}

export function ferryLanding(p: Group, water: number) {
  const rope = '#d9ac72';
  const planks = ['#a35b36', '#bd7445', '#934e34', '#af693f'];
  for (const x of [-0.9, 0.9]) box(p, timber, x, -0.26, 3.4, 0.24, 0.28, 6.8);
  for (let i = 0; i < 17; i++) {
    const wide = i >= 14;
    box(p, planks[i % 4], wide ? -0.76 : 0, -0.07, 0.2 + i * 0.4, wide ? 4.15 : 2.64, 0.17, 0.38);
  }
  for (const z of [1.2, 3.8, 6.4]) {
    box(p, timber, z === 6.4 ? -0.75 : 0, -0.5, z, z === 6.4 ? 4.1 : 2.5, 0.22, 0.21);
    for (const x of [z === 6.4 ? -2.63 : -1.2, 1.2]) {
      taper(p, timber, x, water / 2, z, 0.17, 0.15, 1.4 - water);
      taper(p, trim, x, 0.71, z, 0.13, 0.13, 0.03);
      for (const y of [0.42, 0.52]) taper(p, rope, x, y, z, 0.18, 0.18, 0.08);
    }
    if (z > 1.2) {
      rod(p, rope, [1.2, 0.5, z - 2.6], [1.2, 0.27, z - 1.3], 0.034);
      rod(p, rope, [1.2, 0.27, z - 1.3], [1.2, 0.5, z], 0.034);
    }
  }
  light(p, 1.2, 2.08, 1.2);
  light(p, 1.2, 1.56, 6.4);
  barrel(p, 0.37, 5.86);
  // The mooring lines end at the gunwale. The boat rolls under them with the tide.
  rod(p, rope, [-1.2, 0.47, 3.8], [-1.83, water + 0.59, 4.25], 0.043);
  rod(p, rope, [-2.63, 0.47, 6.4], [-3.03, water + 0.59, 5.09], 0.043);
  const hull = group(p, -3.86, water, 4.25);
  taper(hull, timber, 0, 0.14, 0, 1.67, 2.14, 0.88, 10).scale.z = 0.79;
  taper(hull, '#226f77', 0, 0.33, 0, 1.98, 2.12, 0.24, 10).scale.z = 0.97;
  taper(hull, trim, 0, 0.58, 0, 2.15, 2.19, 0.16, 10).scale.z = 1.04;
  taper(hull, '#41232a', 0, 0.66, 0, 1.98, 1.98, 0.025, 10).scale.z = 0.86;
  for (const x of [-0.77, 0.77]) box(hull, trim, x, 0.73, 0, 0.36, 0.11, 1.74);
  for (const s of [-1, 1]) {
    rod(hull, brass, [-1.55, 0.83, s * 0.21], [1.69, 0.83, s * 0.53], 0.048);
    box(hull, trim, 1.46, 0.83, s * 0.51, 0.68, 0.07, 0.21).rotation.y = -s * 0.1;
  }
  light(hull, -1.51, 1.8, 0);
  bake(hull);
  bake(p);
  return (time: number) => {
    hull.position.y = water + 0.045 * Math.sin(time * 1.46);
    hull.rotation.x = 0.044 * Math.sin(time * 1.08);
    hull.rotation.z = 0.018 * Math.cos(time * 1.31);
  };
}

export function questSite(p: Group, host: string) {
  switch (host) {
    case 'npc_side2': {
      p.rotation.y = -0.24;
      for (const x of [-1.2, 1.2]) taper(p, timber, x, 1.33, -0.5, 0.11, 0.08, 2.74);
      for (let i = 0; i <= 8; i++) {
        const x = -1.2 + i * 0.3;
        const y = 2.54 - 0.34 * Math.sin((i / 8) * Math.PI);
        rod(p, '#a38459', [x, y, -0.5], [x, y - 1.5, -0.5], 0.023);
        if (i === 8) continue;
        const next = 2.54 - 0.34 * Math.sin(((i + 1) / 8) * Math.PI);
        for (let j = 0; j <= 5; j++) {
          rod(p, '#a38459', [x, y - j * 0.3, -0.5], [x + 0.3, next - j * 0.3, -0.5], 0.022);
        }
        rock(p, i % 2 ? '#f27739' : linen, x, y, -0.5, 0.11, 0.14, 0.11);
      }
      barrel(p, -0.89, 0.35);
      barrel(p, 0.07, 0.66);
      barrel(p, 0.83, 0.04);
      break;
    }
    case 'npc_side3': {
      p.rotation.y = -0.29;
      taper(p, timber, 0, 0.4, 0, 0.68, 0.57, 0.86);
      taper(p, iron, 0, 1.01, 0, 0.56, 0.29, 0.5);
      box(p, '#575265', 0, 1.3, 0, 1.73, 0.46, 0.83);
      taper(p, '#728094', 0.98, 1.37, 0, 0.34, 0, 0.97, 6).rotation.z = -Math.PI / 2;
      box(p, '!#ffad29', 0.04, 1.59, 0, 0.98, 0.14, 0.24);
      glow(p, '#ff6300', 0.01, 1.68, 0.12, 2.1, 0.74);
      barrel(p, -1.25, 0.23);
      box(p, iron, 0.23, 1.78, -0.17, 0.63, 0.29, 0.24);
      rod(p, trim, [0.25, 1.72, -0.17], [0.68, 1.69, 0.89], 0.064);
      break;
    }
    case 'npc_trial_eitan': {
      taper(p, timber, 0, 1.54, 0, 0.078, 0.071, 3.2);
      rock(p, brass, 0, 3.25, 0, 0.15, 0.36, 0.15, true);
      box(p, brass, 0, 2.86, 0, 1.95, 0.08, 0.08);
      box(p, '#1a4c85', 0, 2.08, 0, 1.56, 1.5, 0.08);
      taper(p, '#1a4c85', 0, 1.06, 0, 0.78, 0, 0.58, 4).rotation.z = Math.PI;
      rock(p, brass, 0, 2.07, 0.07, 0.47, 0.72, 0.11, true);
      rock(p, '#1a4c85', 0, 2.07, 0.14, 0.24, 0.41, 0.09, true);
      for (const sign of [-1, 1]) light(p, sign * 1.21, 0.96, 0.14);
      break;
    }
    default:
      wagon(p, host === 'npc_side1' ? '#bb3635' : '#3e5b97');
  }
}

export function pavilion(p: Group) {
  const canvas = '#17697b';
  taper(p, canvas, 0, 1.05, 0, 2.16, 1.94, 2.15);
  taper(p, linen, 0, 0.22, 0, 2.19, 2.12, 0.34);
  taper(p, brass, 0, 2.01, 0, 2.32, 2.32, 0.21);
  taper(p, canvas, 0, 3, 0, 2.53, 0, 1.92);
  for (let i = 0; i < 8; i++) {
    const spoke = group(p);
    spoke.rotation.y = (i * Math.PI) / 4;
    rod(spoke, '#efbb68', [0, 4, 0], [0, 2.04, 2.51], 0.055);
  }
  box(p, iron, 0, 1, 1.98, 1.14, 2.05, 0.06);
  for (const sign of [-1, 1]) {
    box(p, brass, sign * 0.59, 1.13, 2.05, 0.14, 2.35, 0.13).rotation.z = -sign * 0.24;
    light(p, sign * 1.73, 1.63, 1.63);
  }
  box(p, '#872536', 0, 0.04, 2.57, 1.05, 0.07, 1.32);
  banner(p, 0, 3.91, 0, '#2ba688');
}

function banner(p: Group, x: number, y: number, z: number, hue: string) {
  taper(p, brass, x, y + 0.48, z, 0.05, 0.04, 1.42);
  rock(p, brass, x, y + 1.23, z, 0.095, 0.22, 0.095, true);
  taper(p, hue, x + 0.78, y + 0.86, z, 0.37, 0, 1.45, 4).rotation.z = -1.52;
}

export function fortress(p: Group, district: number) {
  const winter = district === 3,
    ash = district === 2;
  const roof = winter ? '#367dbe' : ash ? '#6a2330' : '#a02e37';
  const wall = winter ? '#bccfe8' : ash ? '#554455' : '#928889';
  const slit = winter ? '!#60faff' : '!#ffb841';
  function tower(x: number, z: number, r: number, h: number) {
    const t = group(p, x, 0, z);
    taper(t, wall, 0, h / 2, 0, r, r * 0.84, h, 8);
    taper(t, iron, 0, h - 0.18, 0, r * 0.96, r * 1.05, 0.29, 8);
    taper(t, brass, 0, h, 0, r * 1.09, r * 1.09, 0.17);
    if (ash) {
      taper(t, iron, 0, h + r * 0.28, 0, r * 1.18, r * 0.85, r * 0.54);
      for (let j = 0; j < 7; j++) {
        const a = (j * 2 * Math.PI) / 7;
        const spike = taper(t, roof, 0, h + r, 0, r * 0.32, 0, r * 1.66, 5);
        spike.position.x = Math.sin(a) * r * 0.76;
        spike.position.z = Math.cos(a) * r * 0.76;
      }
      rock(t, '!#ff5d13', 0, h + r, 0, r * 0.47, r * 0.82, r * 0.47, true);
      glow(t, '#ff6300', 0, h + r, 0, r * 3.65, 0.73);
    } else {
      taper(t, roof, 0, h + r * 1.01, 0, r * 1.21, 0, r * 2.08);
      if (winter) taper(t, '#74d2f4', 0, h + r * 1.67, 0, r * 0.73, 0, r * 2.18, 6);
    }
    taper(t, winter ? '#9ae6ff' : brass, 0, h + r * 1.94, 0, r * 0.18, 0, r * 0.74);
    for (let i = -1; i <= 1; i++) {
      const s = group(t);
      s.rotation.y = (i * Math.PI) / 4;
      box(s, iron, 0, h - 1.15, r * 0.86, 0.29, 0.89, 0.12);
      box(s, slit, 0, h - 1.15, r * 0.93, 0.13, 0.68, 0.08);
    }
    if (x === 0 && !ash) banner(t, 0, h + r * (winter ? 2.74 : 2), 0, roof);
    taper(t, iron, 0, 0.17, 0, r * 1.1, r * 1.04, 0.47);
  }
  tower(0, -1.26, 1.65, 5.51);
  for (const s of [-1, 1]) {
    tower(s * 2.22, 1.15, 1.18, 3.83);
    tower(s * 2.01, -1.74, 0.83, 4.57);
    box(p, roof, s * 1.38, 2.13, 1.71, 0.62, 1.74, 0.12);
    rock(p, brass, s * 1.38, 2.17, 1.81, 0.24, 0.54, 0.08, true);
  }
  box(p, wall, 0, 1.43, 0, 4.55, 2.94, 3.27);
  for (let i = -2; i <= 2; i++) box(p, wall, i * 0.81, 3.04, 1.33, 0.48, 0.62, 0.56);
  box(p, iron, 0, 1.11, 1.66, 1.83, 2.28, 0.18);
  box(p, timber, 0, 1, 1.77, 1.45, 2.01, 0.13);
  for (let i = -2; i <= 2; i++) box(p, iron, i * 0.27, 1, 1.86, 0.052, 1.96, 0.12);
  for (const h of [0.45, 1.48]) box(p, iron, 0, h, 1.91, 1.51, 0.12, 0.08);
  rock(p, slit, 0, 2.43, 1.87, 0.19, 0.37, 0.12, true);
  glow(p, winter ? '#3ae4ff' : '#ff7519', 0, 2.46, 1.98, 3.36, 0.57);
}

export function lighthouse(p: Group) {
  const stone = '#363752';
  taper(p, stone, 0, 3.47, 0, 2.21, 1.07, 7, 10);
  for (let i = 0; i < 4; i++) {
    const r = 2.27 - 0.28 * i;
    taper(p, brass, 0, 0.89 + i * 1.65, 0, r, r - 0.09, 0.43, 10);
  }
  box(p, iron, 0, 0.96, 2.15, 1.13, 2.04, 0.28);
  taper(p, stone, 0, 6.91, 0, 1.54, 1.74, 0.65, 10);
  taper(p, brass, 0, 7.23, 0, 1.77, 1.77, 0.15, 10);

  for (let i = 0; i < 6; i++) {
    const x = Math.sin((i * Math.PI) / 3) * 1.13,
      z = Math.cos((i * Math.PI) / 3) * 1.13;
    taper(p, iron, x, 8.26, z, 0.11, 0.09, 2.13);
  }
  taper(p, brass, 0, 9.28, 0, 1.39, 1.39, 0.14);
  taper(p, '#712641', 0, 10.08, 0, 1.63, 0, 1.58);
  taper(p, brass, 0, 10.93, 0, 0.22, 0, 1.26);
  function signal(warm: boolean) {
    const fixture = group(p);
    taper(fixture, warm ? '!#ffea77' : '!#87f9ff', 0, 8.26, 0, 0.92, 0.92, 1.98);
    const lens = glow(fixture, warm ? '#ff8b1e' : '#23bbff', 0, 8.31, 1.07, 9.5, 0.77);
    if (warm) for (let i = -1; i <= 1; i++) light(fixture, i * 1.81, 1.49, 3.01 - Math.abs(i) * 0.45);
    bake(fixture);
    return { fixture, lens };
  }
  const blue = signal(false),
    gold = signal(true);
  return (time: number, liberated: boolean) => {
    blue.fixture.visible = !liberated;
    gold.fixture.visible = liberated;
    const active = liberated ? gold : blue;
    active.lens.material.opacity = 0.55 + 0.37 * Math.cos(time * 2.4);
  };
}
