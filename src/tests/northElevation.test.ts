import { describe, expect, it } from 'vitest';
import { bounds, landing } from '../core/north';
import { northGroundClearings } from '../core/northSites';
import { elevation } from '../edition/northSurface';

describe('Грунт севера', () => {
  it('причал, катапульты, двор замка и усыпальница стоят ровно', () => {
    for (const p of [
      { x: 19, z: 145 },
      landing('pursuit'),
      { x: 82, z: 68 },
      { x: 100, z: 50 },
      { x: 118, z: 68 },
    ])
      expect(elevation('pursuit', p.x, p.z)).toBeCloseTo(0);
    for (const [x, z] of [
      [17.3, 212],
      [12, 208],
      [67.9, 56.25],
      [71, 52],
    ])
      expect(elevation('front4', x, z)).toBeCloseTo(0);
    for (const zone of ['castle', 'crypt'] as const)
      for (const p of northGroundClearings(zone)) expect(elevation(zone, p.x, p.z)).toBe(0);
  });
  it('склоны оставляют лучу курсора одно пересечение с полем, у площадок нет обрывов', () => {
    for (const zone of [
      'pursuit',
      'front1',
      'front2',
      'front3',
      'front4',
      'mage',
      'engineer',
      'dragon',
    ] as const) {
      const { width, depth } = bounds(zone);
      let slope = 0,
        highest = 0;
      for (let x = 2; x < width; x += 2.4)
        for (let z = 2; z < depth; z += 0.8) {
          const y = elevation(zone, x, z);
          slope = Math.max(slope, Math.abs(y - elevation(zone, x, z + 0.8)) / 0.8);
          highest = Math.max(highest, y);
        }
      expect(slope).toBeLessThan(0.45);
      expect(highest).toBeGreaterThan(3);
      for (const p of northGroundClearings(zone))
        expect(Number.isFinite(elevation(zone, p.x, p.z))).toBe(true);
    }
  });
});
