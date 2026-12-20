import { batteries } from '../core/krom';
import * as T from 'three';
import { conquered, type North } from '../core/north';
import { bake, box, glow, group, rock, rod, taper } from './geometry';
import { randomSequence } from './scenery';
import { fires } from './kromEffects';

const { PI, sin, cos, abs } = Math;
const iron = '#30314a',
  oak = '#663331',
  pine = '#a85936',
  gold = '#ffd276',
  bronze = '#a56736';
const linen = '#f8c785',
  blue = '#116477',
  red = '#aa2940',
  coal = '#372938';
const sides = [-1, 1];
type Tick = (t: number) => void;

// Keep the outline and embroidery independent from the number of folds in the mesh.
function heraldry(cloth: string, close: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = close ? 1024 : 256;
  canvas.height = close ? 448 : 112;
  const c = canvas.getContext('2d')!;
  c.scale(canvas.width / 512, canvas.height / 224);
  const flag = new Path2D('M0 0H512L392 112L512 224H0Z');
  c.clip(flag);
  c.fillStyle = cloth;
  c.fillRect(0, 0, 512, 224);
  c.strokeStyle = gold;
  c.lineWidth = 17;
  c.stroke(flag);
  c.strokeStyle = '#ffebb6';
  c.lineWidth = 2;
  c.stroke(new Path2D('M30 15H473L371 112L473 209H30Z'));
  c.fillStyle = gold;
  c.fillRect(20, 0, 5, 224);
  for (const s of sides) {
    c.save();
    c.translate(185, 112);
    c.scale(s, 1);
    c.fill(new Path2D('M91 0L111 -6L163 0L111 6Z'));
    c.restore();
  }
  c.translate(185, 112);
  c.strokeStyle = gold;
  c.lineWidth = 2.8;
  c.beginPath();
  c.arc(0, 0, 67, 0, 2 * PI);
  c.stroke();
  const dye = new T.Color(cloth);
  const friendly = dye.b > dye.r;
  if (friendly) {
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i % 2 ? '#ffcd68' : '#ffeba0';
      c.fill(new Path2D(i % 2 ? 'M-10 -25L0 -66L10 -25L0 -19Z' : 'M-14 -33L0 -87L14 -33L0 -17Z'));
      c.rotate(PI / 4);
    }
    c.fillStyle = gold;
    c.fill(new Path2D('M0 -17L17 0L0 17L-17 0Z'));
  } else {
    c.fill(new Path2D('M-51 -45L0 -19L51 -45L9 16L0 51L-9 16Z'));
    c.fillStyle = cloth;
    c.fill(new Path2D('M-12 -20L0 -11L12 -20L0 12Z'));
    c.fillStyle = '#ffeba0';
    c.fill(new Path2D('M0 -54L11 -36L0 -18L-11 -36Z'));
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

// Origin is the top edge at the mast. The wind moves the silk and its embroidered sun together.
export function pennant(parent: T.Group, cloth: string, length = 3): Tick {
  const width = length * 0.44;
  const g = new T.PlaneGeometry(length, width, 24, 10);
  const positions = g.getAttribute('position');
  const stitches = Array.from({ length: positions.count }, (_, i) => ({
    u: positions.getX(i) / length + 0.5,
    y: positions.getY(i) - width / 2,
  }));
  const map = heraldry(cloth, length > 6);
  const fabric = new T.Mesh(
    g,
    new T.MeshStandardMaterial({
      map,
      alphaTest: 0.5,
      side: T.DoubleSide,
      roughness: 0.89,
      flatShading: true,
    }),
  );
  fabric.material.addEventListener('dispose', () => map.dispose());
  g.boundingSphere = new T.Sphere(new T.Vector3(length * 0.46, -width * 0.56, 0), length * 0.7);
  parent.add(fabric);
  const tick = (time: number) => {
    const phase = 4.4 * time + length;
    stitches.forEach(({ u, y }, i) => {
      const wave = sin(u * 8.6 - phase);
      positions.setXYZ(
        i,
        u * length * (0.932 + 0.024 * wave),
        y + u * width * (-0.18 + 0.094 * cos(phase * 0.82 - u * 5)),
        u * length * (0.089 * wave + 0.036 * sin(phase * 0.49 + y * 1.14)),
      );
    });
    positions.needsUpdate = true;
  };
  tick(0);
  return tick;
}

function honors(scene: T.Scene, n: North) {
  const p = group(scene, 100, 8.71, 23.18);
  for (let i = 0; i < 3; i++) {
    if (!n.flags.includes('bullseye-' + i)) continue;
    const flag = group(p, (i - 1) * 1.48);
    rod(flag, bronze, [-0.67, 0.09, 0], [0.67, 0.09, 0], 0.066);
    for (const s of sides) rock(flag, gold, s * 0.71, 0.09, 0, 0.126, 0.126, 0.126, true);
    const cloth = ['#174b7f', '#166b69', '#623b78'][i];
    box(flag, cloth, 0, -0.55, 0, 1.18, 1.34, 0.08);
    box(flag, cloth, 0, -1.18, 0, 0.84, 0.84, 0.07).rotation.z = PI / 4;
    for (const s of sides) box(flag, gold, s * 0.54, -0.58, 0.05, 0.052, 1.31, 0.04);
    for (let j = 0; j < 8; j++) {
      const ray = group(flag, 0, -0.68, 0.083);
      ray.rotation.z = (j * PI) / 4;
      rock(ray, gold, 0, 0.35, 0, 0.061, 0.101, 0.034, true);
    }
    taper(flag, gold, 0, -0.68, 0.1, 0.23, 0.23, 0.081, 12).rotation.x = PI / 2;
    rock(flag, '!#fff0a8', 0, -0.68, 0.145, 0.13, 0.14, 0.037, true);
    glow(flag, '#ffc347', 0, -0.68, 0.16, 1.32, 0.42);
  }
  bake(p);
}

function tent(p: T.Group) {
  taper(p, blue, 0, 1.07, 0, 2.1, 1.99, 2.16, 8);
  taper(p, '#1c7d85', 0, 2.93, 0, 2.48, 0.13, 1.95, 8);
  taper(p, linen, 0, 1.99, 0, 2.49, 2.46, 0.21, 8);
  for (let i = 0; i < 8; i++) {
    const panel = group(p);
    panel.rotation.y = (i * PI) / 4;
    rod(panel, linen, [0, 3.98, 0], [0, 2.12, 2.39], 0.045);
    rod(panel, oak, [0, 2.1, 2.13], [0, -0.11, 2.28], 0.059);
    if (i % 2) rod(panel, linen, [0, 2, 2.04], [0, 0, 2.95], 0.031);
  }
  box(p, '#152033', 0, 0.86, 2.09, 1.26, 1.84, 0.12);
  for (const side of sides) box(p, linen, side * 0.54, 0.76, 2.15, 0.22, 2.18, 0.18).rotation.z = side * 0.19;
  taper(p, bronze, 0, 4.24, 0, 0.076, 0.067, 0.89);
  rock(p, gold, 0, 4.7, 0, 0.125, 0.31, 0.125, true);
}

function barricade(p: T.Group, broken: boolean) {
  for (let i = -2; i <= 2; i++) {
    const a = group(p, i * 1.05, 0, sin(i * 3.1) * 0.52);
    if (broken && i === 0) continue;
    a.rotation.z = broken ? 0.23 * i : 0.07 * sin(i * 3);
    for (const s of sides) {
      rod(a, broken ? coal : oak, [0, 0, -s * 0.67], [0, 1.36, s * 0.61], 0.146);
      const tip = taper(a, broken ? pine : linen, 0, 1.53, s * 0.77, 0.143, 0, 0.46, 6);
      tip.rotation.x = 0.77 * s;
    }
  }
  rod(p, broken ? coal : pine, [-2.63, 0.69, 0], [2.5, broken ? 0.11 : 0.71, 0], 0.188);
  for (const side of sides) {
    const shield = group(p, 1.32 * side, 0.61, 0.78);
    shield.rotation.set(-0.21, 0, broken ? side * 0.87 : 0.06);
    taper(shield, bronze, 0, 0, 0, 0.63, 0.63, 0.19, 9).rotation.x = PI / 2;
    taper(shield, red, 0, 0, 0.12, 0.53, 0.53, 0.12, 9).rotation.x = PI / 2;
    rock(shield, gold, 0, 0, 0.22, 0.21, 0.4, 0.11, true);
  }
}

function brokenCart(p: T.Group) {
  const floor = group(p, 0, 0.57);
  floor.rotation.z = 0.28;
  for (let i = -2; i <= 2; i++) {
    const w = i === -1 ? 2.45 : 3.72;
    box(floor, i % 2 ? oak : pine, (3.72 - w) * 0.5, 0, i * 0.36, w, 0.17, 0.34);
  }
  for (const s of sides) box(floor, coal, 0, 0.34, s * 0.91, 3.75, 0.59, 0.14);
  const wheel = group(p, -1.73, 0.42, 1.44);
  wheel.rotation.x = -1.05;
  for (let i = 0; i < 12; i++) {
    const spoke = group(wheel);
    spoke.rotation.z = (i * PI) / 6;
    if (i % 2 === 0) box(spoke, pine, 0, 0.46, 0, 0.096, 0.89, 0.13);
    if (i < 10) box(spoke, iron, 0, 0.89, 0, 0.5, 0.16, 0.29);
  }
  taper(wheel, bronze, 0, 0, 0, 0.22, 0.22, 0.46).rotation.x = PI / 2;
  for (let i = 1; i <= 3; i++) rod(p, coal, [-0.3, 0.52, 0.33], [1.2 * i, 0.28, -1.21 + i * 0.44], 0.11);
}

function baggage(p: T.Group) {
  for (let i = 0; i < 3; i++) {
    const crate = group(p, i === 2 ? 0.22 : i * 1.38 - 0.63, i === 2 ? 1.13 : 0, i === 2 ? 0.13 : 0);
    crate.rotation.y = i * 0.14;
    box(crate, pine, 0, 0.51, 0, 1.22, 1.1, 1.1);
    for (const s of sides) {
      box(crate, oak, s * 0.51, 0.51, 0, 0.12, 1.19, 1.19);
      box(crate, oak, 0, 0.5 + s * 0.48, 0.56, 1.13, 0.1, 0.08);
    }
    box(crate, linen, 0, 0.51, 0.59, 0.093, 1.22, 0.067).rotation.z = 0.82;
  }
  for (let i = 0; i < 2; i++) {
    const barrel = group(p, -1.9, 0, i * 0.92 - 0.58);
    taper(barrel, oak, 0, 0.63, 0, 0.46, 0.46, 1.34, 9);
    for (const y of [0.21, 1.07]) taper(barrel, iron, 0, y, 0, 0.49, 0.49, 0.12, 9);
  }
}

export function kromSiege(scene: T.Scene, n: North, height: (x: number, z: number) => number): Tick {
  if (n.zone === 'castle') {
    honors(scene, n);
    return () => {};
  }
  if (n.zone !== 'pursuit' || conquered(n)) return () => {};
  const base = group(scene);
  const fixed = group(base);
  const rand = randomSequence(23571);
  const wind: Tick[] = [];
  const flames: { x: number; y: number; z: number; size: number; smoke: boolean }[] = [];
  const ground = (x: number, z: number) => group(fixed, x, height(x, z), z);
  function standard(x: number, z: number, cloth: string, length: number) {
    const pole = ground(x, z);
    rod(pole, oak, [0, -0.14, 0], [0, 4.3, 0], 0.076);
    for (const y of [0.41, 3, 4.31]) taper(pole, bronze, 0, y, 0, 0.115, 0.115, 0.15, 6);
    rock(pole, gold, 0, 4.64, 0, 0.14, 0.39, 0.14, true);
    wind.push(pennant(group(base, x, height(x, z) + 4.2, z), cloth, length));
  }
  function campfire(x: number, z: number, size: number) {
    const p = ground(x, z);
    for (let i = 0; i < 11; i++) {
      const a = (i * PI * 2) / 11;
      rock(p, i % 2 ? '#524347' : '#766055', size * cos(a), 0.16, size * sin(a), 0.34, 0.28, 0.29);
    }
    for (let j = -1; j < 2; j++) rod(p, coal, [j * 0.54, 0, -0.62], [-j * 0.41, 0.61, 0.46], 0.15);
    flames.push({ x, y: height(x, z) + 0.28, z, size, smoke: true });
  }
  // Earth banks, shattered shafts and scorched impact rings. Leave the firing lanes open.
  function scar(x: number, z: number, r: number, deep: boolean) {
    const p = ground(x, z);
    p.rotation.y = rand() * PI;
    p.scale.z = 0.66 + rand() * 0.31;
    const level = height(x, z);
    for (let i = 0; i < 3; i++) {
      const radius = r * (1 - i * 0.22);
      taper(
        p,
        deep ? ['#684933', '#493038', '#2b222d'][i] : ['#987348', '#80563c', '#774236'][i],
        0,
        -0.073 + i * 0.013,
        0,
        radius,
        radius,
        0.045,
        12,
      );
    }
    for (let i = 0; i < 14; i++) {
      const a = 2.4 * i,
        q = r * (0.85 + rand() * 0.51),
        w = 0.11 + rand() * 0.27;
      const c = deep ? (i % 3 ? coal : '#593933') : i % 3 ? oak : '#8d6850';
      rock(p, c, cos(a) * q, 0.015, sin(a) * q, w, w * 0.61, w * 0.72);
    }
    if (deep) {
      for (let i = 0; i < 4; i++) {
        const piece = group(p, 0.54 * sin(i * 2.7), 0.12, 0.66 * cos(i * 2.7));
        piece.rotation.y = i * 1.42;
        box(piece, i === 2 ? '!#ed621e' : coal, 0, 0, 0, 0.23, 0.19, r * (0.66 + rand() * 0.55)).rotation.x =
          -0.19;
      }
      flames.push({ x, y: level + 0.21, z, size: 0.72, smoke: true });
    }
  }
  for (const [x, z, r, fire] of [
    [74, 54, 1.61, 1],
    [88, 62, 1.81, 0],
    [128, 56, 2, 0],
    [110, 56, 2.18, 1],
    [94, 55, 1.4, 1],
    [114, 64, 1.61, 0],
    [125, 63, 2.13, 1],
    [76, 66, 1.39, 0],
    [105, 60, 1.24, 0],
    [92, 70, 1.94, 0],
  ])
    scar(x, z, r, !!fire);
  for (const [x, z, angle] of [
    [91, 57, 0.29],
    [109, 62, -0.27],
    [75, 59, -0.41],
    [124.9, 57, 0.28],
  ]) {
    const stakes = ground(x, z);
    stakes.rotation.y = angle;
    barricade(stakes, x === 91 || x === 124.9);
  }
  brokenCart(ground(88.8, 62.1));
  const other = ground(125.3, 62.59);
  other.rotation.y = 2.21;
  brokenCart(other);
  standard(93.5, 57.4, red, 2.5);
  standard(106.8, 59, red, 2.82);
  for (const [x, z, angle] of [
    [73.8, 72, 0.19],
    [107.3, 70.7, -0.14],
    [126, 70, -0.34],
  ]) {
    const p = ground(x, z);
    p.rotation.y = angle;
    tent(p);
    wind.push(pennant(group(base, x, height(x, z) + 4.51, z), blue, 1.86));
  }
  baggage(ground(89.1, 69.45));
  baggage(ground(124.7, 74.3));
  baggage(ground(112.5, 68.2));
  campfire(92, 67, 0.93);
  campfire(107.4, 66.15, 0.85);
  campfire(73.7, 67, 1.07);
  for (const [x, z] of [
    [75.8, 74.4],
    [104.2, 72.5],
    [122.5, 72.4],
  ])
    standard(x, z, blue, 2.71);
  for (const { x: mid } of batteries) {
    const p = ground(mid, 68);
    for (let i = -3; i <= 3; i++) {
      const board = box(p, i % 2 ? '#784536' : '#945037', 0, -0.11, i * 0.61, 3.7, 0.175, 0.55);
      board.rotation.y = rand() * 0.04;
      for (const side of sides) box(p, iron, side * 1.5, -0.026, i * 0.61, 0.118, 0.043, 0.118);
    }
  }
  for (let i = 0; i < 54; i++) {
    const x = 71 + rand() * 57,
      z = 52.5 + rand() * 12;
    if (batteries.some((a) => abs(a.x - x) < 2.9)) continue;
    const arrow = ground(x, z);
    arrow.rotation.z = 0.28 + rand() * 0.71;
    rod(arrow, pine, [0, 0, 0], [0, 0.91, 0], 0.029);
    box(arrow, rand() > 0.42 ? red : linen, 0, 0.83, 0, 0.09, 0.19, 0.075);
  }
  const burn = fires(group(base), flames);
  bake(fixed);
  fixed.traverse((node) => {
    if (node instanceof T.Mesh && node.material instanceof T.MeshStandardMaterial) node.castShadow = true;
  });
  return (t: number) => {
    for (const move of wind) move(t);
    burn(t);
  };
}
