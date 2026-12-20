import * as T from 'three';
import { bounds, regionNumber, type Zone } from '../core/north';
import { roadsFor, shoreDistance, type Site } from '../core/northSites';
import { distance, type Point } from '../core/kingdom';
import { bake, box, glow, group, rock, rod, taper } from './geometry';
import { randomSequence } from './scenery';
import { mechanicStall, pavilion } from './kingdomBuildings';

const { sin, cos, min, max } = Math;
const climates = {
  pine: [0x234740, 0x88a761, 0xc79962, 0x1d483c, 0x4b804a, 0xffc362],
  amber: [0x3c5637, 0xb6b141, 0xd59756, 0x952f24, 0xe97821, 0xffce44],
  fire: [0x382239, 0x874135, 0xb27152, 0x382337, 0x6d3543, 0xff692b],
  ice: [0x5084a7, 0xe4faf5, 0x82a8bf, 0x2d4767, 0x60b1bb, 0xe2fcff],
  storm: [0x19566a, 0x548875, 0xe1b671, 0x313961, 0x397069, 0x82f4ec],
  tomb: [0x162436, 0x494958, 0x756467, 0x22243c, 0x363b56, 0x73ecf8],
};
function climate(zone: Zone) {
  if (zone === 'crypt') return 'tomb';
  if (zone === 'mage') return 'storm';
  if (zone === 'dragon' || zone === 'engineer') return 'fire';
  return (['pine', 'amber', 'fire', 'ice', 'storm'] as const)[regionNumber(zone)];
}
export function elevation(zone: Zone, x: number, z: number) {
  if (zone === 'castle' || zone === 'crypt' || (zone === 'pursuit' && z < 82)) return 0;
  if (zone === 'pursuit' && shoreDistance(x, z) < 0)
    return -0.76 * T.MathUtils.smoothstep(-shoreDistance(x, z), 0, 1.4);
  const inland = zone === 'pursuit' ? T.MathUtils.smoothstep(shoreDistance(x, z), 4, 17) : 1;
  const grade = zone === 'pursuit' ? T.MathUtils.smoothstep(z, 82, 106) : 1;
  return (
    inland *
    grade *
    (2.5 +
      1.23 * sin(x * 0.129 + z * 0.085) +
      0.96 * cos(z * 0.177 - x * 0.069) +
      0.33 * sin(z * 0.43 + x * 0.2) +
      1.48 * cos(x * 0.061 + z * 0.09))
  );
}
function trailDist(paths: Point[][], x: number, z: number) {
  let d = 50;
  for (const path of paths)
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i],
        dx = b.x - a.x,
        dz = b.z - a.z;
      const t = max(0, min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
      d = min(d, (x - a.x - dx * t) ** 2 + (z - a.z - dz * t) ** 2);
    }
  return Math.sqrt(d);
}

export function paintNorth(parent: T.Group, zone: Zone, sites: Site[]) {
  const { width, depth } = bounds(zone);
  const biome = climate(zone);
  const [low, high, road, dark, mid, tip] = climates[biome].map((c) => new T.Color(c));
  const stone = biome === 'fire' ? 0x372336 : biome === 'ice' ? 0x63849b : 0x384556;
  const paths = roadsFor(zone);
  const soil = new T.MeshBasicMaterial({ vertexColors: true });
  const shadowMat = new T.ShadowMaterial({ opacity: 0.34, color: 0x091426, depthWrite: false });
  const shape = new T.IcosahedronGeometry(1, 0),
    cone = new T.ConeGeometry(1, 1, 7);
  const mat = new T.MeshStandardMaterial({ roughness: 1, flatShading: true });
  const m = new T.Object3D();
  const water = new T.Color(biome === 'fire' ? 0xea5629 : 0x20819c);
  const lift = (x: number, z: number) => elevation(zone, x, z);
  const scratch = new T.Color(),
    foam = new T.Color(0x9fe5d6),
    shallows = new T.Color();
  const range = zone === 'castle' ? 32 : 0;
  for (let left = zone === 'castle' ? 48 : -32; left < (range ? 145 : width + 30); left += 32) {
    for (let top = range ? -8 : -32; top < (range ? 90 : depth + 30); top += 32) {
      const g = new T.PlaneGeometry(32, 32, 32, 32).rotateX(-Math.PI / 2);
      const positions = g.getAttribute('position');
      const colors = new Float32Array(positions.count * 3);
      const rand = randomSequence(523 + Math.abs(left * 183 + top * 753));
      for (let i = 0; i < positions.count; i++) {
        const x = left + 16 + positions.getX(i),
          z = top + 16 + positions.getZ(i),
          h = lift(x, z);
        const d = trailDist(paths, x, z);
        const daylight = 1 + 0.64 * (lift(x + 0.7, z - 0.7) - lift(x - 0.7, z + 0.7));
        const wave = sin(x * 0.25 + z * 0.16) + cos(z * 0.34 + 1.46 * cos(x * 0.19));
        const c = scratch.copy(low).lerp(high, 0.5 + wave * 0.22);
        const edge = min(x, z, width - x, depth - z) + wave;
        if (biome === 'storm' || biome === 'fire')
          c.lerp(water, T.MathUtils.smoothstep(wave, 1.26, 1.95) * T.MathUtils.smoothstep(d, 4, 9));
        if ((zone === 'castle' || zone === 'pursuit') && z < 54 && x > 69 && x < 131)
          c.setHex((Math.floor(x / 2) + Math.floor(z / 2)) % 2 ? 0x687075 : 0x62676c);
        c.lerp(road, 1 - T.MathUtils.smoothstep(d, 0.95, 2.1));
        if (biome === 'tomb') c.multiplyScalar((Math.floor(x / 2) + Math.floor(z / 2)) % 2 ? 0.92 : 1);
        c.multiplyScalar(max(0.42, daylight) * (0.96 + 0.066 * sin(x * 293.17 + z * 175.72)));
        c.lerp(water, 1 - T.MathUtils.smoothstep(edge, -1, 1.4));
        if (zone === 'pursuit') {
          const coast = shoreDistance(x, z);
          c.lerp(road, 1 - T.MathUtils.smoothstep(coast + wave * 0.54, 0.4, 3.8));
          shallows
            .copy(water)
            .multiplyScalar(1 + wave * 0.12)
            .lerp(foam, T.MathUtils.smoothstep(coast, -4, 0));
          c.lerp(shallows, 1 - T.MathUtils.smoothstep(coast, -1.2, 0.7));
        }
        c.toArray(colors, 3 * i);
        positions.setXYZ(i, x, h - 0.1 - min(1, max(0, -edge)), z);
      }
      g.setAttribute('color', new T.BufferAttribute(colors, 3));
      g.computeVertexNormals();
      const receiver = new T.Mesh(g, shadowMat);
      receiver.position.y = 0.006;
      receiver.receiveShadow = true;
      parent.add(new T.Mesh(g, soil), receiver);
      const batches = [shape, cone].map((geometry) => ({
        geometry,
        poses: [] as T.Matrix4[],
        colors: [] as T.Color[],
      }));
      function place(
        k: number,
        tint: T.Color | number,
        x: number,
        y: number,
        z: number,
        w: number,
        h: number,
        l: number,
        tilt = 0,
      ) {
        m.position.set(x, y, z);
        m.scale.set(w, h, l);
        m.rotation.set(0, rand() * 6.28, tilt, 'ZXY');
        m.updateMatrix();
        batches[k].poses.push(m.matrix.clone());
        batches[k].colors.push(new T.Color(tint));
      }
      for (let i = 0; i < 210; i++) {
        const x = left + rand() * 32,
          z = top + rand() * 32;
        if (x < 0 || x > width || z < 0 || z > depth) continue;
        if (zone === 'pursuit' && shoreDistance(x, z) < 1.9) continue;
        const d = trailDist(paths, x, z),
          y = lift(x, z);
        if (d < 1.6) {
          if (i % 3 === 0) place(0, road, x, y - 0.08, z, 0.17, 0.07, 0.13);
          continue;
        }
        const fort = (zone === 'castle' || zone === 'pursuit') && z < 77 && Math.abs(x - 100) < 34;
        if (i > 52 || fort) {
          const h = rand() * 0.32;
          if (!fort || z > 54)
            place(1, rand() < 0.13 ? tip : mid, x, y, z, 0.086, h + 0.09, 0.08, rand() - 0.5);
          continue;
        }
        const open = d > 4.5 && !sites.some((site) => distance(site, { x, z }) < 4.2);
        const r = 0.29 + rand() * (open ? 1.18 : 0.45);
        if (!open || i > 20 || rand() < 0.4) {
          place(0, stone, x, y - 0.16, z, r, r * 0.75, r * 0.8);
          place(0, mid, x + r * 0.57, y + 0.02, z + 0.23, r * 0.52, r * 0.52, r * 0.61);
          if (biome === 'ice') place(0, tip, x, y + r * 0.29, z, r * 0.88, r * 0.43, r * 0.7);
          continue;
        }
        const size = 0.49 + rand() * 0.85;
        if (biome === 'amber' || (biome === 'pine' && rand() < 0.34)) {
          place(1, 0x603335, x, y + 1.28 * size, z, 0.43 * size, 4 * size, 0.44 * size);
          for (let j = 0; j < 4; j++)
            place(
              0,
              j === 3 ? tip : j === 0 ? dark : mid,
              x + size * cos(j * 2.7),
              y + size * (2.2 + j * 0.54),
              z + 0.53 * sin(j * 2.7),
              size * 1.35,
              size * 1.32,
              size * 1.22,
            );
        } else if (biome === 'fire' || biome === 'tomb' || biome === 'storm') {
          for (let j = -1; j < 2; j++) {
            const h = size * (j ? 1.64 : 3.26);
            place(0, j ? dark : stone, x + j * 0.85, y + h * 0.32, z, size, h, size * 0.86, -j * 0.12);
          }
          place(0, tip, x + 0.62, y + size * 0.81, z + 0.54, 0.31, size * 1.34, 0.32, -0.32);
        } else {
          for (let j = 0; j < 3; j++) {
            const w = size * (1.68 - j * 0.36);
            place(
              1,
              j === 0 ? dark : j === 2 && biome === 'ice' ? tip : mid,
              x,
              y + size * (1.21 + j * 1.19),
              z,
              w,
              size * 2.88,
              w,
            );
          }
        }
      }
      for (const b of batches) {
        if (!b.poses.length) continue;
        const instances = new T.InstancedMesh(b.geometry, mat, b.poses.length);
        b.poses.forEach((v, i) => {
          instances.setMatrixAt(i, v);
          instances.setColorAt(i, b.colors[i]);
        });
        instances.computeBoundingSphere();
        parent.add(instances);
      }
    }
  }
  const props = group(parent);
  const sceneAt = (x: number, z: number) => group(props, x, lift(x, z), z);
  if (zone === 'crypt') {
    for (let i = 0; i < 10; i++)
      for (const s of [-1, 1]) {
        const x = 100 + s * 19,
          z = 15 + i * 9;
        const pillar = sceneAt(x, z);
        taper(pillar, '#32344c', 0, 2.5, 0, 1.29, 0.94, 6, 8);
        for (const y of [0.15, 0.63, 5.26]) taper(pillar, '#ae805d', 0, y, 0, 1.48, 1.49, 0.33, 8);
        rock(pillar, '!#85f8ff', 0, 6.65, 0, 0.66, 1.4, 0.66, true);
        glow(pillar, '#47caff', 0, 6.4, 0, 6, 0.82);
      }
    const tomb = sceneAt(88, 65);
    box(tomb, '#403454', 0, 0.66, 0, 3.8, 1.5, 5);
    box(tomb, '#af987b', 0, 1.52, 0, 4, 0.34, 5.29);
    for (let j = -1; j < 2; j++)
      box(tomb, '!#7bfff0', j * 0.38, 1.74, 0, 0.15, 0.13, 1.85 - Math.abs(j) * 0.8);
  }
  if (zone === 'castle') {
    mechanicStall(sceneAt(114, 25));
    pavilion(sceneAt(86, 24));
    for (let i = 0; i < 6; i++)
      for (const x of [77, 123]) {
        const p = sceneAt(x, 25 + i * 4);
        box(p, '#49362c', 0, 0.52, 0, 1.7, 1.1, 1.52);
        for (const u of [-0.6, 0.6]) box(p, '#bc7f42', u, 0.52, 0, 0.14, 1.24, 1.64);
      }
  }
  if (zone === 'pursuit') {
    const dock = sceneAt(19, 145);
    for (let i = 0; i < 18; i++)
      box(dock, i % 3 ? '#996145' : '#ac7450', i * 0.56 - 4.9, 0.13, 0, 0.535, 0.24, 2.95);
    for (const z of [-1.25, 1.25]) {
      for (const x of [-4.6, -1.7, 1.2, 4.1]) {
        taper(dock, '#593639', x, 0.04, z, 0.2, 0.17, 2, 7);
        taper(dock, '#dcab68', x, 0.72, z, 0.204, 0.21, 0.23, 7);
      }
    }
    for (const x of [3.2, 4.1]) {
      taper(dock, '#8a4630', x, 0.76, -0.8, 0.46, 0.39, 1, 9);
      for (const y of [0.42, 1.05]) taper(dock, '#442e32', x, y, -0.8, 0.47, 0.47, 0.1, 9);
    }
    rod(dock, '#81452e', [0.4, 0.15, -1.25], [0.4, 3.7, -1.25], 0.085);
    box(dock, '#396477', 0.98, 3.1, -1.25, 1.18, 0.81, 0.08);
    box(dock, '#f9d27f', 1.06, 3.1, -1.19, 0.4, 0.4, 0.08).rotation.z = 0.785;
    for (let i = 0; i < 40; i++) {
      const z = 128 + ((i * 7.37 + sin(i * 8) * 5 + 6) % 32),
        x = z * 0.25 - 14 - (2.4 + ((i * 9.39) % 18));
      box(props, '!#75c3cb', x, -0.84, z, 0.18 + ((i * 0.313) % 1), 0.017, 0.05);
    }
  }
  for (const place of sites) {
    if (place.kind === 'portal' || place.id === 'dragon' || place.id.endsWith('_5')) {
      const p = sceneAt(place.x, place.z - 4);
      for (const s of [-1, 1]) {
        taper(p, '#473a50', s * 3.4, 3.34, 0, 1.3, 0.57, 7, 6);
        rock(p, '!#ffb355', s * 3.4, 7.4, 0, 0.53, 1.28, 0.53, true);
        glow(p, '#ffa352', s * 3.4, 7.4, 0, 4.7, 0.7);
      }
    }
  }
  bake(props);
}
