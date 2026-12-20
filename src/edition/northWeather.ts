import * as T from 'three';
import type { Zone } from '../core/north';
import type { Point } from '../core/kingdom';
import { climate } from './northSurface';
import { randomSequence } from './scenery';
import { frontLayout } from '../core/northSites';
import { regionNumber } from '../core/north';
import { wildlife } from './kingdomWildlife';

const { sin, cos } = Math;
const inks = {
  pine: [0xffe682, 0xfffcf8],
  amber: [0xffb019, 0xf3631e],
  fire: [0xff8430, 0xffd865],
  storm: [0xadf7fc, 0xd4e7e5],
  ice: [0xfaffff, 0xd0f5ff],
  tomb: [0x96edeb, 0x86aaff],
};

export function airLife(base: T.Group, zone: Zone, lift: (x: number, z: number) => number) {
  const biome = climate(zone);
  const random = randomSequence(5436);
  const ash = biome === 'fire' || biome === 'tomb',
    flurry = biome === 'ice',
    leaves = biome === 'amber',
    rain = biome === 'storm';
  const count = flurry || rain ? 200 : 92;
  const mat = new T.MeshBasicMaterial({ transparent: true, opacity: rain ? 0.46 : 0.85, depthWrite: false });
  const motes = new T.InstancedMesh(new T.OctahedronGeometry(1), mat, count);
  const pose = new T.Object3D();
  const havens = regionNumber(zone)
    ? frontLayout(regionNumber(zone)).slice(0, 7)
    : zone === 'pursuit'
      ? [
          { x: 12, z: 139 },
          { x: 52, z: 122 },
          { x: 110, z: 107 },
        ]
      : [];
  const colonies = havens.map(({ x, z }, i) => {
    const bird = i % 3 === 0 || ash || flurry;
    const kind = bird ? (rain || zone === 'pursuit' ? 'gull' : 'raven') : rain ? 'dragonfly' : 'butterfly';
    return {
      x: x - 2,
      z: z - 2,
      kind,
      bird,
      seed: 3.47 * x + 2.6 * z,
      radius: bird ? 8 : 1.75,
      height: zone === 'pursuit' && i === 0 ? 5.7 : Math.max(lift(x, z) + 7, 11),
    } as const;
  });
  const wings = colonies.length ? wildlife(base, colonies, lift) : undefined;
  const batch = Array.from({ length: count }, (_, i) => {
    motes.setColorAt(i, new T.Color(inks[biome][i % 2]));
    return { x: random() * 60, z: random() * 60, speed: 0.7 + random() * 0.72, offset: random() };
  });
  motes.frustumCulled = false;
  motes.instanceMatrix.setUsage(T.DynamicDrawUsage);
  base.add(motes);
  const wrap = (v: number, focus: number) => v - 60 * Math.round((v - focus) / 60);
  return (time: number, focus: Point) => {
    wings?.(time, focus);
    const t = time * (rain ? 1.32 : flurry ? 0.24 : 0.17);
    for (const [i, p] of batch.entries()) {
      const age = (t * p.speed + p.offset) % 1;
      const x = wrap(p.x + t * (rain ? 3.2 : flurry ? 10 : 4) + 0.44 * sin(time + p.z), focus.x);
      const z = wrap(p.z + 0.51 * cos(time * 0.77 + p.x), focus.z);
      const k = sin(age * Math.PI) * p.speed;
      const y = lift(x, z) + 0.61 + (ash ? age : 1 - age) * (rain ? 12 : 7);
      pose.position.set(x, y, z);
      if (rain) {
        pose.scale.set(0.019 * k, 0.45 * k, 0.019 * k);
        pose.rotation.z = 0.245;
      } else {
        pose.scale.set((leaves ? 0.13 : 0.052) * k, (ash ? 0.12 : leaves ? 0.071 : 0.059) * k, 0.054 * k);
        pose.rotation.set(time * 0.58 + i, time * 0.74, age * 14 + i);
      }
      pose.updateMatrix();
      motes.setMatrixAt(i, pose.matrix);
    }
    motes.instanceMatrix.needsUpdate = true;
  };
}
