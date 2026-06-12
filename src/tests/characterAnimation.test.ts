import { describe, expect, it } from 'vitest';
import { getAttackAnimationPose, GUARD_SWORD_IDLE_ROTATION } from '../render/characterAnimation';

describe('characterAnimation', () => {
  it('оставляет щит Стража стабильным, а выпад делает мечом', () => {
    const pose = getAttackAnimationPose('guard', -1, 0.55);

    expect(pose.armRotation).toBe(0);
    expect(Math.abs(pose.innerX)).toBeLessThanOrEqual(6.01);
    expect(pose.offArmRotation).not.toBeCloseTo(GUARD_SWORD_IDLE_ROTATION * -1);
    expect(pose.shieldOffsetX).toBeLessThanOrEqual(0);
  });

  it('не меняет общую анимацию других бойцов', () => {
    const pose = getAttackAnimationPose('thug', -1, 0.33);

    expect(Math.abs(pose.innerX)).toBeCloseTo(12, 1);
    expect(pose.armRotation).toBeCloseTo(1.2, 1);
    expect(pose.offArmRotation).toBe(0);
    expect(pose.shieldOffsetX).toBe(0);
  });
});
