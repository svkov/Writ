import { obstacles, places } from '../core/kingdom';

export const groundStep = 2 / 3;
export const groundInset = 0.06;
const width = 301,
  depth = 241;
const { sin, cos, min, max } = Math;

function ease(n: number) {
  const t = max(0, min(1, n));
  return t * t * (3 - 2 * t);
}

export function biomeBlend(x: number, z: number) {
  const east = ease((x + 2 * sin(z * 0.21) - 91) / 18);
  const south = ease((z + 3 * sin(x * 0.16) - 70) / 20);
  const heat = ease((x - z * 0.23 + sin(z * 0.3) * 2 - 108) / 31);
  return { east, south, heat };
}

export function streamX(z: number) {
  return (
    26 +
    2.45 * sin((z - 119) * 0.145) -
    2.8 * ease((113 - z) / 15) +
    1.3 * sin((z - 129) * 0.25) +
    2.95 * ease(1 - Math.abs(z - 143) / 9) +
    1.7 * ease(1 - Math.abs(z - 122) / 8)
  );
}

export function streamDistance(x: number, z: number) {
  return (
    Math.hypot(x - streamX(z), max(0, 91 - z)) - 1.42 - 0.22 * sin(z * 0.92) - 0.64 * ease((100 - z) / 9)
  );
}

function elevation(x: number, z: number) {
  const edge = min(x, z, 200 - x, 160 - z);
  const north = ease((94 - z) / 34);
  const east = ease((x - 85) / 36);
  const ice = north * east;
  const heath = north * (1 - east);
  const lava = (1 - north) * ease((x - 127) / 36);
  const waves =
    0.91 * sin(0.188 * x - 0.09 * z) +
    0.8 * cos(0.24 * z + 0.055 * x) +
    0.46 * sin(z * 0.31 + x * 0.21) +
    0.22 * cos(z * 0.53 - x * 0.3);
  const ridge = (a: number, b: number, rx: number, rz: number) =>
    ease(1 - ((x - a) / rx) ** 2 - ((z - b) / rz) ** 2);
  const range =
    3.9 * ridge(148, 48, 22, 27) +
    3.6 * ridge(173, 25, 16, 20) +
    4.1 * ridge(120, 25, 25, 16) +
    2.6 * ridge(78, 35, 18, 19) +
    2.2 * ridge(42, 59, 21, 12) +
    3.4 * ridge(175, 95, 14, 17) +
    1.65 * ridge(13, 125, 12, 9) +
    1.95 * ridge(53, 110, 14, 10);
  const y =
    (2.05 +
      heath +
      ice * 3.25 +
      lava * 1.25 +
      range +
      waves * (0.84 + 0.6 * ice + 0.24 * heath + 0.32 * lava)) *
    ease(edge / 14);
  return max(0, y);
}

function buildHeights() {
  const heights = new Float32Array(width * depth);
  for (let i = 0; i < heights.length; i++) {
    heights[i] = elevation((i % width) * groundStep, Math.floor(i / width) * groundStep);
  }
  // Grade each building site before limiting slopes so doors and tree roots meet the ground.
  for (const { x, z, r } of obstacles) {
    const level = elevation(x, z);
    const reach = r + 3.5;
    for (
      let j = max(0, Math.floor((z - reach) / groundStep));
      j < min(depth, (z + reach) / groundStep);
      j++
    ) {
      for (
        let i = max(0, Math.floor((x - reach) / groundStep));
        i < min(width, (x + reach) / groundStep);
        i++
      ) {
        const d = Math.hypot(i * groundStep - x, j * groundStep - z);
        const index = j * width + i;
        heights[index] += (level - heights[index]) * ease((reach - d) / 3.3);
      }
    }
  }
  // Cut the channel after levelling building sites, so no terrace dams the stream.
  for (let i = 0; i < heights.length; i++) {
    const x = (i % width) * groundStep,
      z = Math.floor(i / width) * groundStep;
    if (x < 37 && z > 82) {
      const bank = streamDistance(x, z);
      const bed = 0.047 * (160 - z) + 0.36 * ease((bank + 0.3) / 1.75);
      heights[i] += (bed - heights[i]) * (1 - ease((bank - 0.9) / 4));
    }
    const dock = places.npc_side2;
    heights[i] *= ease((Math.hypot(x - dock.x, z - dock.z) - 2) / 6);
  }
  // The maximum rise is below the camera angle, even on the lee side of a ridge.
  const rise = groundStep * 0.57;
  for (let i = 0; i < heights.length; i++) {
    if (i >= width) heights[i] = min(heights[i], heights[i - width] + rise);
    if (i % width) heights[i] = min(heights[i], heights[i - 1] + rise);
  }
  for (let i = heights.length - 1; i >= 0; i--) {
    if (i + width < heights.length) heights[i] = min(heights[i], heights[i + width] + rise);
    if (i % width < width - 1) heights[i] = min(heights[i], heights[i + 1] + rise);
  }
  return heights;
}

const heights = buildHeights();

// Use the same triangle diagonal as the rotated Three.js PlaneGeometry.
export function groundHeight(x: number, z: number) {
  const u = min(width - 1, max(0, x / groundStep));
  const v = min(depth - 1, max(0, z / groundStep));
  const i = min(width - 2, Math.floor(u)),
    j = min(depth - 2, Math.floor(v));
  const k = j * width + i;
  const a = u - i,
    b = v - j;
  const sides = heights[k + 1] * a + heights[k + width] * b;
  if (a + b <= 1) return sides + heights[k] * (1 - a - b);
  return heights[k + 1] * (1 - b) + heights[k + width] * (1 - a) + heights[k + width + 1] * (a + b - 1);
}

export function groundDepth(x: number, flatZ: number, tilt: number) {
  const slope = Math.tan(tilt);
  let low = flatZ,
    high = flatZ + 16 / slope;
  for (let i = 0; i < 13; i++) {
    const z = (low + high) / 2;
    if ((z - flatZ) * slope < groundHeight(x, z)) low = z;
    else high = z;
  }
  return (low + high) / 2;
}
