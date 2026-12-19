import { Vector3 } from 'three';

export const actionSeconds = 0.5;

// The height offset vanishes at both endpoints. Orient the shaft along the
// instantaneous velocity, including the downward pitch as it reaches the target.
export function flightPath(from: Vector3, to: Vector3, rise: number) {
  const displacement = to.clone().sub(from);
  return (t: number, position: Vector3, velocity: Vector3) => {
    position.copy(from).addScaledVector(displacement, t);
    position.y += rise * 4 * t * (1 - t);
    velocity.copy(displacement);
    velocity.y += rise * 4 * (1 - 2 * t);
  };
}

export function shotRise(distance: number) {
  return Math.min(42, distance * 0.068);
}
