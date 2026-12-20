import type { Zone } from '../core/north';
import { trailDistance } from './kingdomGround';

type Line = [number, number][];
const faults: Line[] = [
  [
    [-12, 139],
    [59, 122],
    [95, 137],
    [138, 141],
    [167, 119],
    [189, 89],
    [226, 80],
    [245, 51],
    [238, -8],
  ],
  [
    [214, 243],
    [221, 221],
    [257, 185],
    [262, 162],
    [290, 129],
    [291, 102],
    [350, 45],
    [404, 36],
  ],
  [
    [-6, 181],
    [15, 193],
    [11, 209],
    [28, 221],
    [58, 218],
    [88, 240],
  ],
];
const straits: Line[] = [
  [
    [-10, 81],
    [29, 93],
    [49, 110],
    [66, 138],
    [87, 162],
    [118, 182],
    [141, 246],
  ],
  [
    [192, -10],
    [185, 40],
    [202, 86],
    [213, 102],
    [232, 106],
    [265, 105],
    [331, 119],
    [411, 159],
  ],
  [
    [275, 105],
    [297, 81],
    [313, 68],
    [340, 66],
    [361, 76],
    [410, 34],
  ],
  [
    [2, 247],
    [12, 224],
    [12, 207],
    [19, 183],
    [14, 154],
    [-10, 141],
  ],
  [
    [-8, 43],
    [27, 37],
    [59, 51],
    [80, 51],
    [108, 76],
    [125, 102],
    [153, 80],
    [185, 40],
  ],
];
const ravines: Line[] = [
  [
    [20, 115],
    [56, 84],
    [54, 61],
    [81, 34],
    [71, -5],
  ],
  [
    [189, 116],
    [147, 84],
    [130, 82],
    [114, 61],
    [132, 29],
    [136, -6],
  ],
];
const regions: Partial<Record<Zone, Line[]>> = {
  front4: straits,
  front2: faults,
  engineer: ravines,
  mage: ravines,
  dragon: ravines,
};
export const channels = (zone: Zone) => regions[zone] ?? [];
export function channelBed(zone: Zone) {
  const paths = channels(zone);
  if (!paths.length) return () => 20;
  const segments = paths.flatMap((line) =>
    line.slice(1).map(([x1, z1], i) => {
      const [x, z] = line[i],
        dx = x1 - x,
        dz = z1 - z;
      return { x, z, dx, dz, lengthSq: dx * dx + dz * dz };
    }),
  );
  const water = zone === 'front4' || zone === 'mage';
  return (x: number, z: number) => {
    const d = trailDistance(x, z, segments);
    if (d >= 6) return 6;
    const bank = water ? 4.12 : 2.55;
    const edge = d - bank + 0.52 * Math.sin(x * 0.48 + z * 0.39) + 0.26 * Math.sin(x * 0.75 - z * 0.65);
    return Math.min(6, edge + Math.max(0, d - 5) * bank);
  };
}
