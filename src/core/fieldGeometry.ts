// Orthographic tilt converts depth to a vertical offset on the shared Pixi hit plane.
export const tilt = 0.49;

export function placement(x: number, y: number) {
  return { x, z: y / Math.sin(tilt) };
}

export type GroundPoint = { x: number; z: number };

// The same side-step is used by cosmetic paths and by movement that affects gameplay.
export function routeBend(from: GroundPoint, to: GroundPoint, occupied: GroundPoint[], floor: number) {
  const x = to.x - from.x,
    z = to.z - from.z;
  const length = Math.hypot(x, z);
  const bend = { x: 0, z: 0 };
  if (length <= 120) return bend;
  const sideX = -z / length,
    sideZ = x / length;
  const fits = (turn: number) => {
    const cx = (from.x + to.x) / 2 + sideX * turn;
    const cy = ((from.z + to.z) / 2 + sideZ * turn) * Math.sin(tilt);
    return cx >= 68 && cx <= 682 && cy >= 149 && cy <= floor;
  };
  let largest = 0;
  for (const p of occupied) {
    const dx = p.x - from.x,
      dz = p.z - from.z;
    const t = (dx * x + dz * z) / (length * length);
    if (t <= 0.12 || t >= 0.88) continue;
    const gap = dx * sideX + dz * sideZ;
    const needed = (64 - Math.abs(gap)) / (4 * t * (1 - t));
    if (needed <= largest) continue;
    const turn = Math.min(needed, 95, length * 0.34) * (gap > 0 ? -1 : 1);
    const direction = fits(turn) ? turn : -turn;
    if (!fits(direction)) continue;
    bend.x = sideX * direction;
    bend.z = sideZ * direction;
    largest = needed;
  }
  return bend;
}
