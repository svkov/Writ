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
