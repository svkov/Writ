import { Application, Graphics, Container } from 'pixi.js';

export type BiomeId = 'meadow' | 'dark_forest' | 'ruins' | 'fortress' | 'cave';

interface BiomeConfig {
  skyTop: number;
  skyBottom: number;
  groundColor: number;
  groundHeight: number; // fraction of screen height
  objectColor: number;
  fogColor: number;
}

const BIOMES: Record<BiomeId, BiomeConfig> = {
  meadow:      { skyTop: 0x87ceeb, skyBottom: 0xb0e0ff, groundColor: 0x2d5a1b, groundHeight: 0.30, objectColor: 0x1a3d10, fogColor: 0x6ab04c },
  dark_forest: { skyTop: 0x1a1a2e, skyBottom: 0x2d2d4e, groundColor: 0x1a2e0f, groundHeight: 0.28, objectColor: 0x0d1a08, fogColor: 0x1a3a1a },
  ruins:       { skyTop: 0x6b5344, skyBottom: 0x8b7060, groundColor: 0x4a3728, groundHeight: 0.32, objectColor: 0x2d1f14, fogColor: 0x5a4030 },
  fortress:    { skyTop: 0x0d0d1a, skyBottom: 0x1a1a2e, groundColor: 0x2c2c2c, groundHeight: 0.25, objectColor: 0x1a1a1a, fogColor: 0x222233 },
  cave:        { skyTop: 0x0a0a0a, skyBottom: 0x141414, groundColor: 0x1a1a1a, groundHeight: 0.20, objectColor: 0x0d0d0d, fogColor: 0x111111 },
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

  generate(biome: BiomeId, seed: number) {
    // Clear previous
    this.container.removeChildren();
    this.fogLayers = [];

    const rng = seededRng(seed);
    const cfg = BIOMES[biome];
    const W = this.app.screen.width;
    const H = this.app.screen.height;

    this.drawSky(cfg, W, H);
    this.drawBackgroundObjects(biome, cfg, rng, W, H);
    this.drawGround(cfg, rng, W, H);
    this.drawFog(cfg, rng, W, H);
  }

  private drawSky(cfg: BiomeConfig, W: number, H: number) {
    const gfx = new Graphics();
    // Simple two-tone sky
    gfx.rect(0, 0, W, H * 0.7).fill({ color: cfg.skyTop });
    gfx.rect(0, H * 0.5, W, H * 0.2).fill({ color: cfg.skyBottom, alpha: 0.6 });
    this.container.addChild(gfx);
  }

  private drawBackgroundObjects(biome: BiomeId, cfg: BiomeConfig, rng: () => number, W: number, H: number) {
    const gfx = new Graphics();
    const count = 5 + Math.floor(rng() * 10);
    const groundY = H * (1 - cfg.groundHeight);

    for (let i = 0; i < count; i++) {
      const x = (i / count) * W + (rng() - 0.5) * (W / count) * 0.6;
      const scale = 0.6 + rng() * 0.8;

      switch (biome) {
        case 'meadow':
          this.drawTree(gfx, x, groundY, scale, cfg.objectColor, rng);
          break;
        case 'dark_forest':
          this.drawTree(gfx, x, groundY, scale * 1.4, cfg.objectColor, rng);
          break;
        case 'ruins':
          this.drawColumn(gfx, x, groundY, scale, cfg.objectColor, rng);
          break;
        case 'fortress':
          this.drawBattlement(gfx, x, groundY, scale, cfg.objectColor);
          break;
        case 'cave':
          this.drawStalactite(gfx, x, 0, scale, cfg.objectColor, rng);
          this.drawRock(gfx, x, groundY, scale, cfg.objectColor, rng);
          break;
      }
    }
    this.container.addChild(gfx);
  }

  private drawTree(gfx: Graphics, x: number, baseY: number, scale: number, color: number, rng: () => number) {
    const trunkW = 10 * scale;
    const trunkH = 40 * scale + rng() * 20 * scale;
    const crownH = 60 * scale + rng() * 20 * scale;
    const crownW = 35 * scale + rng() * 15 * scale;

    gfx.rect(x - trunkW / 2, baseY - trunkH, trunkW, trunkH).fill({ color });
    gfx.poly([
      x - crownW / 2, baseY - trunkH,
      x + crownW / 2, baseY - trunkH,
      x, baseY - trunkH - crownH,
    ]).fill({ color });
  }

  private drawColumn(gfx: Graphics, x: number, baseY: number, scale: number, color: number, rng: () => number) {
    const w = 16 * scale;
    const h = (50 + rng() * 40) * scale;
    const breakAt = 0.3 + rng() * 0.5;
    // Full column up to breakAt, then angled top fragment
    gfx.rect(x - w / 2, baseY - h, w, h * breakAt).fill({ color });
    // Broken shard
    const shardH = h * (1 - breakAt) * (0.3 + rng() * 0.4);
    gfx.poly([
      x - w / 2, baseY - h * breakAt,
      x + w / 2, baseY - h * breakAt,
      x + w / 2 + 4 * scale, baseY - h * breakAt - shardH,
      x - w / 2 - 2 * scale, baseY - h * breakAt - shardH,
    ]).fill({ color });
  }

  private drawBattlement(gfx: Graphics, x: number, baseY: number, scale: number, color: number) {
    const w = 40 * scale;
    const h = 30 * scale;
    const wallH = 20 * scale;
    // Wall base
    gfx.rect(x - w / 2, baseY - wallH, w, wallH).fill({ color });
    // Merlons (3 teeth)
    const mW = 10 * scale;
    for (let j = 0; j < 3; j++) {
      const mx = x - w / 2 + j * (w / 2.5);
      gfx.rect(mx, baseY - wallH - h / 2, mW, h / 2).fill({ color });
    }
  }

  private drawStalactite(gfx: Graphics, x: number, _topY: number, scale: number, color: number, rng: () => number) {
    const w = 8 * scale;
    const h = (20 + rng() * 30) * scale;
    gfx.poly([
      x - w / 2, 0,
      x + w / 2, 0,
      x, h,
    ]).fill({ color });
  }

  private drawRock(gfx: Graphics, x: number, baseY: number, scale: number, color: number, rng: () => number) {
    const w = (10 + rng() * 12) * scale;
    const h = (6 + rng() * 8) * scale;
    gfx.ellipse(x, baseY - h / 2, w / 2, h / 2).fill({ color });
  }

  private drawGround(cfg: BiomeConfig, rng: () => number, W: number, H: number) {
    const gfx = new Graphics();
    const groundY = H * (1 - cfg.groundHeight);
    gfx.rect(0, groundY, W, H - groundY).fill({ color: cfg.groundColor });

    // Horizon line
    gfx.rect(0, groundY, W, 2).fill({ color: cfg.objectColor });

    // Small ground details (pebbles / flowers)
    const detailCount = 20 + Math.floor(rng() * 20);
    for (let i = 0; i < detailCount; i++) {
      const dx = rng() * W;
      const dy = groundY + 4 + rng() * (H - groundY - 10);
      const r = 1.5 + rng() * 2.5;
      gfx.circle(dx, dy, r).fill({ color: cfg.objectColor, alpha: 0.6 });
    }

    this.container.addChild(gfx);
  }

  private drawFog(cfg: BiomeConfig, rng: () => number, W: number, H: number) {
    const groundY = H * 0.65;
    for (let i = 0; i < 2; i++) {
      const gfx = new Graphics();
      const yOffset = groundY + rng() * H * 0.1;
      const alpha = 0.07 + rng() * 0.04;
      // Draw two copies side by side so the strip seamlessly wraps when scrolling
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
      // offset ranges 0..W; gfx.x = offset - W keeps the visible window always filled
      layer.gfx.x = layer.offset - W;
    }
  }

  destroy() {
    this.container.destroy({ children: true });
  }
}
