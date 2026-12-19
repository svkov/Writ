import { it, expect } from 'vitest';
import { framing, placement, tilt } from '../edition/projection';

it.each([
  [900, 570, 440],
  [560, 360, 540],
  [1630, 805, 750],
])('projects the arena onto the existing input plane (%i × %i)', (width, height, floor) => {
  const { left, top, scale } = framing(width, height, 51, floor);
  const foot = placement(668, floor);
  const screenX = left + foot.x * scale;
  const screenY = top + foot.z * Math.sin(tilt) * scale;
  expect(screenX).toBeLessThan(width);
  expect(screenY).toBeLessThan(height + 51);
  expect((screenX - left) / scale).toBeCloseTo(668);
  expect((screenY - top) / scale).toBeCloseTo(floor);
});

it('clears the party column on tall screens without shifting an already centered field', () => {
  const portrait = framing(768, 854, 64, 650, 101);
  expect(portrait.left).toBeGreaterThan(101);
  expect(portrait.left + portrait.scale * 750).toBeLessThan(768);
  expect(portrait.top + portrait.scale * 650).toBeLessThan(918);
  expect(framing(1440, 670, 64, 540, 101)).toEqual(framing(1440, 670, 64, 540));
});
