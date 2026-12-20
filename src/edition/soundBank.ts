import type { Instrument } from './score';

export type Cue =
  | 'surf'
  | 'embers'
  | 'gust'
  | 'bird'
  | 'page'
  | 'chime'
  | 'draw'
  | 'arrow'
  | 'blade'
  | 'axe'
  | 'magic'
  | 'vial'
  | 'heal'
  | 'shield'
  | 'impact'
  | 'clang'
  | 'step'
  | 'click'
  | 'equip'
  | 'learn';
export type Sample = Instrument | Cue;
const length: Record<Sample, number> = {
  harp: 2.4,
  strings: 3.4,
  flute: 1.65,
  cellos: 0.34,
  drum: 0.56,
  snare: 0.31,
  shaker: 0.14,
  surf: 4.82,
  embers: 3.64,
  gust: 4.7,
  bird: 0.98,
  page: 0.34,
  chime: 1.98,
  draw: 0.22,
  arrow: 0.36,
  blade: 0.23,
  axe: 0.33,
  magic: 0.61,
  vial: 0.48,
  heal: 0.95,
  shield: 0.78,
  impact: 0.23,
  clang: 0.41,
  step: 0.11,
  click: 0.095,
  equip: 0.28,
  learn: 0.82,
};
const wave = (cycles: number) => Math.sin(2 * Math.PI * cycles);
export const sampleRate = 24000;

// Build one reusable mono sample per instrument. This generator never consumes combat RNG.
export function synthesize(sound: Sample) {
  const duration = length[sound];
  const pcm = new Float32Array(Math.round(sampleRate * duration));
  let seed = 113,
    low = 0,
    mid = 0,
    rumble = 0,
    snap = 0;
  for (let i = 0; i < pcm.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const t = i / sampleRate,
      x = t / duration,
      n = seed / 2147483648 - 1;
    low += 0.043 * (n - low);
    mid += 0.45 * (n - mid);
    const air = mid - low;
    const f = 261.6256 * t;
    let v: number;
    switch (sound) {
      case 'surf':
      case 'embers':
      case 'gust': {
        rumble += 0.019 * (low - rumble);
        const swell = Math.sin(Math.PI * x) ** 2;
        if (sound === 'surf') {
          const wash = Math.sin(Math.PI * x ** 0.62) ** 2;
          v = wash * (1.55 * rumble + 0.4 * low + 0.13 * air * wash) * (0.92 + 0.08 * wave(0.73 * t));
        } else if (sound === 'embers') {
          snap = n > 0.99945 ? 0.84 : snap * 0.989;
          v = swell * (rumble * 1.6 + low * 0.28 + air * snap);
        } else
          v =
            swell *
            (rumble * 1.31 + low * 0.24 + 0.026 * wave(t * 195 + 7 * wave(0.42 * t))) *
            (0.76 + 0.22 * wave(0.8 * t));
        break;
      }
      case 'bird': {
        const strophe = t < 0.24 ? 0 : t < 0.48 ? 1 : 2;
        const u = (t - strophe * 0.24) / 0.185;
        const hz = [1850, 2360, 1990][strophe];
        v = u > 1 ? 0 : 0.18 * wave(hz * t + 12 * wave(0.68 * u)) * Math.sin(Math.PI * u) ** 2;
        break;
      }
      case 'page':
        v = (0.72 * air + 0.06 * n) * Math.sin(Math.PI * x) ** 2 * (0.64 + 0.35 * wave(6 * t));
        break;
      case 'chime':
        v =
          (0.28 * wave(784 * t) + 0.12 * wave(1175 * t) + 0.055 * wave(2113 * t) * Math.exp(-5 * t)) *
          Math.exp(-4.9 * x);
        break;
      case 'harp':
        v =
          (0.54 * wave(f) +
            0.25 * wave(f * 2.002) +
            0.13 * wave(f * 3.006) * Math.exp(-4 * t) +
            0.12 * air * Math.exp(-60 * t)) *
          Math.exp(-2.2 * t);
        break;
      case 'strings': {
        const a = f + 0.041 * wave(4.3 * t);
        v =
          (0.34 * wave(a) +
            0.24 * wave(1.004 * a) +
            0.18 * wave(1.997 * a) +
            0.09 * wave(3 * a) +
            0.023 * air) *
          Math.sin(Math.PI * Math.pow(x, 0.76)) ** 2;
        break;
      }
      case 'flute': {
        const a = f + 0.026 * wave(4.8 * t) - 0.1 * (1 - Math.exp(-16 * t));
        v = (0.68 * wave(a) + 0.094 * wave(2 * a) + 0.045 * air) * (1 - Math.exp(-18 * t)) * (1 - x) ** 2;
        break;
      }
      case 'cellos':
        v =
          (0.39 * wave(f) + 0.23 * wave(f * 2.008) + 0.14 * wave(f * 3) + 0.08 * wave(f * 4) + 0.15 * air) *
          Math.sin(Math.PI * Math.sqrt(x)) *
          (1 - x);
        break;
      case 'drum':
      case 'step':
        v =
          (0.8 * wave(57 * t + 1.6 * (1 - Math.exp(-45 * t))) + 0.7 * low + 0.36 * air * Math.exp(-65 * t)) *
          Math.exp(-5 * x);
        break;
      case 'snare':
      case 'shaker':
        v = (sound === 'snare' ? 0.78 * air + 0.29 * wave(174 * t) : 0.57 * (n - mid)) * Math.exp(-5 * x);
        break;
      case 'draw':
        v = (0.31 * wave(110 * t + 410 * t * t) * wave(16 * t) + 0.5 * air) * Math.sin(Math.PI * x);
        break;
      case 'arrow':
        v =
          (0.45 * wave(245 * t + 8 * (1 - Math.exp(-20 * t))) + 0.43 * air) * Math.exp(-6 * x) +
          0.44 * (n - mid) * Math.sin(Math.PI * x) ** 3;
        break;
      case 'blade':
      case 'axe':
        v =
          (1.3 * low + 0.54 * air + 0.22 * wave((sound === 'axe' ? 115 : 240) * t - 95 * t * t)) *
          Math.sin(Math.PI * x) ** 2;
        break;
      case 'magic':
      case 'vial':
        v =
          (0.33 * wave(186 * t + 320 * t * t + 0.09 * wave(38 * t)) +
            0.24 * wave(372 * t + 460 * t * t) +
            (sound === 'vial' ? 0.6 : 0.17) * air) *
          Math.sin(Math.PI * Math.sqrt(x)) *
          (1 - x);
        break;
      case 'shield':
      case 'heal':
      case 'learn': {
        const root = sound === 'shield' ? 294 : sound === 'heal' ? 440 : 587;
        v =
          (0.36 * wave(root * t) + 0.2 * wave(1.5 * root * t) + 0.16 * wave(2 * root * t)) *
          Math.sin(Math.PI * Math.sqrt(x)) *
          (1 - x);
        break;
      }
      case 'impact':
        v = (0.66 * wave(73 * t + 1.6 * (1 - Math.exp(-90 * t))) + 1.2 * low + 0.65 * air) * Math.exp(-6 * x);
        break;
      case 'click':
      case 'equip':
      case 'clang':
        v =
          (0.25 * wave(458 * t) +
            0.17 * wave(735 * t) +
            0.12 * wave(1250 * t) +
            0.76 * air * Math.exp(-65 * t)) *
          Math.exp(-6 * x);
        break;
    }
    pcm[i] = Math.tanh(v) * Math.min(1, t * 460, (duration - t) * 55);
  }
  return pcm;
}
