import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { flightPath, shotRise } from '../edition/flight';
import { contactPoint, meleePose } from '../edition/melee';
import { approachSeconds, meleeSeconds, swingSeconds } from '../core/actionTiming';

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

it('runs to melee range, plants both feet for the strike and returns to formation', () => {
  const home = new Vector3(90, 0, 250);
  const enemy = new Vector3(555, 0, 780);
  const point = contactPoint(home, enemy, -1, 0, false);
  expect(point.distanceTo(enemy)).toBeCloseTo(87);
  expect(meleePose(0).distance).toBe(0);
  expect(meleePose(approachSeconds / 2).running).toBeCloseTo(1);
  expect(meleePose(approachSeconds + swingSeconds / 2).distance).toBe(1);
  expect(meleePose(meleeSeconds).distance).toBe(0);
  const left = contactPoint(home, enemy, -1, 0, true);
  const right = contactPoint(enemy, home, 1, 0, true);
  expect(left.distanceTo(right)).toBeCloseTo(87);
  expect(left.clone().lerp(right, 0.5)).toEqual(home.clone().lerp(enemy, 0.5));
});
