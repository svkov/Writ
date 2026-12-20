import * as T from 'three';
import { walkable } from '../core/kingdom';
import { bake, box, group, rock, rod, taper } from './geometry';
import { trailDistance, trailSegments } from './kingdomGround';
import { groundHeight, streamDistance, streamX } from './kingdomHeight';
import { randomSequence } from './scenery';

type Trails = typeof trailSegments;

function crossings(p: T.Group, trails: Trails) {
  const planks = ['#b26839', '#965435', '#bd7842', '#a7623c'];
  const timber = '#623528',
    rope = '#ecc284';
  for (const { x, z, dx, dz } of trails) {
    if (z < 91 || x > 36) continue;
    const a = x - streamX(z),
      b = x + dx - streamX(z + dz);
    if (a >= 0 || b < 0) continue;
    const t = a / (a - b);
    const bridge = group(p, x + dx * t, 0, z + dz * t);
    bridge.rotation.y = -Math.atan2(dz, dx);
    for (let i = -7; i <= 7; i++) {
      const tone = planks[(i + 7) % planks.length];
      // Short sections let each board follow the change in grade at the banks.
      for (let j = -2; j <= 2; j++) box(bridge, tone, i * 0.39, -0.06, j * 0.6, 0.367, 0.15, 0.6);
      for (const side of [-1, 1]) {
        box(bridge, timber, i * 0.39, 0.044, side * 1.41, 0.39, 0.18, 0.16);
        if (i % 2) taper(bridge, '#493236', i * 0.39, 0.021, side * 1.11, 0.055, 0.055, 0.034, 6);
      }
    }
    for (const edge of [-1.43, 1.43]) {
      for (const u of [-2.71, 0, 2.71]) {
        taper(bridge, timber, u, 0.26, edge, 0.17, 0.15, 1.17);
        taper(bridge, '#d98b4d', u, 0.85, edge, 0.15, 0.15, 0.05);
        for (const h of [0.59, 0.71]) taper(bridge, rope, u, h, edge, 0.181, 0.181, 0.08);
        if (u === 0) continue;
        rod(bridge, rope, [0, 0.65, edge], [u / 2, 0.44, edge], 0.049);
        rod(bridge, rope, [u / 2, 0.44, edge], [u, 0.65, edge], 0.049);
      }
    }
  }
}

function banks(p: T.Group, trails: Trails) {
  const rand = randomSequence(1452);
  for (const side of [-1, 1]) {
    for (let z = 91 + rand(); z < 158; z += 1.65 + 1.85 * rand()) {
      const center = streamX(z);
      const x = center - side * streamDistance(center, z);
      if (!walkable({ x, z }) || trailDistance(x, z, trails) < 2.28) continue;
      if (rand() < 0.33) {
        const pad = group(p, x - side * 0.69, -0.036, z);
        taper(pad, '#548040', 0, 0, 0, 0.29, 0.31, 0.045, 8);
        taper(pad, '#7b993b', 0.31 * side, 0, 0.31, 0.21, 0.22, 0.038, 7);
        for (let j = 0; j < 5; j++) {
          const a = (j * Math.PI * 2) / 5;
          rock(pad, '#ffe4d7', 0.114 * Math.sin(a), 0.105, 0.114 * Math.cos(a), 0.11, 0.128, 0.11, true);
        }
        rock(pad, '#ffc124', 0, 0.178, 0, 0.097, 0.093, 0.097);
      } else {
        const r = 0.24 + rand() * 0.42;
        rock(p, '#5c6e69', x, -0.04, z, r, r * 0.73, r * 0.81);
        rock(p, '#8a8b76', x - side * r * 0.76, -0.04, z - r * 0.47, 0.27, 0.17, 0.25);
        for (let j = 0; j < 6; j++) {
          const h = 0.45 + rand() * 0.53,
            u = x + (rand() - 0.4) * 0.58;
          const blade = taper(p, j % 2 ? '#829626' : '#4a7e37', u, h * 0.32, z + 0.52, 0.114, 0, h, 4);
          blade.rotation.z = 0.52 * Math.cos(j);
          blade.rotation.x = 0.38 * Math.sin(j);
        }
      }
    }
  }
}

export function kingdomStream(parent: T.Group) {
  const p = group(parent);
  const trails = trailSegments;
  crossings(p, trails);
  banks(p, trails);
  bake(p);
  for (const mesh of p.children) {
    if (!(mesh instanceof T.Mesh)) continue;
    const v = mesh.geometry.getAttribute('position');
    for (let i = 0; i < v.count; i++) v.setY(i, v.getY(i) + groundHeight(v.getX(i), v.getZ(i)));
  }

  const rand = randomSequence(207);
  const ripples = Array.from({ length: 83 }, () => ({
    z: 91 + rand() * 67,
    side: (rand() - 0.5) * 1.5,
    width: 0.14 + rand() * 0.36,
    speed: 0.34 + rand() * 0.45,
  }));
  const water = new T.BufferGeometry();
  const v = new T.BufferAttribute(new Float32Array(ripples.length * 12), 3).setUsage(T.DynamicDrawUsage);
  water.setAttribute('position', v);
  water.setIndex(ripples.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((j) => i * 4 + j)));
  const glint = new T.MeshBasicMaterial({ transparent: true, opacity: 0.63, depthWrite: false });
  parent.add(new T.Mesh(water, glint));
  const vertex = (i: number, x: number, z: number) => v.setXYZ(i, x, groundHeight(x, z) - 0.029, z);
  return (time: number) => {
    ripples.forEach((s, i) => {
      const phase = (time * s.speed + s.z) % 1;
      const z = s.z + 0.73 * phase,
        x = streamX(z) + s.side;
      const w = s.width * Math.sin(Math.PI * phase);
      vertex(i * 4, x - w, z);
      vertex(i * 4 + 1, x, z + 0.22 * w);
      vertex(i * 4 + 2, x + w, z);
      vertex(i * 4 + 3, x, z - 0.04 * w);
    });
    v.needsUpdate = true;
  };
}
