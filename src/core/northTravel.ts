import { distance, type Point } from './kingdom';
import { regionNumber, wonNorth, type North } from './north';
import { northernRoute, objective, roadsFor, type Site } from './northSites';

// Named destinations follow the local road. Ground clicks always take the shortest path.
export function travelRoute(n: North, to: Point & Partial<Pick<Site, 'kind'>>): Point[] {
  // Approach the crank on the left. The arm and the pile of stones occupy the road.
  if (to.kind === 'engine') return northernRoute(n, { x: to.x - 3.1, z: to.z + 2.55 });
  const direct = northernRoute(n, to);
  const from = n.position;
  if (
    direct.length !== 1 ||
    distance(from, to) < 16 ||
    (!regionNumber(n.zone) && (n.zone !== 'pursuit' || to.z < 80 || from.z < 80))
  )
    return direct;
  let best = Infinity,
    route = direct;
  for (const trail of roadsFor(n.zone)) {
    const near = (p: Point) => trail.reduce((i, x, j) => (distance(x, p) < distance(trail[i], p) ? j : i), 0);
    const a = near(from),
      b = near(to);
    if (Math.abs(a - b) < 2) continue;
    const start = distance(from, trail[a]),
      end = distance(to, trail[b]);
    if (Math.max(start, end) > 9) continue;
    const points = trail.slice(Math.min(a, b), Math.max(a, b) + 1);
    if (a > b) points.reverse();
    const length = points.slice(1).reduce((s, p, i) => s + distance(p, points[i]), start + end);
    const cost = length + start + end;
    if (cost >= best || length > distance(from, to) * 1.23) continue;
    if (start < 3) points.shift();
    if (end < 3) points.pop();
    best = cost;
    route = [...points, to];
  }
  return route;
}

export function questTargets(n: North, sites: Site[]) {
  const q = n.zone + '-help';
  const rescue = n.flags.includes(q + '-rescue') && !n.flags.includes(q + '-freed');
  const errand = n.flags.includes(q) && !n.flags.includes(q + '-done');
  const main = regionNumber(n.zone) && wonNorth(n, n.zone + '_5') ? undefined : objective(n, sites);
  const cargo = errand
    ? sites.find((s) => s.id === (n.flags.includes(q + '-got') ? 'village' : 'parcel'))
    : undefined;
  const captive = rescue
    ? sites.find((s) => s.id === (wonNorth(n, n.zone + '_3') ? 'prisoner' : n.zone + '_3'))
    : undefined;
  const targets = { cargo, captive, main };
  const pinned = n.tracking?.[n.zone];
  const currentKey = pinned && targets[pinned] ? pinned : cargo ? 'cargo' : captive ? 'captive' : 'main';
  return { ...targets, currentKey, current: targets[currentKey] };
}

export type Patrol = { site: Site; home: Point; chasing: boolean; retreat: number | undefined };
export function stepPatrol(u: Patrol, pos: Point, approach: boolean, dt: number, time: number) {
  const s = u.site;
  const d = distance(pos, s);
  if (u.retreat !== undefined) {
    if (approach || d > 10 || d < u.retreat - 0.18) u.retreat = undefined;
    else {
      u.retreat = Math.max(u.retreat, d);
      return false;
    }
  }
  if (d <= 3.35) return true;
  if (!/^(chase[1-3]|front[1-4]_[1-4])$/.test(s.id)) return false;
  const leash = distance(pos, u.home);
  if (!u.chasing && d < 10 && leash < 19) u.chasing = true;
  if (d > 16 || leash > 28) u.chasing = false;
  const a = time * 0.42 + u.home.x;
  const to = u.chasing ? pos : { x: u.home.x + Math.sin(a) * 2.1, z: u.home.z + 1.6 * Math.cos(a) };
  const step = Math.min(
    1,
    (dt * (u.chasing || distance(s, u.home) > 3 ? 7.5 : 1.55)) / (distance(s, to) || 1),
  );
  s.x += (to.x - s.x) * step;
  s.z += (to.z - s.z) * step;
  return false;
}
