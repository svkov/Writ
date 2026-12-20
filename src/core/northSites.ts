import { batteries } from './krom';
import { discoveries } from './northDiscoveries';
import {
  fronts,
  wonNorth,
  allowedFight,
  regionNumber,
  seals,
  readyForge,
  type North,
  type Zone,
} from './north';
import { parts, type Material } from './forging';
import { northNode } from './northBattles';
import { distance, type Point } from './kingdom';

export type Site = Point & {
  id: string;
  name: string;
  kind: 'battle' | 'talk' | 'engine' | 'cache' | 'portal' | 'build' | 'discovery';
  material?: Material;
};
export const zoneName = (zone: Zone) =>
  fronts[regionNumber(zone) - 1]?.name ??
  (
    {
      pursuit: 'Подступы к Крому',
      crypt: 'Усыпальница Орена',
      castle: 'Замок Кром',
      mage: 'Затопленная обсерватория',
      engineer: 'Захваченная кузня',
      dragon: 'Гора Пепла',
    } as Record<string, string>
  )[zone];
export function siege(n: North) {
  return n.zone === 'pursuit' && !!n.group.length && !wonNorth(n, 'gate3');
}
export function frontLayout(index: number) {
  const anchors = [
    [
      [56, 186],
      [98, 138],
      [204, 181],
      [304, 117],
      [350, 45],
      [55, 105],
      [147, 49],
      [267, 69],
    ],
    [
      [54, 167],
      [110, 74],
      [195, 130],
      [307, 183],
      [357, 91],
      [113, 193],
      [216, 43],
      [352, 143],
    ],
    [
      [81, 195],
      [175, 158],
      [117, 91],
      [208, 38],
      [332, 67],
      [73, 130],
      [44, 44],
      [302, 175],
    ],
    [
      [58, 161],
      [151, 198],
      [260, 168],
      [330, 101],
      [235, 47],
      [122, 115],
      [302, 46],
      [67, 61],
    ],
  ][index - 1];
  return anchors.map(([x, z]) => ({ x, z }));
}
function principalRoads(z: Zone): Point[][] {
  const index = regionNumber(z);
  if (index) {
    const [a, b, c, d, e, town, goods, prison] = frontLayout(index);
    return [
      [{ x: 23, z: 210 }, a, b, c, d, e],
      [a, town, goods, e],
      [town, b],
      [c, prison, d],
    ];
  }
  if (z === 'pursuit' || z === 'castle')
    return [
      [
        { x: 26, z: 144 },
        { x: 48, z: 128 },
        { x: 84, z: 116 },
        { x: 119, z: 104 },
        { x: 100, z: 82 },
        { x: 100, z: 24 },
      ],
      [
        { x: 82, z: 33 },
        { x: 82, z: 68 },
        { x: 100, z: 82 },
        { x: 118, z: 68 },
        { x: 118, z: 33 },
      ],
      [
        { x: 82, z: 33 },
        { x: 100, z: 24 },
        { x: 118, z: 33 },
      ],
      [
        { x: 82, z: 42 },
        { x: 118, z: 42 },
      ],
    ];
  return [
    [
      { x: 100, z: 91 },
      { x: 88, z: 68 },
      { x: 111, z: 51 },
      { x: 100, z: 26 },
    ],
  ];
}
function windRoad(road: Point[], zone: Zone) {
  const shape = [road[0]];
  for (let i = 1; i < road.length; i++) {
    const a = road[i - 1],
      b = road[i];
    const d = distance(a, b);
    // Keep approaches through the three breaches exactly aligned with the towers.
    if (d < 16 || zone === 'castle' || zone === 'crypt' || (zone === 'pursuit' && Math.min(a.z, b.z) < 80)) {
      shape.push(b);
      continue;
    }
    const sign = Math.cos(a.x * 3 + b.z) > 0 ? 1 : -1;
    const steps = Math.ceil(d / 6);
    for (let j = 1; j < steps; j++) {
      const u = j / steps;
      const offset =
        sign *
        Math.min(7, d * 0.105) *
        Math.sin(Math.PI * u) *
        (d > 53 ? Math.sin(Math.PI * (u * 2 + 0.14)) : 1);
      shape.push({
        x: a.x + (b.x - a.x) * u - ((b.z - a.z) * offset) / d,
        z: a.z + (b.z - a.z) * u + ((b.x - a.x) * offset) / d,
      });
    }
    shape.push(b);
  }
  return shape;
}

export function roadsFor(zone: Zone) {
  return principalRoads(zone).map((road) => windRoad(road, zone));
}

function deposits(pts: Point[]) {
  return Array.from({ length: 12 }, (_, j) => {
    const p = pts[j % 8];
    return { x: p.x + 22 * Math.cos(j * 2.7), z: p.z + 18 * Math.sin(j * 2.7) };
  });
}

// Independent of progression so collecting a resource never moves nearby trees.
export function northGroundClearings(zone: Zone): Point[] {
  const index = regionNumber(zone);
  const pts = principalRoads(zone).flat();
  pts.push(...discoveries(zone));
  if (index) {
    const anchors = frontLayout(index);
    pts.push(...deposits(anchors));
    for (const p of anchors) pts.push({ x: p.x - 4, z: p.z - 4 });
    pts.push({ x: anchors[5].x + 4.6, z: anchors[5].z - 2.1 });
  } else if (zone === 'pursuit') pts.push({ x: 64, z: 144 }, { x: 132, z: 113 });
  else if (zone === 'crypt') pts.push({ x: 125, z: 57 });
  else pts.push({ x: 110, z: 52 }, { x: 88, z: 69 });
  return pts;
}

export function northSites(n: North): Site[] {
  const list: Site[] = [];
  const place = (id: string, name: string, x: number, z: number, kind: Site['kind'] = 'talk') =>
    list.push({ id, name, x, z, kind });
  const battle = (id: string, x: number, z: number) => {
    if (allowedFight(n, id)) place(id, northNode(id)!.name, x, z, 'battle');
  };
  const cache = (id: string, material: Material, x: number, z: number) => {
    const key = n.zone + '-' + id;
    if (!n.flags.includes(key))
      list.push({ id: key, name: parts[material][0], x, z, kind: 'cache', material });
  };
  if (n.zone === 'pursuit') {
    if (wonNorth(n, 'crypt')) battle('veir', 100, 26);
    else if (!wonNorth(n, 'chase3')) {
      battle('chase1', 48, 128);
      battle('chase2', 84, 116);
      battle('chase3', 119, 104);
    } else if (!n.group.length) place('divide', 'Разделить отряд', 100, 82, 'build');
    else {
      battle('gate1', 82, 43);
      battle('gate2', 118, 43);
      battle('gate3', 100, 32);
      for (const [i, b] of batteries.entries())
        if (!n.breaches.includes(i)) place('shoot' + i, 'Катапульта · ' + b.name, b.x, 68, 'engine');
    }
    cache('cart', 'silk', 64, 144);
    cache('barrel', 'coal', 132, 113);
  } else if (n.zone === 'crypt') {
    if (!n.flags.includes('vision')) place('vision', 'Дух первого короля', 88, 68);
    battle('crypt', 100, 26);
    cache('urn', 'jade', 125, 57);
  } else if (n.zone === 'castle') {
    if (!wonNorth(n, 'engineer')) place('engineer', 'Найти инженера', 87, 38);
    if (!wonNorth(n, 'mage')) place('mage', 'Найти мага', 113, 38);
    place('council', seals(n) === 4 ? 'Гора Пепла' : 'Четыре рубежа', 100, 27, 'portal');
    place('economy', 'Двор вылазок', 87, 29, 'build');
    if (readyForge(n)) place('smith', 'Создать миньона', 113, 29, 'build');
  } else if (n.zone === 'engineer' || n.zone === 'mage') {
    battle(n.zone, 100, 26);
    cache('ore', n.zone === 'mage' ? 'jade' : 'titanium', 110, 52);
    cache('cargo', n.zone === 'mage' ? 'ore' : 'plate', 88, 69);
  } else if (n.zone === 'dragon') {
    battle('dragon', 100, 26);
  } else {
    const index = regionNumber(n.zone),
      f = fronts[index - 1],
      pts = frontLayout(index);
    for (let i = 0; i < 5; i++) battle(n.zone + '_' + (i + 1), pts[i].x, pts[i].z);
    const q = n.zone + '-help';
    if (!n.flags.includes(q + '-done')) place('village', f.resident, pts[5].x, pts[5].z);
    if (n.flags.includes(q) && !n.flags.includes(q + '-got'))
      place('parcel', f.cargo, pts[6].x, pts[6].z, 'cache');
    if (!n.flags.includes(q + '-freed')) place('prisoner', f.victim, pts[7].x, pts[7].z);
    const materials = [f.heart, f.body, f.seal] as const;
    deposits(pts).forEach(({ x, z }, j) => cache('vein' + j, materials[j % 3], x, z));
  }
  if (n.zone !== 'pursuit' || (!siege(n) && !wonNorth(n, 'crypt')) || wonNorth(n, 'veir'))
    list.push(...discoveries(n.zone));
  return list;
}
export function objective(n: North, sites: Site[]) {
  if (n.zone === 'castle')
    return (
      sites.find((p) => p.id === 'engineer' || p.id === 'mage') ?? sites.find((p) => p.id === 'council')!
    );
  return (
    sites.find(
      (p) => p.kind === 'battle' || p.kind === 'engine' || p.kind === 'build' || p.id === 'vision',
    ) ?? sites.find((p) => p.kind === 'talk')
  );
}
const wall = 50;
const gateways = batteries.map((b) => b.x);
const side = (p: Point) => (p.z >= wall + 1.9 ? 1 : p.z <= wall - 1.9 ? -1 : 0);
const opening = (p: Point) => gateways.findIndex((x) => Math.abs(p.x - x) < 3.4);
const beside = (x: number, direction: number) => ({ x, z: wall + direction * 3 });

export const shoreDistance = (x: number, z: number) => x + 14 - z * 0.25;
export function canCross(n: North, p: Point) {
  if (n.zone === 'pursuit' && shoreDistance(p.x, p.z) < 0.5) return false;
  if (n.zone === 'castle') return p.z >= 24 && p.z <= 47 && Math.abs(p.x - 100) <= 24;
  if (n.zone !== 'pursuit' || side(p) === 1) return true;
  if (!n.group.length || !n.breaches.length) return false;
  return side(p) === 0 ? n.breaches.includes(opening(p)) : Math.abs(p.x - 100) <= 26 && p.z >= 24;
}

export function northernRoute(n: North, p: Point): Point[] {
  if (!canCross(n, p)) return [];
  if (n.zone !== 'pursuit') return [p];
  const start = n.position;
  const from = side(start),
    to = side(p);
  if (from === to && (from !== 0 || opening(start) === opening(p))) return [p];
  // When either end is inside a breach, turn only after clearing the wall.
  if (!from && !to) return [beside(start.x, 1), beside(p.x, 1), p];
  if (!from) return [beside(start.x, to), p];
  if (!to) return [beside(p.x, from), p];
  const cost = (x: number) => distance(start, beside(x, from)) + distance(p, beside(x, to));
  const open = gateways.filter((_, i) => n.breaches.includes(i));
  if (!open.length) return [];
  const gate = open.reduce((best, x) => (cost(x) < cost(best) ? x : best));
  return [beside(gate, from), beside(gate, to), p];
}
