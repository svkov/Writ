export const catapultRelease = 0.32;
export const wallTarget = { y: 3, z: -16 } as const;
export const catapultImpact = 1.2;
const pivotHeight = 1.46;
const armLength = 2.17;
const socket = 0.42;
const releaseAngle = -1.14;

function bucket(angle: number) {
  return {
    x: 0,
    y: pivotHeight - Math.sin(angle) * armLength + Math.cos(angle) * socket,
    z: Math.cos(angle) * armLength + Math.sin(angle) * socket,
  };
}

const start = bucket(releaseAngle);

export function catapultPose(time: number, target: { x: number; y: number; z: number }) {
  const age = Math.max(0, time);
  if (age < catapultRelease) {
    const angle = 0.27 + (releaseAngle - 0.27) * (age / catapultRelease) ** 2;
    return { angle, position: bucket(angle), flying: false, hit: false };
  }
  const elapsed = age - catapultRelease;
  const angle = -2.02 + (2.02 + releaseAngle) * Math.exp(-7 * elapsed) * Math.cos(13.6 * elapsed);
  const t = Math.min(1, elapsed / (catapultImpact - catapultRelease));
  return {
    angle,
    position: {
      x: target.x * t,
      y: start.y * (1 - t) + target.y * t + 21 * t * (1 - t),
      z: start.z * (1 - t) + target.z * t,
    },
    flying: age < catapultImpact,
    hit: age >= catapultImpact,
  };
}
