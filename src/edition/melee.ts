import { MathUtils, Vector3 } from 'three';
import { approachSeconds, returnSeconds, swingSeconds, meleeSeconds } from '../core/actionTiming';

export function meleePose(seconds: number) {
  const approach = MathUtils.smoothstep(seconds, 0, approachSeconds);
  const retreat = MathUtils.smoothstep(seconds, meleeSeconds - returnSeconds, meleeSeconds);
  const swing = MathUtils.clamp((seconds - approachSeconds) / swingSeconds, 0, 1);
  const distance = approach - retreat;
  const running = Math.sin(Math.PI * distance);
  return { distance, running, swing, stride: (approach + retreat) * Math.PI * 4, retreat };
}

// Reserve space for the weapon and for a second attacker on the same flank.
export function contactPoint(home: Vector3, target: Vector3, side: number, flank: number, duel: boolean) {
  const offset = home.clone().sub(target);
  const limit = offset.length() / (duel ? 2 : 1);
  const bearing = MathUtils.clamp(Math.atan2(offset.z, Math.abs(offset.x)), -0.8, 0.8) + flank;
  const reach = Math.min(87, limit);
  return target
    .clone()
    .lerp(home, duel ? 0.5 : 0)
    .add(
      offset.set(side * Math.cos(bearing), 0, Math.sin(bearing)).multiplyScalar(duel ? reach * 0.5 : reach),
    );
}
