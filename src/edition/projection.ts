export { tilt, placement } from '../core/fieldGeometry';

export function framing(width: number, height: number, top: number, floor: number, insetLeft = 0) {
  const scale = Math.min((width - insetLeft) / 780, height / (floor + 70), 1.94);
  const left = Math.max((width - 750 * scale) / 2, insetLeft + 15 * scale);
  return { scale, left, top: top + (height - (floor + 30) * scale) / 2 };
}
