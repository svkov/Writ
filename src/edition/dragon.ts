import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
  type Group,
} from 'three';
import { bake, group, glow, rock, rod, taper } from './geometry';

const hide = '#6e233c',
  dark = '#34203a',
  flame = '#e35129',
  cheek = '#ae2e32',
  ivory = '#ffe1a0';
const sides = [-1, 1];
type Point = [number, number, number];

function wing(back: Group, side: number) {
  const hinge = group(back, 16 * side, 12, 4);
  const fan = group(hinge);
  fan.scale.x = side;
  const elbow: Point = [27, 35, -5];
  const rays: Point[] = [
    [88, 14, -23],
    [72, -3, -44],
    [46, -12, -57],
    [20, -17, -48],
    [-1, -6, -28],
  ];
  const skin: number[] = [],
    colors: number[] = [];
  function panel(a: Point, b: Point, c: Point, color: number) {
    skin.push(...a, ...b, ...c);
    const tint = new Color(color);
    for (let i = 0; i < 3; i++) colors.push(tint.r, tint.g, tint.b);
  }
  rod(fan, dark, [0, 0, 0], elbow, 4.7);
  rod(fan, cheek, [0, 1.9, 1.9], elbow, 3.8);
  rock(fan, flame, ...elbow, 6, 5, 5);
  taper(fan, ivory, 29, 40, -5, 3.8, 0, 14, 5).rotation.z = -0.42;
  panel([0, 0, 0], elbow, rays[rays.length - 1], 0x84273b);
  for (const [i, tip] of rays.entries()) {
    rod(fan, dark, elbow, tip, i === 0 ? 3.9 : 1.55);
    rock(fan, ivory, ...tip, 1.8, 4, 1.8, true).rotation.z = 0.56;
    if (i === 0) continue;
    const prev = rays[i - 1];
    const fold: Point = [(tip[0] + prev[0]) / 2, (tip[1] + prev[1]) / 2 + 7, (tip[2] + prev[2]) / 2 + 4];
    panel(elbow, prev, fold, 0xdf4b32);
    panel(elbow, fold, tip, 0xad263a);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(skin, 3));
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  fan.add(
    new Mesh(
      geo,
      new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, flatShading: true, roughness: 0.87 }),
    ),
  );
  bake(fan);
  return hinge;
}

export function arkat(root: Group, muzzle: Group) {
  const chest = group(root, 0, 42);
  rock(chest, hide, 0, -4, -1, 25, 24, 39);
  rock(chest, cheek, 0, 1, 16, 24, 25, 24);
  for (let i = 0; i < 5; i++) {
    rock(chest, i % 2 ? dark : hide, 0, 15 - i * 1.6, 15 - i * 11, 16, 12, 12);
    rock(chest, i % 2 ? flame : ivory, 0, 29 - i * 2.7, 14 - i * 11, 4, 12, 4, true).rotation.x = -0.52;
    rock(chest, i % 2 ? '#e49545' : '#b5572f', 0, -16 + i * 6, 24 + i * 2.5, 17 - i, 6, 9);
  }
  const wings = sides.map((s) => wing(chest, s));
  const tail: Group[] = [];
  let segment = group(chest, 0, -6, -30);
  for (let i = 0; i < 7; i++) {
    const width = 12 - i * 1.42;
    rock(segment, i % 2 ? hide : cheek, 0, 0, -6, width, width, 11);
    rock(segment, flame, 0, width, -6, 2, width * 0.68, 3, true).rotation.x = -0.52;
    bake(segment);
    tail.push(segment);
    segment = group(segment, 0, 0, -11);
  }
  rock(segment, ivory, 0, 0, -6, 4, 3, 11, true);
  bake(segment);
  const legs: Group[] = [];
  for (const s of sides)
    for (const fore of sides) {
      const hip = group(root, 18 * s, 32, fore * 20);
      const knee: Point = [s * 5, -12, fore * 7];
      rock(hip, hide, 0, 0, 0, 10, 14, 12);
      rod(hip, cheek, [0, 0, 0], knee, 8.5);
      rod(hip, dark, knee, [s * 4, -26, 4], 5.8);
      rock(hip, dark, s * 4, -26, 7, 9, 6.6, 11);
      for (let toe = -1; toe <= 1; toe++)
        rock(hip, ivory, s * 4 + toe * 5, -28, 16 - Math.abs(toe) * 2, 2.1, 2.6, 6, true).rotation.x = 0.33;
      bake(hip);
      legs.push(hip);
    }
  const neck = group(chest, 0, 3, 20);
  rock(neck, hide, 0, 13, 9, 15, 23, 14).rotation.x = 0.58;
  for (let i = 0; i < 3; i++) {
    rock(neck, i === 0 ? '#d27837' : '#ffb251', 0, 10 + 6 * i, 21 + i * 2, 11 - i, 5, 5);
    rock(neck, dark, 0, 16 + 6 * i, -4 + i * 3, 5, 5, 11, true).rotation.x = 0.41;
  }
  const head = group(neck, 0, 31, 20);
  rock(head, cheek, 0, 0, 1, 18, 16, 19);
  rock(head, hide, 0, 5, -4, 17, 13, 15);
  rock(head, cheek, 0, -5, 19, 13, 8, 15);
  rock(head, dark, 0, -5, 29, 12, 5, 7);
  rock(head, '!#ffb236', 0, 14, 11, 3.8, 7.3, 4, true).rotation.x = -0.42;
  const jaw = group(head, 0, -12, 7);
  rock(jaw, dark, 0, -2, 9, 12, 4.4, 18);
  rock(jaw, '!#f34829', 0, 1.4, 11, 9, 2, 14);
  for (const s of sides) {
    rod(head, dark, [12 * s, 8, -2], [21 * s, 16, -14], 5.5);
    taper(head, ivory, 21 * s, 21, -20, 5, 0, 23, 6).rotation.set(-0.88, 0, -0.23 * s);
    for (let j = 0; j < 3; j++)
      rock(head, j === 2 ? flame : hide, s * (16 + j * 1.8), -5 + j * 7, -4, 6, 7, 14, true).rotation.y =
        -0.8 * s;
    rock(head, dark, s * 11, 0, 13, 7.4, 6.6, 5);
    rock(head, '!#ffca28', s * 11, 0, 15, 4.7, 4.1, 4.7);
    rock(head, dark, s * 11.8, 0, 19, 1, 3.3, 1.1, true);
    rock(head, flame, s * 11, 5, 14, 10, 3.5, 4, true).rotation.z = s * 0.47;
    rock(head, '!#ff7026', s * 6, -3.3, 34, 2, 1.4, 1);
    taper(head, ivory, s * 9, -13, 22, 0.18, 2.2, 9, 5);
    taper(jaw, ivory, s * 7, 3, 22, 2.1, 0, 7, 5);
  }
  const breath = group(head, 0, -13, 28);
  rock(breath, '!#ff7625', 0, 0, 11, 8, 6, 21, true);
  rock(breath, '!#fff097', 0, 0, 18, 5, 4, 23, true);
  const bloom = glow(breath, '#ff592c', 0, 0, 14, 82);
  muzzle.position.set(0, -12, 34);
  head.add(muzzle);
  for (const part of [breath, jaw, head, neck, chest]) bake(part);
  return (
    t: number,
    yaw: number,
    pitch: number,
    charge: number,
    strike: number,
    hit: boolean,
    stride: number,
    run: number,
  ) => {
    const inhale = Math.sin(2.6 * t);
    chest.position.y = 42 + 1.6 * inhale + 3 * charge;
    chest.position.z = hit ? -4 : 4 * strike;
    chest.rotation.x = -0.06 * charge + 0.12 * strike;
    neck.rotation.x = -0.06 * inhale - 0.31 * charge + 0.18 * strike;
    neck.rotation.y = 0.07 * Math.sin(t) + yaw * 0.65;
    head.rotation.set(-0.12 * inhale - pitch * 0.6, yaw * 0.29, hit ? -0.14 : 0);
    jaw.rotation.x = 0.11 + 0.05 * inhale + 0.34 * charge + 0.5 * strike;
    breath.visible = strike > 0.01;
    breath.scale.setScalar(strike);
    bloom.material.opacity = 0.8 * strike;
    wings.forEach((v, i) => {
      const s = sides[i];
      v.rotation.z = s * (0.15 * Math.sin(t * 2.15) - 0.07 + 0.31 * charge - 0.27 * strike);
      v.rotation.y = s * (0.21 + 0.06 * inhale - 0.17 * charge);
    });
    tail.forEach((v, i) => {
      v.rotation.y = 0.123 * Math.sin(t * 1.55 - i * 0.48) + 0.089;
      v.rotation.x = i < 2 ? -0.2 : 0.12 + 0.072 * Math.sin(t * 1.46 - i * 0.36);
    });
    legs.forEach((v, i) => {
      const step = Math.sin(stride) * run * ([0, 3].includes(i) ? 1 : -1);
      v.rotation.x = step * 0.31;
      v.position.y = 32 + Math.max(0, step) * 5;
    });
  };
}
