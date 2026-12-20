import * as T from 'three';
import { distance, obstacles, places, region } from '../core/kingdom';
import { seaLevel, trailDistance, trailSegments } from './kingdomGround';
import { groundHeight, groundInset, streamDistance } from './kingdomHeight';
import { randomSequence } from './scenery';

// Keep the low cover passable. Only the larger groups in kingdomLand block travel.
export function kingdomNature(parent: T.Group) {
  const rand = randomSequence(41395);
  const trails = trailSegments;
  const sites = Object.values(places);
  const stone = new T.IcosahedronGeometry(1, 0),
    cone = new T.ConeGeometry(1, 1, 6);
  const material = new T.MeshStandardMaterial({ roughness: 1, flatShading: true });
  const transform = new T.Object3D();
  const patches = new Map<number, { shape: T.BufferGeometry; poses: T.Matrix4[]; colors: number[] }>();
  function add(
    shape: T.BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    lean = 0,
  ) {
    // Split instances by location as well as geometry for camera and shadow culling.
    const key = Math.floor(z / 32) * 32 + Math.floor(x / 32) * 2 + Number(shape === cone);
    let batch = patches.get(key);
    if (!batch) {
      batch = { shape, poses: [], colors: [] };
      patches.set(key, batch);
    }
    transform.position.set(x, y, z);
    transform.scale.set(rx, ry, rz);
    transform.rotation.set(0, rand() * 6.28, lean, 'ZXY');
    transform.updateMatrix();
    batch.poses.push(transform.matrix.clone());
    batch.colors.push(color);
  }

  function shrubs(x: number, z: number, size: number, heather: boolean) {
    const leaves = heather ? [0x25424b, 0x306364, 0x558072] : [0x28583b, 0x4c823e, 0x83a636];
    const flowers = heather ? 0xb47cce : rand() < 0.5 ? 0xf36639 : 0xf5c354;
    for (let i = 0; i < 5; i++) {
      const px = x + size * Math.cos(i * 2.4) * i * 0.37;
      const pz = z + size * Math.sin(i * 2.4) * i * 0.24;
      const y = groundHeight(px, pz);
      const r = size * (0.91 - 0.098 * i);
      add(stone, leaves[i % 3], px, y + r * 0.27, pz, r, r * 0.91, r * 0.86);
      if (i % 2) continue;
      for (let j = -1; j <= 1; j++) {
        const h = r * (0.84 + rand() * 0.16);
        add(
          stone,
          flowers,
          px + j * 0.35 * r,
          y + h,
          pz + 0.24 * r,
          0.105,
          heather ? 0.24 : 0.1,
          0.1,
          -j * 0.37,
        );
      }
    }
  }

  function reeds(x: number, z: number, size: number) {
    for (let i = -4; i <= 4; i++) {
      const px = x + size * i * 0.31,
        pz = z + rand() * size;
      const y = groundHeight(px, pz),
        h = size * (0.91 + rand() * 0.85);
      add(cone, i % 2 ? 0x889539 : 0x496439, px, y + h * 0.41, pz, 0.13, h, 0.12, -i * 0.13);
      if (i % 2) {
        add(stone, 0xaf6432, px + h * 0.06 * i, y + h * 0.87, pz, 0.085, 0.21, 0.086, -i * 0.13);
      }
    }
  }

  function outcrop(x: number, z: number, size: number, sea = false) {
    const zone = region({ x, z });
    const frost = zone === 3,
      basalt = zone === 2;
    const base = frost ? 0x527693 : basalt ? 0x492b39 : 0x404c60;
    const cap = frost ? 0xd7faff : basalt ? 0xb34a31 : 0x487772;
    for (let i = 0; i < 6; i++) {
      const r = size * (1.13 - 0.15 * i);
      const px = x + Math.cos(i * 2.4) * size * i * 0.41;
      const pz = z + Math.sin(i * 2.4) * size * i * 0.25;
      const y = sea ? seaLevel - 0.05 : groundHeight(px, pz) - groundInset;
      const h = r * (0.43 + rand() * (basalt ? 1.15 : 0.73));
      add(stone, base, px, y, pz, r, h, r * 0.84, -0.21);
      if (i % 3 === 0) add(stone, cap, px + 0.1 * h, y + h * 0.62, pz, r * 0.76, h * 0.37, r * 0.65, -0.14);
    }
  }

  for (let i = 0; i < 1120; i++) {
    const p = { x: 1 + rand() * 198, z: 1 + rand() * 158 };
    const { x, z } = p;
    if (streamDistance(x, z) < 1.35 || sites.some((site) => distance(p, site) < 3.4)) continue;
    if (obstacles.some((o) => distance(p, o) < o.r + 0.56)) continue;
    const road = trailDistance(x, z, trails);
    if (road < 2.65 || (road < 4.2 && rand() < 0.65)) continue;
    const size = Math.min(0.35 + rand() * 0.61, (road - 1.55) * 0.42);
    const zone = region(p);
    if (zone === 1 || (zone === 4 && rand() < 0.48)) shrubs(x, z, size, zone === 4);
    else if (zone === 2 && x < 146 && rand() < 0.72) reeds(x, z, size);
    else if (zone === 3 && rand() < 0.32) {
      for (let j = 0; j < 3; j++) {
        const px = x + (j - 1) * (0.72 + 0.24 * Math.sin(z + j)),
          pz = z + rand() * 1.24 - 0.62;
        const y = groundHeight(px, pz),
          h = size * (j === 1 ? 1.94 : 1.21 + Math.cos(x + j) * 0.45);
        add(cone, 0x255265, px, y + h * 0.35, pz, h * 0.39, h, h * 0.39);
        add(cone, 0xd8f7ff, px, y + h * 0.71, pz, h * 0.31, h * 0.77, h * 0.31);
      }
    } else outcrop(x, z, size);
  }
  for (let i = 0; i < 135; i++) {
    const offshore = 4.6 + rand() * 8;
    const x = i % 2 ? rand() * 200 : i % 4 === 0 ? -offshore : 200 + offshore;
    const z = i % 2 ? (i % 4 === 1 ? -offshore : 160 + offshore) : rand() * 160;
    if (distance({ x, z }, places.npc_side2) > 11) outcrop(x, z, 0.6 + rand() * 1.57, true);
  }
  const tint = new T.Color();
  for (const { shape, poses, colors } of patches.values()) {
    const batch = new T.InstancedMesh(shape, material, poses.length);
    poses.forEach((pose, i) => {
      batch.setMatrixAt(i, pose);
      batch.setColorAt(i, tint.setHex(colors[i]));
    });
    batch.computeBoundingSphere();
    parent.add(batch);
  }
}
