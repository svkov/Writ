import * as T from 'three';
import { distance, obstacles, type Point } from '../core/kingdom';
import { groundHeight } from './kingdomHeight';

type Species = 'butterfly' | 'dragonfly' | 'gull' | 'raven';
type Habitat = Point & { kind: Species; bird: boolean; seed: number; radius: number; height: number };
const { sin, cos, abs, min, max } = Math;
const sides = [-1, 1];

function colonies(kind: Species, centers: [number, number][]) {
  const bird = kind === 'gull' || kind === 'raven';
  return centers
    .map(([x, z]) => {
      const seed = x * 2.45 + z * 0.79;
      let radius = bird ? 6.7 + sin(seed) : 1.65;
      let height = groundHeight(x, z) + 6.5;
      // Keep a level flight path above the tallest cover anywhere in a bird's orbit.
      for (const o of obstacles) {
        const gap = distance({ x, z }, o) - o.r;
        if (!bird) radius = min(radius, gap - 0.62);
        else if (gap < radius + 1.4) height = max(height, groundHeight(o.x, o.z) + 9);
      }
      return { kind, bird, x, z, seed, radius, height };
    })
    .filter((site) => site.radius > 0.55);
}

export function kingdomWildlife(parent: T.Group): (time: number, focus: Point) => void {
  const sites = [
    ...colonies('butterfly', [
      [17, 129],
      [32, 134],
      [42, 101],
      [57, 113],
      [74, 130],
      [79, 99],
      [65, 148],
      [53, 88],
      [17, 95],
      [89, 147],
    ]),
    ...colonies('dragonfly', [
      [110, 122],
      [117, 141],
      [130, 131],
      [142, 138],
      [133, 102],
      [105, 106],
    ]),
    ...colonies('gull', [
      [6, 24],
      [26, 6],
      [9, 58],
      [67, 7],
      [105, 161],
      [128, 159],
      [10, 115],
    ]),
    ...colonies('raven', [
      [139, 44],
      [114, 47],
      [171, 51],
      [157, 26],
      [77, 39],
    ]),
  ];
  return wildlife(parent, sites, groundHeight);
}

export function wildlife(parent: T.Group, sites: Habitat[], altitude: (x: number, z: number) => number) {
  // All bodies and articulated wings share one dynamic instance buffer.
  const flock = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshStandardMaterial({ flatShading: true }),
    sites.length * 3 * 8,
  );
  flock.instanceMatrix.setUsage(T.DynamicDrawUsage);
  flock.frustumCulled = false;
  flock.count = 0;
  parent.add(flock);
  const body = new T.Object3D(),
    part = new T.Object3D();
  const world = new T.Matrix4(),
    paint = new T.Color();
  let count = 0;
  function piece(color: number, x: number, y: number, z: number, w: number, h: number, d: number, roll = 0) {
    part.position.set(x, y, z);
    part.rotation.z = roll;
    part.scale.set(w, h, d);
    part.updateMatrix();
    flock.setMatrixAt(count, world.multiplyMatrices(body.matrix, part.matrix));
    flock.setColorAt(count++, paint.setHex(color));
  }
  function bird(gull: boolean, t: number) {
    const feather = gull ? 0xfff9e9 : 0x383654,
      tip = gull ? 0x657894 : 0x201e33;
    const flap = 0.17 + 0.78 * sin(t * 6.7) * max(0, sin(t * 0.85)) ** 2;
    const bend = 0.63 * flap - 0.26;
    piece(feather, 0, 0, 0, 0.15, 0.14, 0.51);
    piece(feather, 0, 0.08, 0.35, 0.12, 0.12, 0.17);
    piece(gull ? 0xffac37 : 0x181825, 0, 0.07, 0.51, 0.062, 0.045, 0.13);
    piece(tip, 0, 0, -0.44, 0.18, 0.05, 0.23);
    for (const s of sides) {
      const x = s * 0.27 * cos(flap),
        y = 0.27 * sin(flap);
      piece(feather, x, y, 0.02, 0.36, 0.075, 0.27, s * flap);
      piece(tip, x * 2 + s * 0.26 * cos(bend), y * 2 + 0.26 * sin(bend), -0.05, 0.36, 0.052, 0.18, s * bend);
    }
  }
  function insect(dragon: boolean, t: number, warm: boolean) {
    const flap = dragon ? 0.23 + 0.31 * sin(39 * t) : 0.72 + 0.67 * sin(18 * t);
    const front = dragon ? 0xabfff7 : warm ? 0xffb52c : 0x6ef3ff;
    const hind = dragon ? 0x77cde9 : warm ? 0xff663c : 0x5084ff;
    piece(dragon ? 0x187577 : 0x462248, 0, 0, -0.05, 0.05, 0.05, dragon ? 0.39 : 0.17);
    for (const s of sides) {
      const x = s * cos(flap),
        y = sin(flap);
      const r = dragon ? 0.27 : 0.2;
      piece(front, x * r, y * r, 0.072, r + 0.025, 0.046, dragon ? 0.08 : 0.19, s * flap);
      piece(hind, x * 0.15, y * 0.15, -0.093, dragon ? 0.27 : 0.17, 0.04, dragon ? 0.065 : 0.14, s * flap);
    }
  }
  return (time: number, focus: Point) => {
    count = 0;
    for (const site of sites) {
      if (abs(focus.x - site.x) > 48 || abs(focus.z - site.z) > 48) continue;
      const { kind, bird: soaring, seed, radius } = site;
      for (let i = 0; i < (cos(seed) > 0 ? 3 : 2); i++) {
        const phase = seed + i * 2.35;
        const t = time * (1 + 0.09 * cos(phase)) + phase;
        const a = soaring ? seed + time * (0.46 + 0.1 * sin(seed)) + i * 0.48 : t + 0.36 * sin(t * 2.45);
        const r = radius * (1 - 0.13 * i);
        const x = site.x + r * sin(a),
          z = site.z + r * 0.72 * cos(a);
        const y = soaring ? site.height + sin(t) * 0.56 : altitude(x, z) + 0.91 + 0.23 * sin(3 * t);
        body.position.set(x, y, z);
        body.rotation.set(0, Math.atan2(cos(a), -0.72 * sin(a)), soaring ? -0.24 : sin(t) * 0.27, 'YXZ');
        body.updateMatrix();
        if (soaring) bird(kind === 'gull', t);
        else insect(kind === 'dragonfly', t, i !== 1);
      }
    }
    flock.count = count;
    flock.instanceMatrix.needsUpdate = true;
    if (flock.instanceColor) flock.instanceColor.needsUpdate = true;
  };
}
