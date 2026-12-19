import { Application, Graphics, Container } from 'pixi.js';
import { BATTLE_GROUND_TOP_Y, getBattleBackgroundLayout } from './sceneLayout';

export type BiomeId = 'meadow' | 'dark_forest' | 'ruins' | 'fortress' | 'cave' | 'swamp' | 'volcano' | 'frost' | 'glacier' | 'ice_palace';

interface BiomeConfig {
  skyTop: number;
  skyMid: number;
  skyBottom: number;
  groundBase: number;
  groundLight: number;
  groundDark: number;
  farColor: number;
  midColor: number;
  accentColor: number;
  fogColor: number;
}

const BIOMES: Record<BiomeId, BiomeConfig> = {
  meadow: {
    skyTop: 0x74b7e3, skyMid: 0x9fd0f5, skyBottom: 0xdceefb,
    groundBase: 0x3b6b24, groundLight: 0x5e8c3a, groundDark: 0x264513,
    farColor: 0x5f8551, midColor: 0x31591f, accentColor: 0xcfd96a, fogColor: 0x83b85b,
  },
  dark_forest: {
    skyTop: 0x111726, skyMid: 0x22314a, skyBottom: 0x40515d,
    groundBase: 0x24331a, groundLight: 0x3a4a2b, groundDark: 0x121a0d,
    farColor: 0x1e2b18, midColor: 0x10180d, accentColor: 0x7fb0a5, fogColor: 0x5a7f68,
  },
  ruins: {
    skyTop: 0x5d473a, skyMid: 0x836555, skyBottom: 0xb39481,
    groundBase: 0x5b4736, groundLight: 0x80644f, groundDark: 0x34261d,
    farColor: 0x6f5b4c, midColor: 0x403128, accentColor: 0xcda978, fogColor: 0x8f7157,
  },
  fortress: {
    skyTop: 0x0a0d18, skyMid: 0x1c2438, skyBottom: 0x454055,
    groundBase: 0x3b3a3f, groundLight: 0x5a5960, groundDark: 0x232227,
    farColor: 0x24232a, midColor: 0x17161c, accentColor: 0xf3b35c, fogColor: 0x4c4f68,
  },
  cave: {
    skyTop: 0x070707, skyMid: 0x121212, skyBottom: 0x222222,
    groundBase: 0x262320, groundLight: 0x3b3631, groundDark: 0x141210,
    farColor: 0x1c1815, midColor: 0x0e0c0a, accentColor: 0x7cc2d6, fogColor: 0x2e3136,
  },
  swamp: {
    skyTop: 0x304d42, skyMid: 0x4f6f5b, skyBottom: 0x809173,
    groundBase: 0x3f4526, groundLight: 0x5d6738, groundDark: 0x212613,
    farColor: 0x53684b, midColor: 0x33422f, accentColor: 0xc3d878, fogColor: 0x7d8f67,
  },
  frost: {
    skyTop: 0x204777, skyMid: 0x67a2be, skyBottom: 0xe9fdff,
    groundBase: 0x6484a4, groundLight: 0x9ebed8, groundDark: 0x3f6286,
    farColor: 0x42658a, midColor: 0x163b56, accentColor: 0xe4f6ff, fogColor: 0xb4e3ef,
  },
  glacier: {
    skyTop: 0x11203e, skyMid: 0x26456e, skyBottom: 0x72b2c2,
    groundBase: 0x405778, groundLight: 0x6184a5, groundDark: 0x243b59,
    farColor: 0x263e60, midColor: 0x286785, accentColor: 0x77f3fe, fogColor: 0x547ea7,
  },
  ice_palace: {
    skyTop: 0x1b1938, skyMid: 0x33396b, skyBottom: 0x9da6de,
    groundBase: 0x434968, groundLight: 0x627797, groundDark: 0x292f53,
    farColor: 0x373a65, midColor: 0x121e41, accentColor: 0x83deff, fogColor: 0x9eaee1,
  },
  volcano: {
    skyTop: 0x250d09, skyMid: 0x5f1a10, skyBottom: 0xa63e1b,
    groundBase: 0x44231a, groundLight: 0x74412c, groundDark: 0x21100b,
    farColor: 0x5f3020, midColor: 0x30160e, accentColor: 0xffc46b, fogColor: 0x8f442a,
  },
};

function seededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

export class BattleBackground {
  readonly container: Container;
  private fogLayers: Array<{ gfx: Graphics; speed: number; offset: number }> = [];
  private app: Application;

  constructor(app: Application) {
    this.app = app;
    this.container = new Container();
    this.container.zIndex = -100;
  }

  generate(biome: BiomeId, seed: number, groundTopY = BATTLE_GROUND_TOP_Y) {
    this.container.removeChildren();
    this.fogLayers = [];

    const rng = seededRng(seed);
    const cfg = BIOMES[biome];
    const W = this.app.screen.width;
    const H = this.app.screen.height;
    const layout = getBattleBackgroundLayout(W, H, groundTopY);

    this.drawSky(cfg, W, layout);
    this.drawDistantLayer(biome, cfg, rng, W, layout);
    this.drawMidgroundLayer(biome, cfg, rng, W, layout, 0);
    this.drawMidgroundLayer(biome, cfg, rng, W, layout, 1);
    this.drawGround(biome, cfg, rng, W, H, layout);
    this.drawFog(cfg, rng, W, layout);
  }

  private drawSky(cfg: BiomeConfig, W: number, layout: ReturnType<typeof getBattleBackgroundLayout>) {
    const gfx = new Graphics();
    const skyBottom = layout.skyBottomY;
    const bandHeights = [0.28, 0.55, 0.82, 1];
    const bandColors = [
      { color: cfg.skyTop, alpha: 1 },
      { color: cfg.skyMid, alpha: 0.95 },
      { color: cfg.skyBottom, alpha: 0.82 },
      { color: cfg.skyBottom, alpha: 0.45 },
    ];

    let prevY = 0;
    bandHeights.forEach((fraction, index) => {
      const nextY = Math.round(skyBottom * fraction);
      gfx.rect(0, prevY, W, Math.max(1, nextY - prevY)).fill(bandColors[index]);
      prevY = nextY;
    });

    gfx.rect(0, layout.horizonGlowY, W, 28).fill({ color: cfg.skyBottom, alpha: 0.28 });
    gfx.rect(0, skyBottom - 4, W, 8).fill({ color: 0xffffff, alpha: 0.08 });
    this.container.addChild(gfx);
  }

  private drawDistantLayer(
    biome: BiomeId,
    cfg: BiomeConfig,
    rng: () => number,
    W: number,
    layout: ReturnType<typeof getBattleBackgroundLayout>,
  ) {
    const gfx = new Graphics();
    const horizonY = layout.groundTopY + 18;

    if (biome === 'fortress' || biome === 'ice_palace') {
      gfx.rect(0, horizonY - 32, W, 44).fill({ color: cfg.farColor, alpha: 0.92 });
      for (let x = 0; x < W + 40; x += 42) {
        gfx.rect(x, horizonY - 52, 22, 20).fill({ color: cfg.farColor, alpha: 0.92 });
      }
    } else if (biome === 'cave' || biome === 'glacier') {
      gfx.poly([
        0, horizonY + 30,
        W * 0.2, horizonY - 22,
        W * 0.45, horizonY + 8,
        W * 0.7, horizonY - 28,
        W, horizonY + 18,
        W, horizonY + 70,
        0, horizonY + 70,
      ]).fill({ color: cfg.farColor, alpha: 0.9 });
    } else {
      const points: number[] = [0, horizonY + 34];
      const steps = 7;
      for (let i = 1; i < steps; i++) {
        const x = (W / (steps - 1)) * i;
        const y = horizonY + (rng() - 0.5) * 36 - 8;
        points.push(x, y);
      }
      points.push(W, horizonY + 26, W, horizonY + 82, 0, horizonY + 82);
      gfx.poly(points).fill({ color: cfg.farColor, alpha: 0.9 });
    }

    this.container.addChild(gfx);
  }

  private drawMidgroundLayer(
    biome: BiomeId,
    cfg: BiomeConfig,
    rng: () => number,
    W: number,
    layout: ReturnType<typeof getBattleBackgroundLayout>,
    depthIndex: 0 | 1,
  ) {
    const gfx = new Graphics();
    const alpha = depthIndex === 0 ? 0.38 : 0.7;
    const baseY = depthIndex === 0
      ? layout.midgroundTopY + 36
      : layout.midgroundBottomY;
    const count = depthIndex === 0 ? 6 : 10;

    for (let i = 0; i < count; i++) {
      const x = (W / count) * i + rng() * (W / count);
      const scale = (depthIndex === 0 ? 0.7 : 1) * (0.7 + rng() * 0.55);
      const jitterY = baseY + (rng() - 0.5) * (depthIndex === 0 ? 16 : 24);
      switch (biome) {
        case 'meadow':
          this.drawBushCluster(gfx, x, jitterY, scale, cfg.midColor, cfg.accentColor, alpha);
          break;
        case 'frost':
        case 'dark_forest':
          this.drawTreeSilhouette(gfx, x, jitterY, scale * 1.2, cfg.midColor, alpha);
          break;
        case 'ruins':
          this.drawBrokenColumn(gfx, x, jitterY, scale, cfg.midColor, cfg.accentColor, alpha);
          break;
        case 'ice_palace':
        case 'fortress':
          this.drawFortressDetail(gfx, x, jitterY, scale, cfg.midColor, cfg.accentColor, alpha);
          break;
        case 'glacier':
        case 'cave':
          this.drawCaveSpire(gfx, x, jitterY, scale, cfg.midColor, cfg.accentColor, alpha);
          break;
        case 'swamp':
          this.drawBushCluster(gfx, x, jitterY, scale * 1.15, cfg.midColor, cfg.accentColor, alpha);
          break;
        case 'volcano':
          this.drawBrokenColumn(gfx, x, jitterY, scale, cfg.midColor, cfg.accentColor, alpha);
          break;
      }
    }

    this.container.addChild(gfx);
  }

  private drawGround(
    biome: BiomeId,
    cfg: BiomeConfig,
    rng: () => number,
    W: number,
    H: number,
    layout: ReturnType<typeof getBattleBackgroundLayout>,
  ) {
    const gfx = new Graphics();
    const leftTop = layout.groundTopY + 10;
    const rightTop = layout.groundTopY - 8;

    gfx.poly([
      0, leftTop,
      W, rightTop,
      W, layout.groundNearY,
      0, layout.groundNearY,
    ]).fill({ color: cfg.groundBase });

    gfx.poly([
      0, leftTop,
      W, rightTop,
      W, rightTop + 70,
      0, leftTop + 88,
    ]).fill({ color: cfg.groundLight, alpha: 0.42 });

    gfx.poly([
      0, layout.groundNearY - 72,
      W, layout.groundNearY - 104,
      W, layout.groundNearY,
      0, layout.groundNearY,
    ]).fill({ color: cfg.groundDark, alpha: 0.6 });

    gfx.rect(0, layout.groundTopY - 1, W, 2).fill({ color: cfg.farColor, alpha: 0.55 });

    const detailCount = 26 + Math.floor(rng() * 10);
    for (let i = 0; i < detailCount; i++) {
      const x = rng() * W;
      const y = layout.groundTopY + 16 + rng() * (H - layout.groundTopY - 24);
      this.drawGroundCluster(gfx, biome, x, y, 0.65 + rng() * 0.8, cfg, rng);
    }

    this.container.addChild(gfx);
  }

  private drawBushCluster(
    gfx: Graphics,
    x: number,
    baseY: number,
    scale: number,
    color: number,
    accent: number,
    alpha: number,
  ) {
    gfx.ellipse(x - 14 * scale, baseY, 14 * scale, 9 * scale).fill({ color, alpha });
    gfx.ellipse(x, baseY - 3 * scale, 18 * scale, 10 * scale).fill({ color, alpha });
    gfx.ellipse(x + 18 * scale, baseY + 1 * scale, 13 * scale, 8 * scale).fill({ color, alpha });
    gfx.rect(x - 2 * scale, baseY - 8 * scale, 2 * scale, 16 * scale).fill({ color: 0x4d3a1f, alpha: alpha * 0.65 });
    gfx.circle(x + 6 * scale, baseY - 5 * scale, 2 * scale).fill({ color: accent, alpha: alpha * 0.85 });
  }

  private drawTreeSilhouette(gfx: Graphics, x: number, baseY: number, scale: number, color: number, alpha: number) {
    gfx.rect(x - 4 * scale, baseY - 46 * scale, 8 * scale, 46 * scale).fill({ color, alpha });
    gfx.poly([
      x - 24 * scale, baseY - 12 * scale,
      x + 24 * scale, baseY - 12 * scale,
      x, baseY - 74 * scale,
    ]).fill({ color, alpha });
    gfx.poly([
      x - 18 * scale, baseY - 32 * scale,
      x + 18 * scale, baseY - 32 * scale,
      x, baseY - 94 * scale,
    ]).fill({ color, alpha: alpha * 0.85 });
  }

  private drawBrokenColumn(
    gfx: Graphics,
    x: number,
    baseY: number,
    scale: number,
    color: number,
    accent: number,
    alpha: number,
  ) {
    const height = 56 * scale;
    gfx.rect(x - 9 * scale, baseY - height, 18 * scale, height).fill({ color, alpha });
    gfx.poly([
      x - 9 * scale, baseY - height,
      x + 9 * scale, baseY - height,
      x + 14 * scale, baseY - height - 11 * scale,
      x - 4 * scale, baseY - height - 18 * scale,
    ]).fill({ color, alpha });
    gfx.circle(x + 2 * scale, baseY - height * 0.55, 3 * scale).fill({ color: accent, alpha: alpha * 0.5 });
  }

  private drawFortressDetail(
    gfx: Graphics,
    x: number,
    baseY: number,
    scale: number,
    color: number,
    accent: number,
    alpha: number,
  ) {
    gfx.rect(x - 18 * scale, baseY - 28 * scale, 36 * scale, 28 * scale).fill({ color, alpha });
    gfx.rect(x - 12 * scale, baseY - 46 * scale, 4 * scale, 18 * scale).fill({ color, alpha });
    gfx.rect(x + 8 * scale, baseY - 46 * scale, 4 * scale, 18 * scale).fill({ color, alpha });
    gfx.rect(x + 10 * scale, baseY - 40 * scale, 10 * scale, 18 * scale).fill({ color: accent, alpha: alpha * 0.7 });
    gfx.circle(x - 10 * scale, baseY - 18 * scale, 3 * scale).fill({ color: accent, alpha: alpha * 0.95 });
    gfx.circle(x - 10 * scale, baseY - 18 * scale, 6 * scale).fill({ color: accent, alpha: alpha * 0.22 });
  }

  private drawCaveSpire(
    gfx: Graphics,
    x: number,
    baseY: number,
    scale: number,
    color: number,
    accent: number,
    alpha: number,
  ) {
    gfx.poly([
      x - 18 * scale, baseY,
      x - 6 * scale, baseY - 58 * scale,
      x + 10 * scale, baseY,
    ]).fill({ color, alpha });
    gfx.ellipse(x + 22 * scale, baseY + 6 * scale, 18 * scale, 7 * scale).fill({ color: accent, alpha: alpha * 0.38 });
  }

  private drawGroundCluster(
    gfx: Graphics,
    biome: BiomeId,
    x: number,
    y: number,
    scale: number,
    cfg: BiomeConfig,
    rng: () => number,
  ) {
    if (biome === 'meadow') {
      for (let i = 0; i < 4; i++) {
        const offset = (i - 1.5) * 4 * scale;
        gfx.rect(x + offset, y - 10 * scale, 1.5 * scale, 10 * scale).fill({ color: cfg.midColor, alpha: 0.78 });
      }
      if (rng() > 0.68) {
        gfx.circle(x + 4 * scale, y - 8 * scale, 2 * scale).fill({ color: cfg.accentColor, alpha: 0.9 });
      }
      return;
    }

    if (biome === 'dark_forest' || biome === 'frost') {
      gfx.rect(x - 1, y - 7 * scale, 2, 7 * scale).fill({ color: cfg.midColor, alpha: 0.8 });
      gfx.circle(x, y - 8 * scale, 4 * scale).fill({ color: cfg.fogColor, alpha: 0.22 });
      return;
    }

    if (biome === 'swamp') {
      gfx.ellipse(x, y, 8 * scale, 3 * scale).fill({ color: cfg.midColor, alpha: 0.85 });
      gfx.rect(x - 1, y - 10 * scale, 2, 10 * scale).fill({ color: cfg.midColor, alpha: 0.7 });
      if (rng() > 0.7) {
        gfx.circle(x + 5 * scale, y - 6 * scale, 1.8 * scale).fill({ color: cfg.accentColor, alpha: 0.8 });
      }
      return;
    }

    if (biome === 'ruins') {
      gfx.rect(x - 5 * scale, y - 2 * scale, 10 * scale, 4 * scale).fill({ color: cfg.midColor, alpha: 0.75 });
      gfx.rect(x + 6 * scale, y - 4 * scale, 7 * scale, 3 * scale).fill({ color: cfg.farColor, alpha: 0.55 });
      return;
    }

    if (biome === 'fortress' || biome === 'ice_palace') {
      gfx.rect(x - 6 * scale, y - 4 * scale, 12 * scale, 4 * scale).fill({ color: cfg.midColor, alpha: 0.82 });
      gfx.rect(x - 2 * scale, y - 12 * scale, 4 * scale, 8 * scale).fill({ color: cfg.accentColor, alpha: 0.65 });
      return;
    }

    if (biome === 'volcano') {
      gfx.rect(x - 7 * scale, y - 3 * scale, 14 * scale, 5 * scale).fill({ color: cfg.midColor, alpha: 0.82 });
      gfx.circle(x + 3 * scale, y - 7 * scale, 2 * scale).fill({ color: cfg.accentColor, alpha: 0.72 });
      return;
    }

    gfx.ellipse(x, y, 8 * scale, 4 * scale).fill({ color: cfg.midColor, alpha: 0.82 });
    if (rng() > 0.74) {
      gfx.ellipse(x + 10 * scale, y + 2 * scale, 10 * scale, 4 * scale).fill({ color: cfg.accentColor, alpha: 0.28 });
    }
  }

  private drawFog(
    cfg: BiomeConfig,
    rng: () => number,
    W: number,
    layout: ReturnType<typeof getBattleBackgroundLayout>,
  ) {
    for (let i = 0; i < 2; i++) {
      const gfx = new Graphics();
      const yOffset = layout.fogBaseY + rng() * 54;
      const alpha = 0.05 + rng() * 0.05;
      gfx.rect(0, yOffset, W, 18).fill({ color: cfg.fogColor, alpha });
      gfx.rect(W, yOffset, W, 18).fill({ color: cfg.fogColor, alpha });
      this.container.addChild(gfx);
      this.fogLayers.push({ gfx, speed: 6 + rng() * 8, offset: rng() * W });
    }
  }

  update(delta: number) {
    const W = this.app.screen.width;
    for (const layer of this.fogLayers) {
      layer.offset = (layer.offset + layer.speed * delta) % W;
      layer.gfx.x = layer.offset - W;
    }
  }

  destroy() {
    this.container.destroy({ children: true });
  }
}
