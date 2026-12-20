import { describe, expect, it } from 'vitest';
import { catapultPose } from '../edition/catapultMotion';

describe('Катапульта у стен Крома', () => {
  const wall = { x: 0, y: 3, z: -18 };
  it('камень начинает полёт из чаши без скачка', () => {
    const a = catapultPose(0.31999, wall),
      b = catapultPose(0.32, wall);
    expect(a.flying).toBe(false);
    expect(b.flying).toBe(true);
    expect(a.position.z).toBeCloseTo(b.position.z, 3);
    expect(a.position.y).toBeCloseTo(b.position.y, 3);
  });
  it('летит по дуге, пробивает стену через 1,2 секунды и остаётся погашенным', () => {
    const apex = catapultPose(0.76, wall);
    expect(apex.position.y).toBeGreaterThan(7.5);
    expect(apex.position.z).toBeLessThan(0);
    expect(catapultPose(1.19, wall).hit).toBe(false);
    for (const t of [1.2, 6, 60])
      expect(catapultPose(t, wall)).toMatchObject({ hit: true, flying: false, position: wall });
  });
});
