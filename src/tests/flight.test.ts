import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { flightPath, shotRise } from '../edition/flight';
import { contactPoint, contactTime, followThrough, freePoint, meleePose, route, sampleRoute } from '../edition/melee';
import { tilt } from '../edition/projection';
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

it('approaches once and remains within reach until a new target is selected', () => {
  const home = new Vector3(90, 0, 360);
  const enemy = new Vector3(555, 0, 780);
  const point = contactPoint(home, enemy, [], 450);
  expect(point.distanceTo(enemy)).toBeCloseTo(88);
  expect(meleePose(0).distance).toBe(0);
  expect(meleePose(approachSeconds / 2).distance).toBeCloseTo(0.5);
  expect(meleePose(approachSeconds + swingSeconds / 2).swing).toBeCloseTo(0.5);
  expect(meleePose(meleeSeconds).distance).toBe(1);
  expect(contactPoint(point, enemy, [], 450)).toEqual(point);
  const next = new Vector3(320, 0, 430);
  const path = route(point, contactPoint(point, next, [], 450), [], 450);
  expect(sampleRoute(path, 0, new Vector3())).toEqual(point);
  expect(sampleRoute(path, 1, new Vector3()).distanceTo(next)).toBeCloseTo(88);
});

it('meets a charging opponent halfway and gives followers separate flanks', () => {
  const home = new Vector3(90, 0, 360);
  const enemy = new Vector3(555, 0, 780);
  const left = contactPoint(home, enemy, [], 450, true);
  const right = contactPoint(enemy, home, [], 450, true);
  expect(left.distanceTo(right)).toBeCloseTo(88);
  expect(left.clone().lerp(right, 0.5)).toEqual(home.clone().lerp(enemy, 0.5));
  const other = contactPoint(home, right, [left], 450);
  expect(other.distanceTo(right)).toBeCloseTo(88);
  expect(other.distanceTo(left)).toBeGreaterThan(70);
});

it('keeps walking orders on the floor and steers around another fighter', () => {
  const depth = Math.sin(tilt);
  const waypoint = freePoint(400, 290, [], 450);
  expect(waypoint.x).toBe(400);
  expect(waypoint.z * depth).toBeCloseTo(290);
  const adjusted = freePoint(400, 290, [waypoint], 450);
  expect(adjusted.distanceTo(waypoint)).toBeGreaterThan(70);
  const corner = freePoint(-100, 800, [], 450);
  expect(corner.x).toBeGreaterThan(50);
  expect(corner.z * depth).toBeCloseTo(450);
  const start = freePoint(150, 290, [], 450);
  const goal = freePoint(650, 290, [], 450);
  const path = route(start, goal, [waypoint], 450);
  expect(sampleRoute(path, 0.5, new Vector3()).distanceTo(waypoint)).toBeGreaterThan(60);
  expect(sampleRoute(path, 1, new Vector3())).toEqual(goal);
});

it('tracks a moving target during wind-up but freezes on pause and holds after contact', () => {
  const goal = new Vector3(200, 0, 550);
  const start = goal.clone();
  const runningTarget = new Vector3(570, 0, 550);
  followThrough(goal, runningTarget, 0, 0, [], 450);
  expect(goal).toEqual(start);
  followThrough(goal, runningTarget, 0, 0.1, [], 450);
  expect(goal.x).toBeGreaterThan(start.x);
  expect(goal.x).toBeLessThan(400);
  followThrough(goal, runningTarget, 0.1, contactTime - 0.1, [], 450);
  expect(goal.distanceTo(runningTarget)).toBeCloseTo(88);
  const reached = goal.clone();
  followThrough(goal, start, contactTime, 0.2, [], 450);
  expect(goal).toEqual(reached);
});
