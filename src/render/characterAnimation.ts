import type { CharacterRenderKind } from './visualCatalog';

export const GUARD_SWORD_IDLE_ROTATION = 0.35;

interface AttackAnimationPose {
  innerX: number;
  armRotation: number;
  offArmRotation: number;
  shieldOffsetX: number;
}

export function getAttackAnimationPose(charType: CharacterRenderKind, facing: number, progress: number): AttackAnimationPose {
  const clamped = Math.max(0, Math.min(progress, 1));
  const curve = clamped < 0.33 ? clamped / 0.33 : 1 - (clamped - 0.33) / 0.67;

  if (charType === 'guard') {
    const windup = Math.min(clamped / 0.35, 1);
    const thrust = clamped < 0.28 ? 0 : Math.sin(Math.min((clamped - 0.28) / 0.72, 1) * Math.PI);
    return {
      innerX: curve * 6 * facing,
      armRotation: 0,
      offArmRotation: (GUARD_SWORD_IDLE_ROTATION - windup * 0.85 + thrust * 1.25) * facing,
      shieldOffsetX: thrust * 2 * facing,
    };
  }

  return {
    innerX: curve * 12 * facing,
    armRotation: -(curve * 1.2) * facing,
    offArmRotation: 0,
    shieldOffsetX: 0,
  };
}
