import * as T from 'three';
import { bounds, type Zone } from '../core/north';
import type { Site } from '../core/northSites';
import type { Point } from '../core/kingdom';
import { bake, box, dispose, glow, group, rock, rod, taper } from './geometry';
import { mechanicStall, pavilion } from './kingdomBuildings';
import { northNature } from './northNature';
import { elevation, northSurface, patchSize } from './northSurface';
import { airLife } from './northWeather';

export { elevation };

function landscape(zone: Zone) {
  const base = new T.Group();
  const { width, depth } = bounds(zone);
  const { surface, lift, clock } = northSurface(base, zone);
  const { focus, patch } = northNature(base, zone, lift, clock);
  const fort = zone === 'castle';
  for (let left = fort ? 48 : -32; left < (fort ? 145 : width + 30); left += patchSize) {
    for (let top = fort ? -8 : -32; top < (fort ? 90 : depth + 30); top += patchSize) {
      patch(left, top, surface(left, top));
    }
  }
  const animate = airLife(base, zone, lift);
  const layers = base.children.slice();
  return { zone, base, layers, clock, focus, animate, lift };
}

// Register patch meshes with daylight on each visit, but reuse the last zone's
// static geometry and GPU buffers when a pickup or encounter refreshes the map.
let cache: ReturnType<typeof landscape> | undefined;
export function paintNorth(parent: T.Group, zone: Zone, sites: Site[]) {
  if (cache && cache.zone !== zone) {
    for (const patch of cache.layers) if (patch instanceof T.InstancedMesh) patch.dispose();
    dispose(cache.base);
    cache = undefined;
  }
  const current = (cache ??= landscape(zone));
  const { lift, focus, clock, animate } = current;
  parent.add(...current.layers);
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
  }
  for (const place of sites) {
    if (place.kind === 'portal' || place.id === 'dragon' || place.id.endsWith('_5')) {
      for (const s of [-1, 1]) {
        const p = sceneAt(place.x + s * 3.4, place.z - 4);
        taper(p, '#473a50', 0, 3.14, 0, 1.3, 0.57, 7.4, 6);
        rock(p, '!#ffb355', 0, 7.4, 0, 0.53, 1.28, 0.53, true);
        glow(p, '#ffa352', 0, 7.4, 0, 4.7, 0.7);
      }
    }
  }
  bake(props);

  const update = (time: number, point: Point) => {
    clock.value = time;
    focus.set(point.x, lift(point.x, point.z), point.z);
    animate(time, point);
  };
  update.release = () => {
    current.base.add(...current.layers);
  };
  return update;
}
