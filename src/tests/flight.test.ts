import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { flightPath, shotRise } from '../edition/flight';

it('launches at the weapon, follows the arc tangent and lands on the chosen target', () => {
  const start = new Vector3(130, 62, 225);
  const target = new Vector3(415, 45, 786);
  const rise = shotRise(start.distanceTo(target));
  const path = flightPath(start, target, rise);
  const pos = new Vector3(),
    velocity = new Vector3();
  path(0, pos, velocity);
  expect(pos).toEqual(start);
  expect(velocity.y).toBeGreaterThan(0);
  path(0.5, pos, velocity);
  expect(pos.y).toBeCloseTo((start.y + target.y) / 2 + rise);
  expect(velocity).toEqual(target.clone().sub(start));
  path(1, pos, velocity);
  expect(pos).toEqual(target);
  expect(velocity.y).toBeLessThan(0);
});
