import { biomeBlend, groundHeight, streamDistance } from './kingdomHeight';

let chart: HTMLCanvasElement | undefined;

// The relief sits below the SVG roads and pins. Reuse it on every visit to the map.
export function chartRelief() {
  if (chart) return chart;
  chart = document.createElement('canvas');
  chart.className = 'chart-relief';
  chart.setAttribute('aria-hidden', 'true');
  chart.width = 400;
  chart.height = 320;
  const ctx = chart.getContext('2d')!;
  const pixels = ctx.createImageData(chart.width, chart.height);
  const clamp = (x: number) => Math.min(1, Math.max(0, x));
  const forest = [50, 103, 76],
    coast = [56, 83, 106],
    snow = [104, 141, 164];
  const fen = [103, 99, 60],
    lava = [132, 72, 57],
    water = [65, 169, 180];
  for (let i = 0; i < pixels.data.length; i += 4) {
    const x = ((i / 4) % chart.width) / 2;
    const z = Math.floor(i / 4 / chart.width) / 2;
    const { east, south, heat } = biomeBlend(x, z);
    const river = clamp(0.35 - streamDistance(x, z));
    const height = groundHeight(x, z);
    const light = (groundHeight(x + 1, z + 1) - groundHeight(x - 1, z - 1)) * 0.11;
    const contour = height > 0.5 && height % 1.35 < 0.11 ? -0.07 : 0;
    const shade = 0.95 + height * 0.027 + light + contour;
    for (let k = 0; k < 3; k++) {
      const north = coast[k] * (1 - east) + snow[k] * east;
      const lowland = forest[k] * (1 - east) + (fen[k] * (1 - heat) + lava[k] * heat) * east;
      const land = north * (1 - south) + lowland * south;
      pixels.data[i + k] = land * shade * (1 - river) + water[k] * river;
    }
    pixels.data[i + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  return chart;
}
