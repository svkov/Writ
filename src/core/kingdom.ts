export type Point = { x: number; z: number };
type District = 1 | 2 | 3 | 4;
export const regions = ['Зелёный тракт', 'Пепельные топи', 'Ледяной венец', 'Грозовой рубеж'];
export function region(p: Point): District {
  return p.z >= 80 ? (p.x < 100 ? 1 : 2) : p.x >= 100 ? 3 : 4;
}

export const places: Record<string, Point> = {
  start: { x: 18, z: 133 },
  broker: { x: 16, z: 139 },
  s1: { x: 32, z: 130 },
  s2: { x: 49, z: 119 },
  s3: { x: 63, z: 103 },
  s4: { x: 76, z: 125 },
  s4b: { x: 87, z: 110 },
  boss1: { x: 87, z: 94 },
  king: { x: 98, z: 102 },
  npc_side1: { x: 36, z: 107 },
  side1: { x: 17, z: 99 },
  farm1: { x: 61, z: 143 },
  s5: { x: 117, z: 110 },
  s6: { x: 141, z: 126 },
  s7: { x: 171, z: 119 },
  s8: { x: 169, z: 92 },
  npc_side2: { x: 108, z: 157.4 },
  side2: { x: 122, z: 142 },
  npc_side3: { x: 152, z: 113 },
  side3: { x: 139, z: 96 },
  npc_trial_lyra: { x: 159, z: 140 },
  trial_lyra: { x: 181, z: 139 },
  s9: { x: 173, z: 65 },
  s10: { x: 160, z: 39 },
  s11: { x: 134, z: 52 },
  s12: { x: 111, z: 32 },
  npc_trial_eitan: { x: 148, z: 27 },
  trial_eitan: { x: 132, z: 15 },
  s13: { x: 89, z: 39 },
  s14: { x: 68, z: 60 },
  s15: { x: 41, z: 47 },
  s16: { x: 22, z: 24 },
};
const way = (...ids: string[]) => ids.map((id) => places[id]);
export const roads: Point[][] = [
  way(
    'start',
    's1',
    's2',
    's3',
    's4b',
    'boss1',
    'king',
    's5',
    's6',
    's7',
    's8',
    's9',
    's10',
    's11',
    's12',
    's13',
    's14',
    's15',
    's16',
  ),
  way('start', 'broker'),
  way('side1', 'npc_side1', 's2', 's4', 's4b'),
  way('s2', 'farm1', 's4'),
  way('s5', 'npc_side2'),
  way('npc_side2', 'side2', 's6', 'npc_trial_lyra', 'trial_lyra', 's7'),
  way('s6', 'npc_side3', 'side3', 's5'),
  way('npc_side3', 's7'),
  way('s10', 'npc_trial_eitan', 'trial_eitan', 's12'),
  way('s3', 's14'),
  way('s8', 's11'),
  way('s11', 'king'),
  way('s15', 'npc_side1'),
];

export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
function routeDistance(p: Point, a: Point, b: Point) {
  const x = b.x - a.x,
    z = b.z - a.z;
  const t = Math.min(1, Math.max(0, ((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z)));
  return Math.hypot(p.x - a.x - x * t, p.z - a.z - z * t);
}

export const obstacles: (Point & { r: number })[] = [
  { x: 12, z: 127, r: 3 },
  { x: 24, z: 141, r: 2.8 },
  { x: 41, z: 113, r: 2.5 },
  { x: 84, z: 88, r: 4.1 },
  { x: 98, z: 97, r: 2.8 },
  { x: 169, z: 86, r: 3.6 },
  { x: 112, z: 26, r: 4 },
  { x: 22, z: 18, r: 4 },
  { x: 23, z: 122, r: 2.6 },
  { x: 34, z: 140, r: 2.7 },
  { x: 8, z: 136, r: 3 },
  { x: places.broker.x - 3.4, z: places.broker.z - 0.1, r: 1.5 },
  { x: 32, z: 120, r: 2 },
  { x: 33, z: 103, r: 1.9 },
  { x: places.npc_side2.x - 3.65, z: places.npc_side2.z - 1.5, r: 1.65 },
  { x: 155, z: 109, r: 1.9 },
  { x: 162, z: 136, r: 1.9 },
  { x: 151, z: 23, r: 1.9 },
];
// Keep each road and its shoulders clear, with the same cover on every visit.
let seed = 7463;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (let i = 0; i < 430; i++) {
  const p = { x: 4 + random() * 192, z: 4 + random() * 152, r: 1.1 + random() * 3.1 };
  if (obstacles.some((o) => distance(p, o) < p.r + o.r + 2.7)) continue;
  if (Object.values(places).some((o) => distance(p, o) < p.r + 6)) continue;
  if (roads.some((path) => path.some((b, j) => j > 0 && routeDistance(p, path[j - 1], b) < p.r + 2.6)))
    continue;
  obstacles.push(p);
}

export function walkable(p: Point) {
  return (
    p.x >= 2 &&
    p.x <= 198 &&
    p.z >= 2 &&
    p.z <= 158 &&
    !obstacles.some((o) => (o.x - p.x) ** 2 + (o.z - p.z) ** 2 < (o.r + 0.4) ** 2)
  );
}

function clear(a: Point, b: Point, margin = 0.4) {
  return distance(a, b) < 0.001 || !obstacles.some((o) => routeDistance(o, a, b) < o.r + margin);
}

function bound(p: Point) {
  const x = Math.max(2, Math.min(198, p.x)),
    z = Math.max(2, Math.min(158, p.z));
  const o = obstacles.find((o) => distance(o, { x, z }) < o.r + 0.4);
  if (!o) return { x, z };
  const angle = Math.atan2(z - o.z, x - o.x);
  return { x: o.x + Math.cos(angle) * (o.r + 0.401), z: o.z + Math.sin(angle) * (o.r + 0.401) };
}

// Grid search runs on a click only. Smooth the route to avoid right-angle turns around trees.
let grid: Uint8Array | undefined;
const pointAt = (i: number) => ({ x: i % 201, z: Math.floor(i / 201) });
export function routeTo(from: Point, target: Point): Point[] {
  const dest = bound(target);
  if (walkable(dest) && clear(from, dest)) return [dest];
  if (!grid) {
    grid = new Uint8Array(201 * 161);
    for (let i = 0; i < grid.length; i++) grid[i] = +walkable(pointAt(i));
  }
  const parents = new Int32Array(grid.length).fill(-1);
  const queue = new Int32Array(grid.length);
  let length = 0,
    best = -1,
    gap = Infinity;
  for (let x = Math.floor(from.x) - 1; x <= Math.ceil(from.x) + 1; x++) {
    for (let z = Math.floor(from.z) - 1; z <= Math.ceil(from.z) + 1; z++) {
      const i = z * 201 + x;
      if (grid[i] && clear(from, pointAt(i))) {
        queue[length++] = i;
        parents[i] = i;
      }
    }
  }
  for (let n = 0; n < length; n++) {
    const current = queue[n],
      p = pointAt(current);
    const d = distance(p, dest);
    if (d < gap) {
      best = current;
      gap = d;
    }
    if (d < 1.5 && walkable(dest) && clear(p, dest)) {
      best = current;
      break;
    }
    for (const delta of [-1, 1, -201, 201]) {
      const j = current + delta;
      if (grid[j] && parents[j] === -1 && clear(p, pointAt(j))) {
        parents[j] = current;
        queue[length++] = j;
      }
    }
  }
  if (best < 0) return [];
  const path: Point[] = [];
  if (walkable(dest) && clear(pointAt(best), dest)) path.push(dest);
  for (let i = best; ; i = parents[i]) {
    path.push(pointAt(i));
    if (parents[i] === i) break;
  }
  const result: Point[] = [];
  let previous = from;
  for (let i = path.length - 1; i >= 0; ) {
    while (i > 0 && clear(previous, path[i - 1])) i--;
    const p = path[i--];
    if (!clear(previous, p)) break;
    result.push(p);
    previous = p;
  }
  return result;
}

export type Patrol = {
  id: string;
  home: Point;
  at: Point;
  heading: number;
  walking: boolean;
  mode: 'watch' | 'chase' | 'return';
  phase: number;
  blind: number;
  back: Point[];
  active: boolean;
  retreat?: { left: number; farthest: number };
};
const aggroRadius = 8.5;

export function patrol(id: string, active = true, arrival?: Point, withdrew = false): Patrol {
  const home = places[id];
  const start = arrival ? distance(home, arrival) : Infinity;
  return {
    id,
    home,
    at: { ...home },
    heading: 0,
    walking: false,
    mode: 'watch',
    phase: home.x * 3.1,
    blind: 0,
    back: [],
    active,
    retreat: start < aggroRadius ? { left: withdrew ? 4 : 1.75, farthest: start } : undefined,
  };
}
export function approach(p: Point, goal: Point, step: number) {
  const d = distance(p, goal);
  if (d < 0.00001) return false;
  const scale = Math.min(1, step / d);
  const next = bound({ x: p.x + (goal.x - p.x) * scale, z: p.z + (goal.z - p.z) * scale });
  if (!walkable(next) || distance(next, p) > step + 0.06) return false;
  p.x = next.x;
  p.z = next.z;
  return true;
}

// A retreat protects the player only from a patrol they spawn beside. Heading
// back towards its camp, or choosing it as a target, ends that protection.
export function canPursue(band: Patrol, hero: Point, dt: number, targeted: boolean) {
  const pause = band.retreat;
  if (!pause) return true;
  pause.left -= dt;
  const d = distance(band.home, hero);
  if (targeted || pause.left <= 0 || d >= aggroRadius || d < pause.farthest - 0.18) {
    band.retreat = undefined;
    return true;
  }
  pause.farthest = Math.max(pause.farthest, d);
  return false;
}

export function tickPatrol(band: Patrol, hero: Point, dt: number, canCatch: boolean) {
  const { home, at } = band;
  const d = distance(at, hero);
  const hostile = band.active && canCatch;
  // The navigation margin around a rock has no visual width.
  const sight = d <= 12 && clear(hero, at, 0);
  const outside = distance(home, hero) > 17;
  band.blind = band.mode === 'chase' && !sight ? band.blind + dt : 0;
  if (band.mode === 'chase' && (d > 12 || outside || !hostile || band.blind > 1.3)) {
    band.mode = 'return';
    band.back = routeTo(at, home);
  }
  const trainer = band.id === 'farm1';
  if (!trainer && band.mode !== 'chase' && hostile && !outside && d < aggroRadius && sight) {
    band.mode = 'chase';
    band.back = [];
  }
  // Start combat as the rings meet, without making Yan walk through the front rank.
  if (hostile && d < (trainer ? 1.85 : 2.85) && sight) return true;
  if (band.mode === 'return') {
    if (band.back[0] && distance(at, band.back[0]) < 0.01) band.back.shift();
    if (distance(at, home) < 0.2) band.mode = 'watch';
  }
  band.phase += dt * 0.64;
  const goal =
    band.mode === 'chase'
      ? hero
      : band.mode === 'return'
        ? (band.back[0] ?? home)
        : { x: home.x + Math.sin(band.phase) * 2.1, z: home.z + Math.cos(band.phase) * 1.25 };
  band.heading = Math.atan2(goal.x - at.x, goal.z - at.z);
  band.walking = approach(
    at,
    goal,
    dt * (band.mode === 'chase' ? 5.15 : band.mode === 'return' ? 3.8 : 1.55),
  );
  return false;
}
