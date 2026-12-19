import { MathUtils, Vector3 } from 'three';
import { approachSeconds, releasePhase, swingSeconds } from '../core/actionTiming';
import { tilt, routeBend } from '../core/fieldGeometry';

const depth = Math.sin(tilt);
const reach = 88;
export const contactTime = approachSeconds + swingSeconds * releasePhase;

export function meleePose(seconds: number) {
  const distance = MathUtils.smoothstep(seconds, 0, approachSeconds);
  const swing = MathUtils.clamp((seconds - approachSeconds) / swingSeconds, 0, 1);
  return { distance, swing };
}

function inside(p: Vector3, floor: number) {
  return p.x >= 68 && p.x <= 682 && p.z * depth >= 149 && p.z * depth <= floor;
}

// A pair can be clear on the ground but nearly coincident in the tilted camera.
function crowding(p: Vector3, occupied: Vector3[]) {
  let cost = 0;
  for (const other of occupied) {
    const gap = Math.hypot(p.x - other.x, (p.z - other.z) * depth);
    cost += Math.max(0, 79 - gap) ** 2;
  }
  return cost;
}

function ringPoint(center: Vector3, i: number, radius: number) {
  const angle = (i * Math.PI) / 12;
  return new Vector3(center.x + radius * Math.cos(angle), 0, center.z + radius * Math.sin(angle));
}

export function contactPoint(
  from: Vector3,
  target: Vector3,
  occupied: Vector3[],
  floor: number,
  duel = false,
) {
  const separation = from.distanceTo(target);
  if (separation >= 65 && separation <= reach + 6 && Math.abs(from.x - target.x) >= 48) {
    return from.clone();
  }
  const center = duel ? from.clone().lerp(target, 0.5) : target;
  let best = from.clone();
  let cost = Infinity;
  for (let i = 0; i < 24; i++) {
    const point = ringPoint(center, i, duel ? reach / 2 : reach);
    const opposite = duel ? ringPoint(center, i + 12, reach / 2) : target;
    if (!inside(point, floor) || (duel && !inside(opposite, floor))) continue;
    const overlap = Math.max(0, 71 - Math.abs(point.x - opposite.x));
    const crowd = crowding(point, occupied) + (duel ? crowding(opposite, occupied) : 0);
    const score = point.distanceTo(from) + 0.25 * overlap ** 2 + 0.6 * crowd;
    if (score < cost) {
      cost = score;
      best = point;
    }
  }
  return best;
}

export function freePoint(x: number, y: number, occupied: Vector3[], floor: number) {
  const point = new Vector3(MathUtils.clamp(x, 68, 682), 0, MathUtils.clamp(y, 149, floor) / depth);
  let cost = crowding(point, occupied);
  if (cost === 0) return point;
  let best = point;
  const gap = Math.min(93, Math.sqrt(cost) + 1);
  for (let i = 0; i < 24; i++) {
    const offset = ringPoint(point, i, gap);
    offset.z = point.z + (offset.z - point.z) / depth;
    if (!inside(offset, floor)) continue;
    const score = crowding(offset, occupied);
    if (score < cost) {
      best = offset;
      cost = score;
    }
  }
  return best;
}

export function route(from: Vector3, to: Vector3, occupied: Vector3[], floor: number) {
  const length = to.distanceTo(from);
  const offset = routeBend(from, to, occupied, floor);
  const bend = new Vector3(offset.x, 0, offset.z);
  return { from: from.clone(), to, bend, duration: Math.max(0.18, length / 600) };
}

export function sampleRoute(path: ReturnType<typeof route>, progress: number, position: Vector3) {
  position.lerpVectors(path.from, path.to, progress);
  return position.addScaledVector(path.bend, 4 * progress * (1 - progress));
}

// An opponent can receive a new movement order after the wind-up has begun.
// Correct the remaining approach over the time left, never warp to the new target.
export function followThrough(
  goal: Vector3,
  target: Vector3,
  elapsed: number,
  dt: number,
  occupied: Vector3[],
  floor: number,
) {
  const gap = goal.distanceTo(target);
  if (!dt || elapsed >= contactTime || (gap <= reach + 6 && gap >= 65)) return;
  const next = contactPoint(goal, target, occupied, floor);
  const fraction = Math.min(1, dt / (contactTime - elapsed), (dt * 2300) / goal.distanceTo(next));
  goal.lerp(next, fraction);
}
