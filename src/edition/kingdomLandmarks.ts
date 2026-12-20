import type { Group } from 'three';
import type { LandmarkId } from '../core/landmarks';
import { bake, box, glow, group, rock, rod, taper } from './geometry';

const timber = '#693933',
  plank = '#ad6137',
  iron = '#302941',
  brass = '#efb351';
const linen = '#ffe4ad',
  snow = '#e5f6ff',
  slate = '#444967',
  copper = '#b56236';
const sides = [-1, 1];

function hoop(p: Group, color: string, r: number, width: number, depth: number, n = 20) {
  for (let i = 0; i < n; i++) {
    const a = (i * 2 * Math.PI) / n;
    const length = (2 * r + width) * Math.tan(Math.PI / n);
    box(p, color, -r * Math.sin(a), r * Math.cos(a), 0, length, width, depth).rotation.z = a;
  }
}

function mill(p: Group) {
  const tower = group(p, 0, 0, -0.5);
  tower.rotation.y = -0.24;
  taper(tower, '#7b5749', 0, 0.21, 0, 1.65, 1.47, 1.26, 10);
  taper(tower, '#f2ce90', 0, 2.42, 0, 1.46, 1.05, 3.32, 10);
  for (let i = 0; i < 10; i++) {
    const post = group(tower);
    post.rotation.y = ((i + 0.5) * Math.PI) / 5;
    box(post, timber, 0, 2.41, 1.19, 0.13, 3.39, 0.12).rotation.x = -0.12;
    if (i === 1 || i === 8) box(post, '!#ffca4c', 0, 2.51, 1.32, 0.3, 0.57, 0.09);
  }
  box(tower, timber, 0, 0.84, 1.47, 1, 1.75, 0.24);
  box(tower, '#276169', 0, 0.78, 1.61, 0.72, 1.55, 0.12);
  box(tower, brass, 0.2, 0.89, 1.69, 0.12, 0.14, 0.07);
  taper(tower, timber, 0, 3.97, 0, 1.26, 1.51, 0.34, 10);
  taper(tower, '#a53629', 0, 4.77, 0, 1.6, 0.5, 1.34, 10);
  taper(tower, '#d5522b', 0, 5.41, 0, 0.86, 0.04, 1.05, 10);
  rock(tower, brass, 0, 5.93, 0, 0.18, 0.32, 0.18, true);
  const sails = group(p, 0, 3.93, 1.3);
  rod(p, timber, [0, 3.93, 0.56], [0, 3.93, 1.44], 0.21);
  for (let i = 0; i < 4; i++) {
    const vane = group(sails);
    vane.rotation.z = (i * Math.PI) / 2;
    box(vane, timber, 0, 1.05, 0, 0.13, 2.1, 0.14);
    box(vane, linen, 0.34, 1.35, 0, 0.56, 1.53, 0.08).rotation.y = 0.21;
    for (const y of [0.59, 1.25, 2.07]) box(vane, plank, 0.3, y, 0.08, 0.78, 0.085, 0.07);
    box(vane, '#bf3d29', 0.34, 1.86, 0.08, 0.55, 0.2, 0.07).rotation.y = 0.21;
  }
  rock(sails, brass, 0, 0, 0.15, 0.3, 0.3, 0.23);
  bake(sails);
  for (const [x, z] of [
    [1.63, 0.2],
    [1.32, 1.06],
    [0.71, 1.52],
  ]) {
    rock(p, '#dda96b', x, 0.48, z, 0.42, 0.64, 0.42);
    taper(p, linen, x, 1.06, z, 0.1, 0.24, 0.32, 6);
    taper(p, timber, x, 0.96, z, 0.18, 0.18, 0.08);
    box(p, linen, x, 0.53, z + 0.34, 0.33, 0.21, 0.04);
    box(p, timber, x, 0.57, z + 0.37, 0.21, 0.04, 0.02);
  }
  return (time: number) => {
    sails.rotation.z = 0.59 + time * 0.52;
  };
}

function oak(p: Group) {
  taper(p, timber, 0, 1.48, 0, 1.03, 0.51, 3.79, 7);
  const leaves = ['#d86621', '#d03e20', '#ffa329', '#a33227'];
  for (let i = 0; i < 7; i++) {
    const limb = group(p);
    limb.rotation.y = (i * Math.PI * 2) / 7;
    const h = 3.7 + 0.45 * Math.sin(i * 5);
    rod(limb, '#623339', [0, 1.15, 0], [0, -0.07, 2.21], 0.34);
    rod(limb, timber, [0, 1.58, 0], [0, h, 1.9], 0.33);
    rock(limb, leaves[i % 4], 0, h + 0.43, 1.92, 1.4, 1.06, 1.36);
    rock(limb, leaves[(i + 2) % 4], 0.34, h + 1.29, 1.4, 1.32, 1, 1.27);
    rock(limb, '#597330', 0.43, 0.16, 1.68, 0.62, 0.38, 0.74);
  }
  rock(p, '#ffb232', 0, 5.64, -0.14, 1.81, 1.41, 1.62);
  for (const s of sides) {
    rod(p, timber, [0, 1.64, 0], [s * 2.15, 3.1, 1.55], 0.19);
    rod(p, timber, [s * 1.74, 2.84, 1.24], [s * 2.28, 2.83, 1.73], 0.11);
  }
  rod(p, brass, [-2.27, 2.83, 1.73], [2.27, 2.83, 1.73], 0.035);
  const letters = group(p, 0, 2.83, 1.73);
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.62,
      h = 1.03 + 0.42 * Math.sin(i * 2.3);
    const c = i % 2 ? '#0da594' : '#c02e34';
    box(letters, c, x, -h / 2, 0, 0.15, h, 0.06);
    if (i % 2) {
      box(letters, linen, x, -h, 0.04, 0.56, 0.38, 0.08);
      rock(letters, '#b12035', x, -h, 0.1, 0.11, 0.11, 0.05);
    } else rock(letters, brass, x, -h, 0, 0.16, 0.28, 0.08, true);
  }
  bake(letters);
  return (time: number) => {
    letters.rotation.x = -0.25 + 0.19 * Math.sin(time * 1.6);
  };
}

function pump(p: Group) {
  taper(p, '#313830', 0, -0.14, 0, 3.86, 3.68, 0.57, 13);
  taper(p, '#257975', 0, 0.14, 0, 3.51, 3.48, 0.08, 13);
  const boiler = group(p, -1.08, 0, -0.42);
  boiler.rotation.z = 0.15;
  taper(boiler, '#477176', 0, 1.57, 0, 1.22, 1.18, 3.34, 12);
  for (const h of [0.69, 2.88]) taper(boiler, copper, 0, h, 0, 1.29, 1.29, 0.25, 12);
  taper(boiler, copper, 0, 3.44, 0, 1.25, 0.75, 0.55, 12);
  taper(boiler, iron, 0, 4.38, 0, 0.47, 0.4, 1.42);
  taper(boiler, brass, 0, 5.03, 0, 0.46, 0.53, 0.32);
  taper(boiler, iron, 0, 5.19, 0, 0.35, 0.36, 0.05);
  for (const [z, r, color] of [
    [1.17, 0.63, brass],
    [1.28, 0.49, linen],
  ] as const) {
    taper(boiler, color, 0, 1.99, z, r, r, 0.16, 12).rotation.x = Math.PI / 2;
  }
  rod(boiler, iron, [0, 1.99, 1.38], [0.22, 2.29, 1.38], 0.05);
  rod(p, copper, [-1.52, 3.22, -0.41], [1.15, 3.22, -0.41], 0.24);
  rod(p, copper, [1.15, 3.33, -0.41], [1.15, 0.12, -0.41], 0.29);
  rod(p, copper, [-0.29, 3.21, -0.41], [-0.29, 2.71, 0.97], 0.24);
  rod(p, '#76dede', [-0.29, 2.73, 0.93], [-0.48, 2.26, 1.65], 0.15);
  rod(p, '#60c6c6', [-0.48, 2.26, 1.65], [-0.63, 1.44, 2.04], 0.13);
  rod(p, '#4db0b3', [-0.63, 1.44, 2.04], [-0.79, 0.16, 2.33], 0.12);
  const ripple = group(p, -0.79, 0.21, 2.33);
  ripple.rotation.x = Math.PI / 2;
  hoop(ripple, '#90e8d1', 0.52, 0.09, 0.045, 10);
  bake(ripple);
  rod(p, iron, [1.15, 1.53, -0.53], [1.15, 1.53, 2.19], 0.28);
  const wheel = group(p, 1.15, 1.53, 1.32);
  hoop(wheel, iron, 1.41, 0.17, 0.78, 16);
  for (let i = 0; i < 8; i++) {
    const arm = group(wheel);
    arm.rotation.z = (i * Math.PI) / 4;
    box(arm, copper, 0, 0.7, 0, 0.2, 1.41, 0.25);
    box(arm, plank, 0, 1.58, 0, 0.41, 0.26, 1.13);
  }
  rock(wheel, brass, 0, 0, 0.78, 0.43, 0.43, 0.23);
  bake(wheel);
  for (let i = 0; i < 9; i++) {
    const reed = group(p);
    reed.rotation.y = -0.34 - 0.14 * i;
    const h = 0.66 + 0.31 * Math.cos(i * 4);
    rod(reed, '#a0a046', [0, 0.14, 2.94], [0.11, h + 0.2, 3.11], 0.05);
    rock(reed, '#7b4330', 0.11, h + 0.25, 3.11, 0.095, 0.26, 0.095);
  }
  return (time: number) => {
    wheel.rotation.z = -time * 0.44;
    ripple.scale.setScalar(1 + 0.32 * Math.sin(time * 4.7));
  };
}

function kiln(p: Group) {
  const stone = '#583c46';
  taper(p, iron, 0, -0.05, 0, 3.34, 3.11, 0.66, 12);
  taper(p, stone, 0, 1.35, 0, 2.18, 1.72, 2.37, 10);
  taper(p, stone, 0, 3.26, 0, 1.69, 1.19, 1.54, 10);
  for (const y of [1.87, 2.55, 3.84]) {
    const r = 2.5 - y * 0.29;
    taper(p, iron, 0, y, 0, r, r, 0.22, 10);
  }
  taper(p, iron, 0, 4.04, 0, 1.16, 1.12, 0.12, 10);
  for (let i = 0; i < 10; i++) {
    const brick = group(p);
    brick.rotation.y = (i * Math.PI) / 5;
    const h = 0.78 - 0.54 * Math.cos(brick.rotation.y);
    box(brick, i % 2 ? stone : '#82504b', 0, 4 + h / 2, 1.04, 0.66, h, 0.44);
    if (i < 2 || i > 8) continue;
    rock(brick, '#433345', 0, 0.69, 2.38, 0.58, h * 1.05, 0.83, true);
  }
  box(p, iron, 0, 1.14, 1.9, 2.04, 1.92, 0.53);
  box(p, '!#9f2717', 0, 0.94, 2.18, 1.58, 1.41, 0.09);
  for (let i = -3; i <= 3; i++) {
    rock(p, i % 2 ? '!#ff8b14' : '!#fe4023', i * 0.2, 0.52, 2.29, 0.22, 0.24 + 0.08 * Math.cos(i), 0.32);
    if (i % 2) box(p, iron, i * 0.2, 0.99, 2.32, 0.08, 1.42, 0.09);
  }
  for (const s of sides) {
    box(p, '#ad6043', s * 1.08, 1.12, 2.03, 0.4, 1.66, 0.74);
    box(p, '#865045', s * 0.68, 2.03, 2, 1.37, 0.42, 0.75).rotation.z = -s * 0.36;
  }
  const casting = group(p, 1.82, 0.36, 1.75);
  casting.rotation.y = -0.49;
  box(casting, copper, 0, 0, 0, 0.46, 0.16, 0.42);
  for (let i = 0; i < 4; i++) box(casting, brass, i * 0.12 - 0.18, 0, -0.31, 0.08, 0.12, 0.36);
  box(casting, brass, -0.29, 0.02, -0.04, 0.12, 0.11, 0.36).rotation.y = 0.68;
  const embers = glow(p, '#ff531b', 0, 0.83, 2.45, 4.37);
  return (time: number) => {
    embers.material.opacity = 0.48 + 0.14 * Math.sin(time * 2.3);
  };
}

function orrery(p: Group) {
  for (let i = 0; i < 3; i++) {
    const r = 3.48 - i * 0.42;
    taper(p, i === 1 ? '#5479a2' : slate, 0, i * 0.39 - 0.07, 0, r, r - 0.14, 0.68, 12);
    taper(p, i === 2 ? brass : snow, 0, i * 0.39 + 0.23, 0, r, r - 0.05, 0.13, 12);
  }
  for (let i = 0; i < 12; i++) {
    const mark = group(p);
    mark.rotation.y = (i * Math.PI) / 6;
    rock(mark, '#8eeefa', 0, 1.07, 2.11, 0.19, 0.22, 0.41, true);
  }
  taper(p, '#213253', 0, 1.82, 0, 1.23, 0.53, 1.67);
  taper(p, brass, 0, 2.48, 0, 0.71, 0.82, 0.34);
  const axis = group(p, 0, 4.57, 0);
  axis.rotation.x = -0.47;
  hoop(axis, brass, 2.34, 0.15, 0.29);
  const orbit = group(axis);
  const meridian = group(orbit);
  meridian.rotation.z = 0.47;
  meridian.rotation.x = 1.14;
  hoop(meridian, '#f1a55f', 1.84, 0.13, 0.14);
  hoop(orbit, '#62afca', 1.35, 0.12, 0.15);
  rock(meridian, '#38d6e1', 1.84, 0, 0, 0.38, 0.38, 0.38);
  rock(meridian, '#ff8456', -1.84, 0, 0, 0.26, 0.26, 0.26);
  rod(orbit, brass, [0, -2.35, 0], [0, 2.35, 0], 0.065);
  bake(orbit);
  rock(axis, '!#ffe083', 0, 0, 0, 0.75, 0.75, 0.75);
  glow(axis, '#ffb644', 0, 0, 0.79, 4.48, 0.81);
  return (time: number) => {
    orbit.rotation.y = 0.8 + time * 0.32;
  };
}

function bell(p: Group) {
  taper(p, slate, 0, 0.1, 0, 3.17, 2.92, 0.96);
  taper(p, snow, 0, 0.61, 0, 2.96, 2.87, 0.21);
  for (const x of [-1.63, 1.63]) {
    box(p, '#536683', x, 2.7, -0.29, 0.61, 4.56, 1.07);
    for (const y of [1.26, 4.42]) box(p, slate, x, y, -0.29, 0.88, 0.39, 1.35);
    rod(p, slate, [x, 3.24, -0.21], [0, 5.22, -0.21], 0.21);
    for (let i = 0; i < 4; i++) {
      const height = 0.77 + 0.39 * Math.sin(i * 5);
      const icicle = rock(
        p,
        i % 2 ? '#60b5e3' : '#a6ebff',
        x + i * 0.26 - 0.32,
        0.83,
        1.15,
        0.32,
        height,
        0.42,
        true,
      );
      icicle.rotation.z = (1 - i) * 0.28;
    }
  }
  box(p, timber, 0, 4.83, 0, 4.11, 0.44, 1.42);
  for (const s of sides) {
    const roof = group(p, s * 1.05, 5.89, -0.43);
    roof.rotation.z = -s * 0.68;
    box(roof, '#2b5885', 0, 0, 0, 3.23, 0.48, 2.53);
    box(roof, snow, 0, 0.31, 0, 3.19, 0.23, 2.48);
  }
  rock(p, brass, 0, 7.19, -0.42, 0.25, 0.65, 0.25, true);
  const chime = group(p, 0, 4.63, 0.68);
  taper(chime, iron, 0, -0.35, 0, 0.16, 0.16, 0.91);
  taper(chime, '#ee9c38', 0, -1.31, 0, 0.86, 0.54, 1.38, 12);
  taper(chime, brass, 0, -2.13, 0, 1.13, 0.85, 0.46, 12);
  taper(chime, timber, 0, -0.88, 0, 0.65, 0.64, 0.09, 12);
  taper(chime, timber, 0, -1.72, 0, 0.85, 0.83, 0.09, 12);
  rock(chime, iron, 0, -2.49, 0, 0.25, 0.38, 0.25);
  taper(chime, '#ae2537', 0, -2.63, 0, 0.25, 0.27, 0.17);
  box(chime, '#d42b44', 0.16, -2.99, 0.15, 0.18, 0.83, 0.11).rotation.z = 0.38;
  bake(chime);
  return (time: number) => {
    chime.rotation.z = 0.19 * Math.sin(time * 1.95);
  };
}

function keel(p: Group) {
  for (let i = 0; i < 13; i++) {
    const a = (i * Math.PI * 2) / 13;
    const h = 0.35 + Math.cos(i * 2.3) * 0.19;
    const x = 2.41 * Math.cos(a),
      z = 2.08 * Math.sin(a);
    rock(p, i % 3 ? '#40516a' : '#345657', x, -0.07, z, 0.79, h, 0.68);
    if (i % 3 === 0) rock(p, '#508573', x, h * 0.63, z, 0.55, h * 0.36, 0.43);
  }
  for (let i = 0; i < 3; i++)
    box(p, i === 1 ? plank : timber, -1.32, 0.06, 1.24 + i * 0.36, 1.95 - i * 0.28, 0.16, 0.28).rotation.y =
      -0.39 + 0.29 * i;
  rock(p, '#4d6170', 0.77, -0.08, 1.56, 1.64, 0.24, 1.07);
  const hull = group(p, 0, 0.29, -0.4);
  hull.rotation.set(-0.15, 0.31, -0.14);
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.69,
      z = 1.14 - 0.08 * i * i;
    box(hull, i % 2 ? plank : timber, x, 0.22, 0, 0.66, 0.28, 2 * z);
    for (const s of sides) {
      const h = s === 1 && i > 0 ? 0.53 : 1.21 + 0.31 * Math.cos(i * 2);
      rod(hull, timber, [x, 0.18, s * z], [x, h, s * (z + 0.29)], 0.11);
    }
  }
  for (const s of sides) {
    rod(hull, copper, [-2.29, 1.38, 0.55 * s], [-0.23, 1.17, 1.41 * s], 0.18);
    rod(hull, timber, [0, 0.42, 1.14 * s], [2.35, 0.67, 0.49 * s], 0.16);
  }
  const mast = group(hull, -1.12, 0.13, 0);
  mast.rotation.z = -0.09;
  taper(mast, timber, 0, 2.8, 0, 0.19, 0.09, 5.91);
  box(mast, timber, 0, 4.79, 0, 3.76, 0.15, 0.16);
  rod(mast, linen, [-1.81, 4.79, 0], [0, 5.49, 0], 0.038);
  rod(mast, linen, [1.81, 4.79, 0], [0, 5.49, 0], 0.038);
  for (let i = -3; i <= 3; i++) {
    const h = i === 2 ? 0.51 : 1.92 + 0.31 * Math.sin(i * 4);
    box(mast, i % 2 ? '#247e8f' : linen, i * 0.46, 4.72 - h / 2, 0.13, 0.46, h, 0.09).rotation.x = -0.13;
  }
  for (const x of [0.32, 1.29]) {
    const crate = group(p, x, 0.48, 1.72);
    crate.rotation.y = x * 2;
    box(crate, plank, 0, 0, 0, 0.78, 0.78, 0.78);
    for (const s of sides) box(crate, iron, s * 0.26, 0, 0, 0.09, 0.83, 0.83);
  }
}

function signal(p: Group) {
  taper(p, '#384358', 0, 0.14, 0, 3.87, 3.56, 1.08, 10);
  taper(p, '#627389', 0, 0.76, 0, 3.56, 3.48, 0.25, 10);
  taper(p, slate, 0, 2.35, -0.73, 1.73, 1.22, 3.02, 10);
  taper(p, brass, 0, 3.85, -0.73, 1.37, 1.63, 0.24, 10);
  function mirror(i: number) {
    const main = i === 0;
    const post = group(p, 2.21 * i, main ? 3.97 : 0.87, main ? -0.73 : 1.26);
    post.rotation.y = i * 0.55;
    post.scale.setScalar(main ? 1 : 0.54);
    for (const s of sides) {
      taper(post, iron, 1.74 * s, 1.21, 0, 0.22, 0.16, 2.44);
      rod(post, brass, [s * 1.33, 2.23, 0], [s * 2.02, 2.23, 0], 0.19);
    }
    const lens = group(post, 0, 2.23, 0);
    lens.rotation.x = -0.52;
    hoop(lens, brass, 1.46, 0.23, 0.35, 12);
    taper(lens, '#28607b', 0, 0, 0, 1.4, 1.36, 0.23, 12).rotation.x = Math.PI / 2;
    rock(lens, '#56d5e8', 0, 0, 0.13, 1.36, 1.36, 0.45);
    rock(lens, '!#cdfaff', -0.28, 0.23, 0.54, 0.29, 0.69, 0.09, true);
    return lens;
  }
  sides.forEach(mirror);
  const flash = glow(mirror(0), '#46ddff', 0, 0, 0.59, 5.7);
  return (time: number) => {
    const phase = time % 6;
    const pulse = phase < 2.4 ? Math.sin((phase * Math.PI) / 0.8) ** 6 : 0;
    flash.material.opacity = 0.31 + 0.68 * pulse;
  };
}

const sites = {
  mill: [mill, 2.6],
  oak: [oak, 3.3],
  pump: [pump, 3.9],
  kiln: [kiln, 3.4],
  orrery: [orrery, 3.5],
  bell: [bell, 3.2],
  keel: [keel, 3],
  signal: [signal, 3.9],
} as const;

export function buildLandmark(p: Group, id: LandmarkId, r: number): ((time: number) => void) | undefined {
  const [build, radius] = sites[id];
  const model = group(p);
  model.scale.setScalar(r / radius);
  const animate = build(model);
  return animate || undefined;
}
